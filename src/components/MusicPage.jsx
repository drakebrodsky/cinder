import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  Radio, Upload, Plus, Trash2, Music2, Loader2, Disc3,
} from "lucide-react";
import { useMusic } from "../context/MusicContext";
import { MUSIC_GENRES } from "../data/stations";

const EASE = [0.22, 1, 0.36, 1];

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function AudioVisualizer({ analyserRef, isPlaying, hasLiveAnalyser, accent }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let raf = 0;
    let phase = 0;
    const bars = 40;
    const smoothed = new Float32Array(bars);

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let freqData = null;
      if (isPlaying && hasLiveAnalyser && analyserRef.current) {
        freqData = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(freqData);
      }

      phase += 0.06;
      const gap = 4;
      const barW = Math.max(2, (w - gap * (bars - 1)) / bars);

      const resolvedAccent =
        accent || getComputedStyle(document.documentElement).getPropertyValue("--theme-accent").trim() || "#fb923c";

      for (let i = 0; i < bars; i++) {
        let target = 0.06;
        if (isPlaying) {
          if (freqData) {
            const bin = Math.min(freqData.length - 1, Math.floor((i / bars) * freqData.length * 0.85));
            target = Math.max(0.08, freqData[bin] / 255);
          } else {
            // Smooth fallback wave when playing a non-CORS external stream
            target =
              0.22 +
              0.38 * Math.abs(Math.sin(phase + i * 0.34)) +
              0.22 * Math.abs(Math.cos(phase * 1.4 - i * 0.21));
          }
        }
        smoothed[i] += (target - smoothed[i]) * 0.22;
        const barH = Math.max(4, smoothed[i] * (h - 6));
        const x = i * (barW + gap);
        const y = h - barH;

        ctx.fillStyle = resolvedAccent;
        ctx.globalAlpha = 0.28 + smoothed[i] * 0.72;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [analyserRef, isPlaying, hasLiveAnalyser, accent]);

  return <canvas ref={canvasRef} className="w-full h-20 block" />;
}

