import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Plus, Settings, History, Bookmark, Puzzle, Gamepad2, Music2 } from "lucide-react";
import { getFavicon } from "../hooks/useTabs";
import { getActiveTheme } from "../themes";
import { useMusic } from "../context/MusicContext";

const EASE = [0.22, 1, 0.36, 1];

const DEFAULT_BOOKMARKS = [
  { id: "1", title: "GitHub", url: "https://github.com" },
  { id: "2", title: "DuckDuckGo", url: "https://duckduckgo.com" },
  { id: "3", title: "Wikipedia", url: "https://wikipedia.org" },
];

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadBookmarks() {
  try {
    const raw = localStorage.getItem("cinder-bookmarks");
    if (raw === null) return DEFAULT_BOOKMARKS;
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? saved : DEFAULT_BOOKMARKS;
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

export default function StartHub({ onNavigate, presence }) {
  const { isPlaying, currentTrack } = useMusic();
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState(getActiveTheme);
  const [pulseGlow, setPulseGlow] = useState(false);
  const [bookmarks, setBookmarks] = useState(loadBookmarks);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [urlError, setUrlError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    const syncTheme = () => setTheme(getActiveTheme());
    const syncBookmarks = () => setBookmarks(loadBookmarks());
    window.addEventListener("cinder-settings-updated", syncTheme);
    window.addEventListener("cinder-bookmarks-updated", syncBookmarks);
    return () => {
      window.removeEventListener("cinder-settings-updated", syncTheme);
      window.removeEventListener("cinder-bookmarks-updated", syncBookmarks);
    };
  }, []);

  useEffect(() => {
    if (!theme.edgeGlow) {
      setPulseGlow(false);
      return;
    }
    let offTimer = null;
    const trigger = () => {
      setPulseGlow(true);
      clearTimeout(offTimer);
      offTimer = setTimeout(() => setPulseGlow(false), 2900);
    };
    const initial = setTimeout(trigger, 900);
    const loop = setInterval(trigger, 7500);
    return () => {
      clearTimeout(initial);
      clearTimeout(offTimer);
      clearInterval(loop);
    };
  }, [theme.edgeGlow]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const saveBookmark = (e) => {
    e.preventDefault();
    const raw = newUrl.trim();
    if (!raw) return;
    const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let parsed;
    try {
      parsed = new URL(candidate);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Invalid protocol");
      }
    } catch {
      setUrlError("Please enter a valid http:// or https:// URL.");
      return;
    }

    const title = newTitle.trim() || parsed.hostname.replace(/^www\./, "");
    const next = [...bookmarks, { id: makeId(), title, url: parsed.href }];
    setBookmarks(next);
    localStorage.setItem("cinder-bookmarks", JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("cinder-bookmarks-updated"));
    setNewTitle("");
    setNewUrl("");
    setUrlError("");
    setAdding(false);
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-5 overflow-hidden bg-transparent">
      {theme.showGrid && <div className="absolute inset-0 cinder-grid pointer-events-none" />}

      {presence && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          title={`Peak online this session: ${presence.peak}`}
          className="absolute bottom-4 left-4 z-10 inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-card text-[11px] font-mono text-white/80"
        >
          <span className={`w-2 h-2 rounded-full ${presence.connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
          <span>{presence.online} online</span>
        </motion.div>
      )}

      <div className="relative z-10 flex w-full max-w-[520px] flex-col items-center gap-6 text-center">
        <motion.h1
          initial={{ opacity: 0, y: 18, letterSpacing: "0.14em", filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, letterSpacing: "-0.02em", filter: "blur(0px)" }}
          transition={{ duration: 0.45, ease: EASE }}
          className="font-cursive text-7xl sm:text-8xl select-none leading-none"
          style={{
            color: "#ffffff",
            textShadow: `0 0 32px color-mix(in srgb, ${theme.accent} 42%, transparent)`,
          }}
        >
          cinder
        </motion.h1>

        <motion.form
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, delay: 0.1, ease: EASE }}
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) onNavigate(query);
          }}
          className="w-full max-w-[480px]"
        >
          <motion.div
            whileHover={{ scale: 1.01 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative flex items-center gap-3 rounded-2xl nt-search px-5 py-3.5"
          >
            {pulseGlow && <div className="cinder-edge-glow" aria-hidden="true" />}
            <Search size={15} style={{ color: theme.accent }} className="shrink-0 opacity-85" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or enter a URL..."
              spellCheck={false}
              className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 outline-none"
            />
            <kbd
              title="Press / to focus search or Ctrl+K for Command Palette"
              className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-white/40"
            >
              /
            </kbd>
          </motion.div>
        </motion.form>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.18 }}
          className="flex flex-wrap justify-center gap-3.5"
        >
          {bookmarks.map((b, i) => (
            <motion.button
              key={b.id}
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.2 + i * 0.045, ease: EASE }}
              whileHover={{ y: -4, scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate(b.url)}
              className="group glass-card flex flex-col items-center justify-center gap-1.5 w-[82px] h-[82px] rounded-xl"
            >
              <img
                src={getFavicon(b.url)}
                alt=""
                className="w-7 h-7 object-contain transition-transform duration-200 group-hover:scale-110"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <span className="text-[11px] font-medium text-white/85 max-w-[68px] truncate">{b.title}</span>
            </motion.button>
          ))}
          <motion.button
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, delay: 0.2 + bookmarks.length * 0.045, ease: EASE }}
            whileHover={{ y: -4, scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              setUrlError("");
              setAdding(true);
            }}
            className="flex flex-col items-center justify-center gap-1.5 w-[82px] h-[82px] rounded-xl border border-dashed text-white/60 hover:text-white transition-colors"
            style={{ borderColor: theme.border }}
          >
            <Plus size={22} style={{ color: theme.accent }} />
            <span className="text-[11px] font-medium">Add</span>
          </motion.button>
        </motion.div>

        {/* Platform Hub Quick Launchers */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.28, ease: EASE }}
          className="flex flex-wrap items-center justify-center gap-2.5 pt-1"
        >
          <motion.button
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onNavigate("cinder://games")}
            className="glass-card flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-white/85 hover:text-white"
          >
            <Gamepad2 size={14} style={{ color: theme.accent }} />
            <span>Games Catalog</span>
          </motion.button>
          <motion.button
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onNavigate("cinder://music")}
            className="glass-card flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-white/85 hover:text-white"
          >
            <Music2 size={14} style={{ color: theme.accent }} />
            <span>{isPlaying && currentTrack ? `Playing: ${currentTrack.title}` : "Music & Radio"}</span>
            {isPlaying && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
          </motion.button>
        </motion.div>
      </div>

      <motion.nav
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.35, ease: EASE }}
        className="absolute right-4 bottom-4 z-10 flex flex-wrap items-center justify-end gap-4 text-[11px] text-white/60"
      >
        <button onClick={() => onNavigate("cinder://games")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <Gamepad2 size={13} /> Games
        </button>
        <button onClick={() => onNavigate("cinder://music")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <Music2 size={13} /> Music
        </button>
        <button onClick={() => onNavigate("cinder://bookmarks")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <Bookmark size={13} /> Bookmarks
        </button>
        <button onClick={() => onNavigate("cinder://history")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <History size={13} /> History
        </button>
        <button onClick={() => onNavigate("cinder://extensions")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <Puzzle size={13} /> Extensions
        </button>
        <button onClick={() => onNavigate("cinder://settings")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <Settings size={13} /> Appearance &amp; Settings
        </button>
      </motion.nav>

      <AnimatePresence>
        {adding && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setAdding(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={saveBookmark}
              className="w-full max-w-sm rounded-2xl glass-heavy p-5 space-y-4"
            >
              <h2 className="text-base font-semibold text-white">Add Bookmark</h2>
              <div className="space-y-2.5">
                <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Title (optional)" className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-white/30" />
                <input
                  value={newUrl}
                  onChange={(e) => {
                    setNewUrl(e.target.value);
                    setUrlError("");
                  }}
                  placeholder="https://example.com"
                  required
                  className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-white/30"
                />
                {urlError && <p className="text-[11px] text-red-400">{urlError}</p>}
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdding(false)} className="px-3 py-1.5 rounded-lg text-xs text-white/70 hover:bg-white/5">Cancel</button>
                <motion.button whileTap={{ scale: 0.96 }} type="submit" style={{ backgroundColor: theme.accent }} className="px-4 py-1.5 rounded-lg text-xs font-semibold text-black hover:opacity-90">Save</motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
