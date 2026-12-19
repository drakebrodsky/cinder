import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, ArrowRight, RotateCw, Search, Lock, MoreVertical,
  Plus, X, ZoomIn, ZoomOut, Maximize, Settings, History, Bookmark, Share, CodeXml, Puzzle,
  Gamepad2, Music2, Shield,
} from "lucide-react";
import { AddressBarMusicPill } from "./MiniPlayer";

const EASE = [0.22, 1, 0.36, 1];

export default function AddressBar({
  activeTab, showMusicPill, onNavigate, onBack, onForward, onReload,
  onNewTab, onCloseTab, onCloseAllTabs,
  zoomLevel, onZoomIn, onZoomOut, onResetZoom, onFullscreen, onInspect,
}) {
  const [input, setInput] = useState(activeTab?.url || "");
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);

  const inputRef = useRef(null);
  const barRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => { if (!focused) setInput(activeTab?.url || ""); }, [activeTab?.url, focused]);

  useEffect(() => {
    const focusBar = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        focusBar();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("cinder-focus-addressbar", focusBar);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("cinder-focus-addressbar", focusBar);
    };
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (barRef.current && !barRef.current.contains(e.target)) setSuggestions([]);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    if (!focused) return;
    const q = input.trim();
    if (!q || q.startsWith("http") || q.startsWith("cinder://") || q.includes(".")) { setSuggestions([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions.slice(0, 8) : []);
        setSelectedIdx(-1);
      } catch {}
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [input, focused]);

  const submit = (val) => { onNavigate(val); setSuggestions([]); setFocused(false); inputRef.current?.blur(); };
  const activeUrl = activeTab?.url || "";
  const isHome = !activeUrl || activeUrl === "cinder://newtab";
  const routeBadge = activeUrl.startsWith("/g/")
    ? { label: "Proxied", title: "Reverse-proxied through Cinder (/g/*)" }
    : activeUrl.startsWith("/stores/html/")
      ? { label: "Hosted", title: "Self-hosted HTML5 file" }
      : activeUrl.startsWith("http://") || activeUrl.startsWith("https://")
        ? { label: "UV Proxy", title: "Routed through Ultraviolet proxy" }
        : null;

  const triggerReload = () => {
    setSpinning(true);
    onReload();
    setTimeout(() => setSpinning(false), 450);
  };

  return (
    <div className="relative z-30 flex items-center gap-1.5 px-3 h-10 shrink-0 shell-bar border-b">
      <div className="flex items-center gap-0.5">
        <motion.button whileTap={{ scale: 0.88 }} onClick={onBack} disabled={!activeTab || activeTab.navIndex <= 0} className="p-1.5 rounded-lg hover:bg-white/5 text-white/75 disabled:opacity-25 transition-colors" title="Back"><ArrowLeft size={13} /></motion.button>
        <motion.button whileTap={{ scale: 0.88 }} onClick={onForward} disabled={!activeTab || activeTab.navIndex >= (activeTab.navStack?.length || 1) - 1} className="p-1.5 rounded-lg hover:bg-white/5 text-white/75 disabled:opacity-25 transition-colors" title="Forward"><ArrowRight size={13} /></motion.button>
        <motion.button whileTap={{ scale: 0.88 }} onClick={triggerReload} disabled={isHome} className="p-1.5 rounded-lg hover:bg-white/5 text-white/75 disabled:opacity-25 transition-colors" title="Reload">
          <motion.span animate={{ rotate: spinning ? 360 : 0 }} transition={{ duration: 0.42, ease: EASE }} className="block">
            <RotateCw size={12} />
          </motion.span>
        </motion.button>
      </div>

      <motion.div
        ref={barRef}
        animate={{ scale: focused ? 1.005 : 1 }}
        transition={{ duration: 0.18, ease: EASE }}
        onClick={() => inputRef.current?.focus()}
        className={`relative flex-1 flex items-center gap-2 rounded-full px-3.5 py-1.5 mx-1.5 cursor-text transition-colors ${focused ? "bg-white/[0.08]" : "bg-white/[0.045]"}`}
        style={{
          border: focused ? "1px solid color-mix(in srgb, var(--theme-accent) 45%, transparent)" : "1px solid var(--theme-border)",
          boxShadow: focused ? "0 0 18px color-mix(in srgb, var(--theme-accent) 14%, transparent)" : "none",
        }}
      >
        <AnimatePresence mode="wait">
          {focused ? (
            <motion.span key="search" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.7, opacity: 0 }} transition={{ duration: 0.12 }}>
              <Search size={12} style={{ color: "var(--theme-accent)" }} className="shrink-0" />
            </motion.span>
          ) : (
            <motion.span key="lock" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.7, opacity: 0 }} transition={{ duration: 0.12 }}>
              <Lock size={11} className="text-white/45 shrink-0" />
            </motion.span>
          )}
        </AnimatePresence>

        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => { setFocused(true); setInput(activeTab?.url === "cinder://newtab" ? "" : activeTab?.url || ""); }}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "Escape") { setSuggestions([]); setFocused(false); inputRef.current?.blur(); }
            else if (e.key === "ArrowDown" && suggestions.length) { e.preventDefault(); setSelectedIdx((i) => (i + 1) % suggestions.length); }
            else if (e.key === "ArrowUp" && suggestions.length) { e.preventDefault(); setSelectedIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1)); }
            else if (e.key === "Enter") { e.preventDefault(); submit(selectedIdx >= 0 && suggestions[selectedIdx] ? suggestions[selectedIdx].label : input); }
          }}
          placeholder="Search or enter URL..."
          spellCheck={false}
          className="flex-1 bg-transparent text-[12px] text-white/90 placeholder:text-white/35 outline-none"
        />

        {!focused && routeBadge && (
          <span
            title={routeBadge.title}
            className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider bg-white/[0.06] border border-white/10 text-white/60 shrink-0"
          >
            {routeBadge.label}
          </span>
        )}

        <AnimatePresence>
          {focused && suggestions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.16, ease: EASE }}
              className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl overflow-hidden glass-heavy"
            >
              {suggestions.map((s, idx) => (
                <button key={`${s.label}-${idx}`} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => submit(s.label)} onMouseEnter={() => setSelectedIdx(idx)} className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[12px] transition-colors ${idx === selectedIdx ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/5"}`}>
                  <Search size={11} style={{ color: idx === selectedIdx ? "var(--theme-accent)" : undefined }} className="text-white/35 shrink-0" />
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {showMusicPill && (
        <AddressBarMusicPill onOpenHub={() => onNavigate("cinder://music")} />
      )}

      <div className="relative shrink-0" ref={menuRef}>
        <motion.button whileTap={{ scale: 0.9 }} onClick={() => setMenuOpen((o) => !o)} className="p-1.5 rounded-lg hover:bg-white/5 text-white/75" title="Menu"><MoreVertical size={14} /></motion.button>
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -6 }}
              transition={{ duration: 0.16, ease: EASE }}
              style={{ transformOrigin: "top right" }}
              className="absolute top-full right-0 mt-1.5 w-56 glass-heavy rounded-xl py-1 z-50"
            >
              {[{ label: "New tab", icon: Plus, action: onNewTab }, { label: "Close tab", icon: X, action: onCloseTab }, { label: "Close all tabs", icon: X, action: onCloseAllTabs }].map((item) => (
                <button key={item.label} onClick={() => { item.action(); setMenuOpen(false); }} className="w-full flex items-center gap-3 px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 transition-colors">
                  <item.icon size={13} className="text-white/45" /><span>{item.label}</span>
                </button>
              ))}
              <div className="h-px bg-white/10 my-1 mx-3" />
              <div className="flex items-center gap-1 px-3.5 py-1.5">
                <span className="text-[12px] text-white/60 mr-auto">Zoom</span>
                <button onClick={onZoomOut} className="p-1 rounded hover:bg-white/10 text-white/70"><ZoomOut size={13} /></button>
                <button onClick={onResetZoom} className="px-1.5 py-0.5 rounded hover:bg-white/10 text-[11px] font-mono text-white/80 min-w-[40px]">{zoomLevel}%</button>
                <button onClick={onZoomIn} className="p-1 rounded hover:bg-white/10 text-white/70"><ZoomIn size={13} /></button>
                <button onClick={() => { onFullscreen(); setMenuOpen(false); }} className="p-1 rounded hover:bg-white/10 text-white/70 ml-1" title="Fullscreen"><Maximize size={13} /></button>
              </div>
              <div className="h-px bg-white/10 my-1 mx-3" />
              {[
                { label: "Game Stores", icon: Gamepad2, url: "cinder://games" },
                { label: "Music & Radio", icon: Music2, url: "cinder://music" },
                { label: "Admin Dashboard", icon: Shield, url: "cinder://admin" },
                { label: "Appearance & Settings", icon: Settings, url: "cinder://settings" },
                { label: "Userscripts & Extensions", icon: Puzzle, url: "cinder://extensions" },
                { label: "History", icon: History, url: "cinder://history" },
                { label: "Bookmarks", icon: Bookmark, url: "cinder://bookmarks" },
              ].map((item) => (
                <button key={item.label} onClick={() => { onNavigate(item.url); setMenuOpen(false); }} className="w-full flex items-center gap-3 px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 transition-colors">
                  <item.icon size={13} className="text-white/45" /><span>{item.label}</span>
                </button>
              ))}
              <button onClick={() => { onInspect?.(); setMenuOpen(false); }} className="w-full flex items-center gap-3 px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 transition-colors">
                <CodeXml size={13} className="text-white/45" /><span>Inspect</span>
              </button>
              <div className="h-px bg-white/10 my-1 mx-3" />
              <button onClick={() => { if (activeTab?.url) navigator.clipboard?.writeText(activeTab.url); setMenuOpen(false); }} className="w-full flex items-center gap-3 px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 transition-colors">
                <Share size={13} className="text-white/45" /><span>Copy URL</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}