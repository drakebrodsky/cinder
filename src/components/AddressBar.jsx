import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Search,
  Lock,
  MoreVertical,
  Plus,
  X,
  ZoomIn,
  ZoomOut,
  Maximize,
  Settings,
  History,
  Bookmark,
  Share,
} from "lucide-react";

export default function AddressBar({
  activeTab,
  onNavigate,
  onBack,
  onForward,
  onReload,
  onNewTab,
  onCloseTab,
  onCloseAllTabs,
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFullscreen,
}) {
  const [input, setInput] = useState(activeTab?.url || "");
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [menuOpen, setMenuOpen] = useState(false);

  const inputRef = useRef(null);
  const barRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!focused) setInput(activeTab?.url || "");
  }, [activeTab?.url, focused]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
    if (!q || q.startsWith("http") || q.startsWith("cinder://") || q.includes(".")) {
      setSuggestions([]);
      return;
    }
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
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [input, focused]);

  const submit = (val) => {
    onNavigate(val);
    setSuggestions([]);
    setFocused(false);
    inputRef.current?.blur();
  };

  const isHome = !activeTab?.url || activeTab.url === "cinder://newtab";

  return (
    <div className="relative z-30 flex items-center gap-1.5 px-3 h-10 shrink-0 shell-bar border-b border-white/[0.06]">
      <div className="flex items-center gap-0.5">
        <button
          onClick={onBack}
          disabled={!activeTab || activeTab.navIndex <= 0}
          className="p-1.5 rounded-lg hover:bg-white/5 text-white/75 disabled:opacity-25 transition-colors"
          title="Back"
        >
          <ArrowLeft size={13} />
        </button>
        <button
          onClick={onForward}
          disabled={!activeTab || activeTab.navIndex >= (activeTab.navStack?.length || 1) - 1}
          className="p-1.5 rounded-lg hover:bg-white/5 text-white/75 disabled:opacity-25 transition-colors"
          title="Forward"
        >
          <ArrowRight size={13} />
        </button>
        <button
          onClick={onReload}
          disabled={isHome}
          className="p-1.5 rounded-lg hover:bg-white/5 text-white/75 disabled:opacity-25 transition-colors"
          title="Reload"
        >
          <RotateCw size={12} />
        </button>
      </div>

      <div
        ref={barRef}
        onClick={() => inputRef.current?.focus()}
        className={`relative flex-1 flex items-center gap-2 rounded-full px-3.5 py-1.5 mx-1.5 cursor-text transition-all ${
          focused ? "bg-white/[0.08] ring-1 ring-white/20" : "bg-white/[0.045] border border-white/[0.08]"
        }`}
      >
        {focused ? (
          <Search size={12} className="text-white/45 shrink-0" />
        ) : (
          <Lock size={11} className="text-white/40 shrink-0" />
        )}

        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => {
            setFocused(true);
            setInput(activeTab?.url === "cinder://newtab" ? "" : activeTab?.url || "");
          }}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setSuggestions([]);
              setFocused(false);
              inputRef.current?.blur();
            } else if (e.key === "ArrowDown" && suggestions.length) {
              e.preventDefault();
              setSelectedIdx((i) => (i + 1) % suggestions.length);
            } else if (e.key === "ArrowUp" && suggestions.length) {
              e.preventDefault();
              setSelectedIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (selectedIdx >= 0 && suggestions[selectedIdx]) {
                submit(suggestions[selectedIdx].label);
              } else {
                submit(input);
              }
            }
          }}
          placeholder="Search or enter URL..."
          spellCheck={false}
          className="flex-1 bg-transparent text-[12px] text-white/90 placeholder:text-white/35 outline-none"
        />

        <AnimatePresence>
          {focused && suggestions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl overflow-hidden bg-black/85 border border-white/10 shadow-2xl backdrop-blur-xl"
            >
              {suggestions.map((s, idx) => (
                <button
                  key={`${s.label}-${idx}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => submit(s.label)}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[12px] transition-colors ${
                    idx === selectedIdx ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/5"
                  }`}
                >
                  <Search size={11} className="text-white/35 shrink-0" />
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative shrink-0" ref={menuRef}>
        <button
          onClick={() => setMenuOpen((o) => !o)}
          className="p-1.5 rounded-lg hover:bg-white/5 text-white/75 transition-colors"
          title="Menu"
        >
          <MoreVertical size={14} />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute top-full right-0 mt-1.5 w-56 bg-[#0a0a0a] border border-white/10 rounded-xl shadow-2xl py-1 z-50"
            >
              {[
                { label: "New tab", icon: Plus, action: onNewTab },
                { label: "Close tab", icon: X, action: onCloseTab },
                { label: "Close all tabs", icon: X, action: onCloseAllTabs },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => { item.action(); setMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 transition-colors"
                >
                  <item.icon size={13} className="text-white/40" />
                  <span>{item.label}</span>
                </button>
              ))}

              <div className="h-px bg-white/10 my-1 mx-3" />

              <div className="flex items-center gap-1 px-3.5 py-1.5">
                <span className="text-[12px] text-white/60 mr-auto">Zoom</span>
                <button onClick={onZoomOut} className="p-1 rounded hover:bg-white/10 text-white/70"><ZoomOut size={13} /></button>
                <button onClick={onResetZoom} className="px-1.5 py-0.5 rounded hover:bg-white/10 text-[11px] font-mono text-white/80 min-w-[40px]">{zoomLevel}%</button>
                <button onClick={onZoomIn} className="p-1 rounded hover:bg-white/10 text-white/70"><ZoomIn size={13} /></button>
                <button onClick={() => { onFullscreen(); setMenuOpen(false); }} className="p-1 rounded hover:bg-white/10 text-white/70 ml-1" title="Fullscreen">
                  <Maximize size={13} />
                </button>
              </div>

              <div className="h-px bg-white/10 my-1 mx-3" />

              {[
                { label: "Settings", icon: Settings, url: "cinder://settings" },
                { label: "History", icon: History, url: "cinder://history" },
                { label: "Bookmarks", icon: Bookmark, url: "cinder://bookmarks" },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => { onNavigate(item.url); setMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 transition-colors"
                >
                  <item.icon size={13} className="text-white/40" />
                  <span>{item.label}</span>
                </button>
              ))}

              <div className="h-px bg-white/10 my-1 mx-3" />

              <button
                onClick={() => {
                  if (activeTab?.url) navigator.clipboard?.writeText(activeTab.url);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-[12px] text-white/80 hover:bg-white/10 transition-colors"
              >
                <Share size={13} className="text-white/40" />
                <span>Copy URL</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}