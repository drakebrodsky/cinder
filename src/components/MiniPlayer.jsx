import { motion } from "framer-motion";
import { Play, Pause, SkipForward, Music2, Volume2, VolumeX, Loader2 } from "lucide-react";
import { useMusic } from "../context/MusicContext";

export function MiniPlayer({ collapsed, onOpenHub }) {
  const { currentTrack, isPlaying, isBuffering, togglePlay, nextTrack, muted, toggleMute } = useMusic();
  if (!currentTrack) return null;

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1 py-2 border-t" style={{ borderColor: "var(--theme-border)" }}>
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={togglePlay}
          title={`${isPlaying ? "Pause" : "Play"} ${currentTrack.title}`}
          className="relative w-8 h-8 rounded-xl glass-card flex items-center justify-center text-white/85"
        >
          {isBuffering ? (
            <Loader2 size={13} className="animate-spin" style={{ color: "var(--theme-accent)" }} />
          ) : isPlaying ? (
            <Pause size={13} style={{ color: "var(--theme-accent)" }} />
          ) : (
            <Play size={13} className="ml-0.5 text-white/75" />
          )}
        </motion.button>
      </div>
    );
  }

  return (
    <div className="px-2 py-2 border-t shrink-0" style={{ borderColor: "var(--theme-border)" }}>
      <div className="glass-card rounded-xl p-2.5 space-y-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenHub}
            title="Open Cinder Music"
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 relative overflow-hidden"
            style={{
              background: `radial-gradient(circle at 30% 30%, color-mix(in srgb, ${currentTrack.accent || "var(--theme-accent)"} 38%, transparent), rgba(0,0,0,0.55))`,
              border: "1px solid var(--theme-border)",
            }}
          >
            <Music2 size={14} style={{ color: currentTrack.accent || "var(--theme-accent)" }} />
            {isPlaying && (
              <span
                className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full animate-pulse"
                style={{ backgroundColor: currentTrack.accent || "var(--theme-accent)" }}
              />
            )}
          </button>

          <button type="button" onClick={onOpenHub} className="flex-1 min-w-0 text-left group">
            <div className="text-[11px] font-semibold text-white/90 truncate group-hover:text-white">
              {currentTrack.title}
            </div>
            <div className="text-[10px] text-white/45 truncate flex items-center gap-1">
              {currentTrack.live && (
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              )}
              <span className="truncate">{currentTrack.genre}</span>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={togglePlay}
              title={isPlaying ? "Pause" : "Play"}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-black hover:opacity-90 transition-opacity"
              style={{ backgroundColor: "var(--theme-accent)" }}
            >
              {isBuffering ? (
                <Loader2 size={12} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={12} fill="currentColor" />
              ) : (
                <Play size={12} fill="currentColor" className="ml-0.5" />
              )}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={nextTrack}
              title="Next station"
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
            >
              <SkipForward size={12} />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={toggleMute}
              title={muted ? "Unmute" : "Mute"}
              className="p-1.5 rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-colors"
            >
              {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AddressBarMusicPill({ onOpenHub }) {
  const { currentTrack, isPlaying, isBuffering, togglePlay } = useMusic();
  if (!currentTrack) return null;

  return (
    <div className="flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/10 pl-1 pr-2 py-0.5 shrink-0">
      <button
        type="button"
        onClick={togglePlay}
        title={isPlaying ? "Pause music" : "Play music"}
        className="w-5 h-5 rounded-full flex items-center justify-center text-black hover:opacity-90"
        style={{ backgroundColor: "var(--theme-accent)" }}
      >
        {isBuffering ? (
          <Loader2 size={10} className="animate-spin" />
        ) : isPlaying ? (
          <Pause size={10} fill="currentColor" />
        ) : (
          <Play size={10} fill="currentColor" className="ml-0.5" />
        )}
      </button>
      <button
        type="button"
        onClick={onOpenHub}
        title="Open Cinder Music"
        className="text-[11px] text-white/80 hover:text-white max-w-[90px] truncate pl-0.5"
      >
        {currentTrack.title}
      </button>
    </div>
  );
}
