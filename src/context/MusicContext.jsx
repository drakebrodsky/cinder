import { createContext, useContext, useState, useRef, useEffect, useCallback, useMemo } from "react";
import { CURATED_STATIONS } from "../data/stations";

const CUSTOM_TRACKS_KEY = "cinder-custom-tracks";
const VOLUME_KEY = "cinder-music-volume";

const MusicContext = createContext(null);

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadCustomTracks() {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_TRACKS_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function MusicProvider({ children }) {
  const [customTracks, setCustomTracks] = useState(loadCustomTracks);
  const [localTracks, setLocalTracks] = useState([]);
  const [currentTrackId, setCurrentTrackId] = useState(CURATED_STATIONS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [error, setError] = useState("");
  const [volume, setVolumeState] = useState(() => {
    const saved = Number(localStorage.getItem(VOLUME_KEY));
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.7;
  });
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hasLiveAnalyser, setHasLiveAnalyser] = useState(false);

  // Two audio elements: primary (CORS-enabled for real Web Audio visualizer) and fallback (non-CORS custom streams)
  const corsAudioRef = useRef(null);
  const directAudioRef = useRef(null);
  const activeModeRef = useRef("cors"); // "cors" | "direct"
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const localBlobUrlsRef = useRef(new Set());

  const allTracks = useMemo(
    () => [...CURATED_STATIONS, ...customTracks, ...localTracks],
    [customTracks, localTracks]
  );

  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) || allTracks[0] || null,
    [allTracks, currentTrackId]
  );

  const getActiveAudio = useCallback(() => {
    return activeModeRef.current === "direct" ? directAudioRef.current : corsAudioRef.current;
  }, []);

  const ensureAnalyser = useCallback(() => {
    const audio = corsAudioRef.current;
    if (!audio) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (!sourceNodeRef.current) {
        sourceNodeRef.current = audioCtxRef.current.createMediaElementSource(audio);
        analyserRef.current = audioCtxRef.current.createAnalyser();
        analyserRef.current.fftSize = 128;
        analyserRef.current.smoothingTimeConstant = 0.82;
        sourceNodeRef.current.connect(analyserRef.current);
        analyserRef.current.connect(audioCtxRef.current.destination);
      }
      setHasLiveAnalyser(true);
      return analyserRef.current;
    } catch {
      setHasLiveAnalyser(false);
      return null;
    }
  }, []);

  // Initialize persistent audio elements once
  useEffect(() => {
    const corsAudio = new Audio();
    corsAudio.crossOrigin = "anonymous";
    corsAudio.preload = "none";
    corsAudioRef.current = corsAudio;

    const directAudio = new Audio();
    directAudio.preload = "none";
    directAudioRef.current = directAudio;

    return () => {
      corsAudio.pause();
      corsAudio.src = "";
      directAudio.pause();
      directAudio.src = "";
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
      for (const blobUrl of localBlobUrlsRef.current) {
        URL.revokeObjectURL(blobUrl);
      }
      localBlobUrlsRef.current.clear();
    };
  }, []);

  // Sync volume & mute to both audio elements
  useEffect(() => {
    const effective = muted ? 0 : volume;
    if (corsAudioRef.current) corsAudioRef.current.volume = effective;
    if (directAudioRef.current) directAudioRef.current.volume = effective;
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {}
  }, [volume, muted]);

  const stopBoth = useCallback(() => {
    if (corsAudioRef.current) {
      corsAudioRef.current.pause();
    }
    if (directAudioRef.current) {
      directAudioRef.current.pause();
    }
  }, []);

  const startTrackPlayback = useCallback(
    async (track, tryDirectFallback = false) => {
      if (!track || !corsAudioRef.current || !directAudioRef.current) return;
      setError("");
      setIsBuffering(true);
      stopBoth();

      const useDirect = tryDirectFallback || track.cors === false;
      activeModeRef.current = useDirect ? "direct" : "cors";
      const audio = useDirect ? directAudioRef.current : corsAudioRef.current;

      if (!useDirect) {
        ensureAnalyser();
      } else {
        setHasLiveAnalyser(false);
      }

      if (audio.src !== track.url) {
        audio.src = track.url;
        audio.load();
      }

      try {
        await audio.play();
        setIsPlaying(true);
        setIsBuffering(false);
      } catch (err) {
        // If CORS audio failed on a custom external URL, retry without CORS so playback still works
        if (!useDirect && !track.url.startsWith("blob:")) {
          try {
            activeModeRef.current = "direct";
            setHasLiveAnalyser(false);
            directAudioRef.current.src = track.url;
            directAudioRef.current.load();
            await directAudioRef.current.play();
            setIsPlaying(true);
            setIsBuffering(false);
            return;
          } catch {}
        }
        setIsPlaying(false);
        setIsBuffering(false);
        setError(err?.name === "NotAllowedError" ? "Click play again to start audio." : "Could not play this stream.");
      }
    },
    [ensureAnalyser, stopBoth]
  );

  // Wire audio event listeners
  useEffect(() => {
    const bind = (audio, mode) => {
      if (!audio) return () => {};
      const onPlaying = () => {
        if (activeModeRef.current !== mode) return;
        setIsPlaying(true);
        setIsBuffering(false);
        setError("");
      };
      const onPause = () => {
        if (activeModeRef.current !== mode) return;
        setIsPlaying(false);
      };
      const onWaiting = () => {
        if (activeModeRef.current !== mode) return;
        setIsBuffering(true);
      };
      const onTimeUpdate = () => {
        if (activeModeRef.current !== mode) return;
        setCurrentTime(audio.currentTime || 0);
        setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      };
      const onEnded = () => {
        if (activeModeRef.current !== mode) return;
        // Auto-advance for finite local/custom files
        const idx = allTracks.findIndex((t) => t.id === currentTrackId);
        if (idx !== -1 && allTracks.length > 1) {
          const next = allTracks[(idx + 1) % allTracks.length];
          setCurrentTrackId(next.id);
          startTrackPlayback(next);
        } else {
          setIsPlaying(false);
        }
      };
      const onError = () => {
        if (activeModeRef.current !== mode) return;
        setIsBuffering(false);
        setIsPlaying(false);
      };

      audio.addEventListener("playing", onPlaying);
      audio.addEventListener("pause", onPause);
      audio.addEventListener("waiting", onWaiting);
      audio.addEventListener("timeupdate", onTimeUpdate);
      audio.addEventListener("loadedmetadata", onTimeUpdate);
      audio.addEventListener("ended", onEnded);
      audio.addEventListener("error", onError);

      return () => {
        audio.removeEventListener("playing", onPlaying);
        audio.removeEventListener("pause", onPause);
        audio.removeEventListener("waiting", onWaiting);
        audio.removeEventListener("timeupdate", onTimeUpdate);
        audio.removeEventListener("loadedmetadata", onTimeUpdate);
        audio.removeEventListener("ended", onEnded);
        audio.removeEventListener("error", onError);
      };
    };

    const unbindCors = bind(corsAudioRef.current, "cors");
    const unbindDirect = bind(directAudioRef.current, "direct");
    return () => {
      unbindCors();
      unbindDirect();
    };
  }, [allTracks, currentTrackId, startTrackPlayback]);

  const playTrack = useCallback(
    (trackOrId) => {
      const track =
        typeof trackOrId === "string"
          ? allTracks.find((t) => t.id === trackOrId)
          : trackOrId;
      if (!track) return;
      setCurrentTrackId(track.id);
      setCurrentTime(0);
      setDuration(0);
      startTrackPlayback(track);
    },
    [allTracks, startTrackPlayback]
  );

  const togglePlay = useCallback(() => {
    const audio = getActiveAudio();
    if (!currentTrack) return;
    if (isPlaying) {
      audio?.pause();
      setIsPlaying(false);
    } else if (audio && audio.src === currentTrack.url && !currentTrack.live) {
      if (activeModeRef.current === "cors" && audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
      audio.play().catch(() => startTrackPlayback(currentTrack));
    } else {
      startTrackPlayback(currentTrack);
    }
  }, [currentTrack, getActiveAudio, isPlaying, startTrackPlayback]);

  const nextTrack = useCallback(() => {
    if (allTracks.length === 0) return;
    const idx = allTracks.findIndex((t) => t.id === currentTrackId);
    const next = allTracks[(idx + 1) % allTracks.length];
    playTrack(next);
  }, [allTracks, currentTrackId, playTrack]);

  const prevTrack = useCallback(() => {
    if (allTracks.length === 0) return;
    const idx = allTracks.findIndex((t) => t.id === currentTrackId);
    const prev = allTracks[(idx - 1 + allTracks.length) % allTracks.length];
    playTrack(prev);
  }, [allTracks, currentTrackId, playTrack]);

  const seek = useCallback(
    (timeSec) => {
      const audio = getActiveAudio();
      if (!audio || !Number.isFinite(audio.duration)) return;
      audio.currentTime = Math.max(0, Math.min(timeSec, audio.duration));
      setCurrentTime(audio.currentTime);
    },
    [getActiveAudio]
  );

  const setVolume = useCallback((v) => {
    const clamped = Math.max(0, Math.min(1, Number(v)));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const addCustomStream = useCallback(({ title, url, genre = "My Library" }) => {
    const trimmed = String(url || "").trim();
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Stream URL must start with http:// or https://");
    }
    const track = {
      id: makeId(),
      title: String(title || "").trim() || parsed.hostname.replace(/^www\./, ""),
      subtitle: parsed.hostname,
      genre,
      url: parsed.href,
      accent: "#fb923c",
      live: true,
      custom: true,
    };
    setCustomTracks((prev) => {
      const next = [track, ...prev];
      localStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
      return next;
    });
    return track;
  }, []);

  const removeCustomTrack = useCallback(
    (id) => {
      setCustomTracks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        localStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
        return next;
      });
      setLocalTracks((prev) => {
        const found = prev.find((t) => t.id === id);
        if (found?.url?.startsWith("blob:")) {
          URL.revokeObjectURL(found.url);
          localBlobUrlsRef.current.delete(found.url);
        }
        return prev.filter((t) => t.id !== id);
      });
      if (currentTrackId === id) {
        stopBoth();
        setIsPlaying(false);
        setCurrentTrackId(CURATED_STATIONS[0].id);
      }
    },
    [currentTrackId, stopBoth]
  );

  const addLocalFiles = useCallback((fileList) => {
    const files = Array.from(fileList || []).filter((f) =>
      f.type.startsWith("audio/") || /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(f.name)
    );
    if (files.length === 0) return [];
    const created = files.map((file) => {
      const blobUrl = URL.createObjectURL(file);
      localBlobUrlsRef.current.add(blobUrl);
      const cleanName = file.name.replace(/\.[^.]+$/, "");
      return {
        id: makeId(),
        title: cleanName,
        subtitle: `Local file • ${(file.size / 1048576).toFixed(1)} MB`,
        genre: "My Library",
        url: blobUrl,
        accent: "#34d399",
        live: false,
        local: true,
        cors: true,
      };
    });
    setLocalTracks((prev) => [...created, ...prev]);
    return created;
  }, []);

  const value = {
    curatedStations: CURATED_STATIONS,
    customTracks,
    localTracks,
    allTracks,
    currentTrack,
    isPlaying,
    isBuffering,
    error,
    volume,
    muted,
    currentTime,
    duration,
    hasLiveAnalyser,
    analyserRef,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    addCustomStream,
    removeCustomTrack,
    addLocalFiles,
  };

  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}

export function useMusic() {
  const ctx = useContext(MusicContext);
  if (!ctx) throw new Error("useMusic must be used inside MusicProvider");
  return ctx;
}