export default function MusicPage() {
  const {
    curatedStations,
    customTracks,
    localTracks,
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
  } = useMusic();

  const [genre, setGenre] = useState("All");
  const [streamTitle, setStreamTitle] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [streamErr, setStreamErr] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const userLibrary = [...localTracks, ...customTracks];

  const visibleTracks =
    genre === "My Library"
      ? userLibrary
      : genre === "All"
        ? [...userLibrary, ...curatedStations]
        : curatedStations.filter((s) => s.genre === genre);

  const handleAddStream = (e) => {
    e.preventDefault();
    setStreamErr("");
    try {
      const added = addCustomStream({ title: streamTitle, url: streamUrl });
      setStreamTitle("");
      setStreamUrl("");
      playTrack(added);
    } catch (err) {
      setStreamErr(err?.message || "Enter a valid http:// or https:// audio stream URL.");
    }
  };

  const handleFiles = (files) => {
    const added = addLocalFiles(files);
    if (added.length > 0) {
      playTrack(added[0]);
    }
  };

  return (
    <div className="absolute inset-0 overflow-y-auto hub-scroll p-6 sm:p-10">
      <div className="max-w-5xl mx-auto space-y-6 pb-14">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <h1 className="font-cursive text-5xl text-white leading-none">Music &amp; Radio</h1>
            <p className="text-xs text-white/50 mt-2">
              Persistent audio across all tabs — live lo-fi &amp; synthwave radio, custom streams, and local files.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-card text-xs text-white/85 hover:text-white"
            >
              <Upload size={13} style={{ color: "var(--theme-accent)" }} /> Load Audio Files
            </button>
          </div>
        </motion.div>

        {/* Now Playing Hero */}
        {currentTrack && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.04, ease: EASE }}
            className="glass-card rounded-2xl p-6 space-y-5 relative overflow-hidden"
          >
            <div className="flex flex-col md:flex-row md:items-center gap-5">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 relative"
                style={{
                  background: `radial-gradient(circle at 30% 25%, color-mix(in srgb, ${currentTrack.accent || "var(--theme-accent)"} 40%, transparent), rgba(0,0,0,0.65))`,
                  border: "1px solid var(--theme-border)",
                }}
              >
                <Disc3
                  size={30}
                  style={{ color: currentTrack.accent || "var(--theme-accent)" }}
                  className={isPlaying ? "animate-[spin_6s_linear_infinite]" : ""}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  {currentTrack.live ? (
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Live Stream
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                      Local Audio
                    </span>
                  )}
                  <span className="text-[10px] font-mono uppercase tracking-wider text-white/45">
                    {currentTrack.genre}
                  </span>
                </div>
                <h2 className="text-2xl font-display font-bold text-white truncate mt-1">
                  {currentTrack.title}
                </h2>
                <p className="text-xs text-white/55 truncate">{currentTrack.subtitle}</p>
                {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
              </div>

              {/* Transport Controls */}
              <div className="flex items-center gap-2 shrink-0">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={prevTrack}
                  className="p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-white/80 transition-colors"
                  title="Previous"
                >
                  <SkipBack size={16} />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={togglePlay}
                  style={{ backgroundColor: currentTrack.accent || "var(--theme-accent)" }}
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-black shadow-lg"
                  title={isPlaying ? "Pause" : "Play"}
                >
                  {isBuffering ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : isPlaying ? (
                    <Pause size={20} fill="currentColor" />
                  ) : (
                    <Play size={20} fill="currentColor" className="ml-0.5" />
                  )}
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={nextTrack}
                  className="p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-white/80 transition-colors"
                  title="Next"
                >
                  <SkipForward size={16} />
                </motion.button>
              </div>
            </div>

            {/* Live Frequency Visualizer */}
            <div className="rounded-xl bg-black/35 border border-white/[0.06] px-3 pt-3 pb-1">
              <AudioVisualizer
                analyserRef={analyserRef}
                isPlaying={isPlaying}
                hasLiveAnalyser={hasLiveAnalyser}
                accent={currentTrack.accent}
              />
            </div>

            {/* Scrubber & Volume */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              {!currentTrack.live && duration > 0 ? (
                <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                  <span className="text-[11px] font-mono text-white/50 w-9">{formatTime(currentTime)}</span>
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    step={0.5}
                    value={currentTime}
                    onChange={(e) => seek(Number(e.target.value))}
                    className="flex-1 accent-white cursor-pointer"
                  />
                  <span className="text-[11px] font-mono text-white/50 w-9 text-right">{formatTime(duration)}</span>
                </div>
              ) : (
                <div className="text-[11px] font-mono text-white/40">
                  {isPlaying ? "Streaming continuously across tabs" : "Press play to tune in"}
                </div>
              )}

              <div className="flex items-center gap-2.5 w-40">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="text-white/70 hover:text-white transition-colors"
                  title={muted ? "Unmute" : "Mute"}
                >
                  {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="flex-1 accent-white cursor-pointer"
                />
                <span className="text-[10px] font-mono text-white/45 w-8 text-right">
                  {Math.round((muted ? 0 : volume) * 100)}%
                </span>
              </div>
            </div>
          </motion.section>
        )}

        {/* Genre Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {MUSIC_GENRES.map((g) => {
            const active = genre === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(g)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  active
                    ? "text-black font-semibold"
                    : "glass-card text-white/70 hover:text-white"
                }`}
                style={active ? { backgroundColor: "var(--theme-accent)" } : undefined}
              >
                {g}
                {g === "My Library" && userLibrary.length > 0 ? ` (${userLibrary.length})` : ""}
              </button>
            );
          })}
        </div>

        {/* Station / Library Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleTracks.map((track, idx) => {
            const active = currentTrack?.id === track.id;
            return (
              <motion.div
                key={track.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.25), ease: EASE }}
                onClick={() => (active ? togglePlay() : playTrack(track))}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    active ? togglePlay() : playTrack(track);
                  }
                }}
                className="group glass-card rounded-2xl p-4 text-left cursor-pointer flex items-center gap-3.5 relative overflow-hidden"
                style={
                  active
                    ? {
                        borderColor: `color-mix(in srgb, ${track.accent || "var(--theme-accent)"} 60%, transparent)`,
                        boxShadow: `0 10px 30px rgba(0,0,0,0.38), 0 0 22px color-mix(in srgb, ${track.accent || "var(--theme-accent)"} 18%, transparent)`,
                      }
                    : undefined
                }
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
                  style={{
                    background: `radial-gradient(circle at 30% 30%, color-mix(in srgb, ${track.accent || "var(--theme-accent)"} 35%, transparent), rgba(0,0,0,0.55))`,
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  {active && isPlaying ? (
                    <Pause size={16} style={{ color: track.accent || "var(--theme-accent)" }} fill="currentColor" />
                  ) : track.live ? (
                    <Radio size={16} style={{ color: track.accent || "var(--theme-accent)" }} />
                  ) : (
                    <Music2 size={16} style={{ color: track.accent || "var(--theme-accent)" }} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-white truncate">{track.title}</span>
                    {active && isPlaying && (
                      <span className="flex items-end gap-0.5 h-3 shrink-0 ml-1">
                        <span className="w-0.5 bg-current rounded-full animate-pulse h-2" style={{ color: track.accent }} />
                        <span className="w-0.5 bg-current rounded-full animate-pulse h-3" style={{ color: track.accent, animationDelay: "120ms" }} />
                        <span className="w-0.5 bg-current rounded-full animate-pulse h-1.5" style={{ color: track.accent, animationDelay: "240ms" }} />
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-white/50 truncate mt-0.5">{track.subtitle}</div>
                </div>

                {(track.custom || track.local) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCustomTrack(track.id);
                    }}
                    title="Remove track"
                    className="p-1.5 rounded-lg text-white/40 hover:text-red-300 hover:bg-red-500/20 opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>

        {genre === "My Library" && userLibrary.length === 0 && (
          <div className="text-center py-8 text-xs text-white/45">
            No custom streams or local files added yet. Drop audio files or paste a stream URL below.
          </div>
        )}

        {/* Custom Stream URL & Local Audio Drop Zone */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleAddStream} className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              <Plus size={14} style={{ color: "var(--theme-accent)" }} />
              <span>Add Custom Radio / Audio URL</span>
            </div>
            <div className="space-y-2">
              <input
                value={streamTitle}
                onChange={(e) => setStreamTitle(e.target.value)}
                placeholder="Station or track title (optional)"
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/35 outline-none focus:border-white/25"
              />
              <input
                value={streamUrl}
                onChange={(e) => {
                  setStreamUrl(e.target.value);
                  setStreamErr("");
                }}
                placeholder="https://example.com/stream.mp3"
                required
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white placeholder:text-white/35 outline-none focus:border-white/25"
              />
              {streamErr && <p className="text-[11px] text-red-400">{streamErr}</p>}
            </div>
            <button
              type="submit"
              style={{ backgroundColor: "var(--theme-accent)" }}
              className="px-4 py-1.5 rounded-xl text-black text-xs font-semibold hover:opacity-90"
            >
              Add &amp; Play
            </button>
          </form>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`glass-card rounded-2xl p-5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer border-dashed transition-colors ${
              dragOver ? "border-white/50 bg-white/10" : ""
            }`}
          >
            <Upload size={22} style={{ color: "var(--theme-accent)" }} />
            <div className="text-xs font-semibold text-white/90">Drop local audio files here</div>
            <div className="text-[11px] text-white/45">
              Supports MP3, WAV, OGG, FLAC, M4A — plays locally with full frequency visualizer
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
