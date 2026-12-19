import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Gamepad2,
  Maximize2,
  Minimize2,
  RotateCw,
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  Pin,
} from "lucide-react";

const EASE = [0.22, 1, 0.36, 1];
const AUTO_HIDE_MS = 3000;

export default function GameViewerBar({
  title,
  gameKey,
  containerRef,
  iframeRef,
  onReload,
  onBackToCatalog,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const hideTimerRef = useRef(null);

  const focusGameFrame = useCallback(() => {
    requestAnimationFrame(() => {
      try {
        iframeRef?.current?.focus();
        iframeRef?.current?.contentWindow?.focus?.();
      } catch {}
    });
  }, [iframeRef]);

  // Sync fullscreen icon with browser fullscreenchange event
  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement;
      setIsFullscreen(Boolean(fsEl && containerRef?.current && (fsEl === containerRef.current || fsEl.contains(containerRef.current))));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    onFsChange();
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [containerRef]);

  // Briefly reveal when switching to a different game
  useEffect(() => {
    setCollapsed(false);
  }, [gameKey]);

  // Auto-collapse after 3 seconds of idle time when expanded, unpinned, and not hovered
  useEffect(() => {
    clearTimeout(hideTimerRef.current);
    if (!collapsed && !pinned && !hovered) {
      hideTimerRef.current = setTimeout(() => {
        setCollapsed(true);
      }, AUTO_HIDE_MS);
    }
    return () => clearTimeout(hideTimerRef.current);
  }, [collapsed, pinned, hovered, gameKey]);

  const handleToggleFullscreen = async () => {
    const target = containerRef?.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (target?.requestFullscreen) {
        await target.requestFullscreen();
      }
    } catch {}
    focusGameFrame();
  };

  const handleReload = () => {
    setSpinning(true);
    onReload?.();
    setTimeout(() => setSpinning(false), 450);
    focusGameFrame();
  };

  const handleCollapse = () => {
    setPinned(false);
    setHovered(false);
    setCollapsed(true);
    focusGameFrame();
  };

  const handleTogglePin = () => {
    setPinned((p) => !p);
  };

  return (
    <div className="absolute top-0 left-0 right-0 z-30 flex justify-center pointer-events-none select-none">
      <AnimatePresence mode="wait">
        {collapsed ? (
          <motion.button
            key="pull-tab"
            type="button"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18, ease: EASE }}
            onMouseEnter={() => {
              setHovered(true);
              setCollapsed(false);
            }}
            onClick={() => setCollapsed(false)}
            title={`Show controls for ${title || "Game"}`}
            className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 rounded-b-xl backdrop-blur-md bg-zinc-900/75 border border-t-0 border-white/10 shadow-xl text-white/70 hover:text-white hover:bg-zinc-900/90 transition-colors cursor-pointer"
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: "var(--theme-accent)" }}
            />
            <Gamepad2 size={11} className="opacity-80" />
            <ChevronDown size={11} className="opacity-70" />
          </motion.button>
        ) : (
          <motion.div
            key="viewer-pill"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.96 }}
            transition={{ duration: 0.2, ease: EASE }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="pointer-events-auto mt-2.5 flex items-center gap-1 px-2.5 py-1.5 rounded-full backdrop-blur-md bg-zinc-900/75 border border-white/10 shadow-xl text-white max-w-[94vw]"
          >
            {/* Back to Catalog */}
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={onBackToCatalog}
              title="Back to Games Catalog"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full hover:bg-white/10 text-white/75 hover:text-white text-[11px] font-medium transition-colors shrink-0"
            >
              <ArrowLeft size={12} />
              <span className="hidden sm:inline">Games</span>
            </motion.button>

            <div className="w-px h-3.5 bg-white/10 mx-0.5 shrink-0" />

            {/* Game Title */}
            <div className="flex items-center gap-1.5 px-2 min-w-0">
              <Gamepad2 size={12} style={{ color: "var(--theme-accent)" }} className="shrink-0" />
              <span className="text-xs font-medium text-white/90 truncate max-w-[130px] sm:max-w-[220px]">
                {title || "Game"}
              </span>
            </div>

            <div className="w-px h-3.5 bg-white/10 mx-0.5 shrink-0" />

            {/* Reload Game */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={handleReload}
              title="Reload game"
              className="p-1.5 rounded-full hover:bg-white/10 text-white/75 hover:text-white transition-colors shrink-0"
            >
              <motion.span
                animate={{ rotate: spinning ? 360 : 0 }}
                transition={{ duration: 0.42, ease: EASE }}
                className="block"
              >
                <RotateCw size={12} />
              </motion.span>
            </motion.button>

            {/* Fullscreen Toggle */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="p-1.5 rounded-full hover:bg-white/10 text-white/75 hover:text-white transition-colors shrink-0"
            >
              {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            </motion.button>

            {/* Pin Toggle */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={handleTogglePin}
              title={pinned ? "Unpin bar (auto-hide after 3s)" : "Pin bar open"}
              className={`p-1.5 rounded-full transition-colors shrink-0 ${
                pinned ? "bg-white/15" : "hover:bg-white/10 text-white/60 hover:text-white"
              }`}
              style={pinned ? { color: "var(--theme-accent)" } : undefined}
            >
              <Pin size={12} className={pinned ? "fill-current" : ""} />
            </motion.button>

            {/* Collapse */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={handleCollapse}
              title="Collapse bar"
              className="p-1.5 rounded-full hover:bg-white/10 text-white/60 hover:text-white transition-colors shrink-0"
            >
              <ChevronUp size={13} />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
