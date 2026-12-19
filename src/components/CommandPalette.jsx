import { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Plus, Settings, History, Bookmark, Puzzle,
  SquareSplitHorizontal, CodeXml, Palette, Globe, CornerDownLeft,
  Gamepad2, Music2, Play, Pause, SkipForward, Radio, Shield,
} from "lucide-react";
import { THEMES, applyThemeToDom } from "../themes";
import { CURATED_GAMES } from "../data/games";
import { CURATED_STATIONS } from "../data/stations";
import { useMusic } from "../context/MusicContext";

const EASE = [0.22, 1, 0.36, 1];

export default function CommandPalette({
  open,
  onClose,
  tabs,
  activeTabId,
  onSelectTab,
  onNavigate,
  onNewTab,
  onToggleSplit,
  onInspect,
}) {
  const { isPlaying, currentTrack, togglePlay, nextTrack, playTrack } = useMusic();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const quickActions = [
      { id: "act-newtab", group: "Actions", label: "New Tab", icon: Plus, run: () => onNewTab() },
      {
        id: "act-music-toggle",
        group: "Music",
        label: isPlaying ? `Pause Music (${currentTrack?.title || "Radio"})` : `Play Music (${currentTrack?.title || "Radio"})`,
        icon: isPlaying ? Pause : Play,
        run: () => togglePlay(),
      },
      { id: "act-music-next", group: "Music", label: "Next Radio Station", icon: SkipForward, run: () => nextTrack() },
      {
        id: "act-split",
        group: "Actions",
        label: "Toggle Split View on Active Tab",
        icon: SquareSplitHorizontal,
        run: () => activeTabId && onToggleSplit(activeTabId),
      },
      { id: "act-inspect", group: "Actions", label: "Toggle Inspect Drawer", icon: CodeXml, run: () => onInspect() },
      { id: "nav-home", group: "Platform", label: "Start Hub", icon: Globe, run: () => onNavigate("cinder://newtab") },
      { id: "nav-games", group: "Platform", label: "Game Stores", icon: Gamepad2, run: () => onNavigate("cinder://games") },
      { id: "nav-music", group: "Platform", label: "Music & Radio Hub", icon: Music2, run: () => onNavigate("cinder://music") },
      { id: "nav-admin", group: "Platform", label: "Admin Dashboard", icon: Shield, run: () => onNavigate("cinder://admin") },
      { id: "nav-settings", group: "Pages", label: "Appearance & Settings", icon: Settings, run: () => onNavigate("cinder://settings") },
      { id: "nav-extensions", group: "Pages", label: "Userscripts & Extensions", icon: Puzzle, run: () => onNavigate("cinder://extensions") },
      { id: "nav-bookmarks", group: "Pages", label: "Bookmarks", icon: Bookmark, run: () => onNavigate("cinder://bookmarks") },
      { id: "nav-history", group: "Pages", label: "History", icon: History, run: () => onNavigate("cinder://history") },
    ];

    const tabItems = tabs.map((t) => ({
      id: `tab-${t.id}`,
      group: "Open Tabs",
      label: t.title || "Home",
      sub: t.url,
      icon: Globe,
      run: () => onSelectTab(t.id),
    }));

    const themeItems = THEMES.map((th) => ({
      id: `theme-${th.id}`,
      group: "Themes",
      label: `Theme: ${th.name}`,
      sub: th.desc,
      icon: Palette,
      accent: th.accent,
      run: () => {
        localStorage.setItem("cinder-theme", th.id);
        localStorage.removeItem("cinder-accent");
        localStorage.removeItem("cinder-bg");
        applyThemeToDom();
        window.dispatchEvent(new CustomEvent("cinder-settings-updated"));
      },
    }));

    const gameItems = q
      ? CURATED_GAMES.map((g) => ({
          id: `game-${g.id}`,
          group: "Games",
          label: g.title,
          sub: `${g.category} • ${g.description}`,
          icon: Gamepad2,
          accent: g.accent,
          run: () => onNavigate(g.url),
        }))
      : [];

    const stationItems = q
      ? CURATED_STATIONS.map((s) => ({
          id: `station-${s.id}`,
          group: "Radio",
          label: `Play: ${s.title}`,
          sub: `${s.genre} • ${s.subtitle}`,
          icon: Radio,
          accent: s.accent,
          run: () => playTrack(s),
        }))
      : [];

    const combined = [...tabItems, ...quickActions, ...gameItems, ...stationItems, ...themeItems];
    const filtered = q
      ? combined.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            (item.sub && item.sub.toLowerCase().includes(q)) ||
            item.group.toLowerCase().includes(q)
        )
      : combined.slice(0, 12);

    if (query.trim()) {
      filtered.push({
        id: "search-web",
        group: "Navigate",
        label: `Open or search "${query.trim()}"`,
        icon: Search,
        run: () => onNavigate(query.trim()),
      });
    }

    return filtered;
  }, [query, tabs, activeTabId, onNewTab, onToggleSplit, onInspect, onNavigate, onSelectTab, isPlaying, currentTrack, togglePlay, nextTrack, playTrack]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  const execute = (item) => {
    if (!item) return;
    item.run();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-[250] flex items-start justify-center pt-[14vh] px-4 bg-black/65 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl glass-heavy overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
              <Search size={16} style={{ color: "var(--theme-accent)" }} className="shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") onClose();
                  else if (e.key === "ArrowDown" && items.length) {
                    e.preventDefault();
                    setSelected((i) => (i + 1) % items.length);
                  } else if (e.key === "ArrowUp" && items.length) {
                    e.preventDefault();
                    setSelected((i) => (i <= 0 ? items.length - 1 : i - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    execute(items[selected]);
                  }
                }}
                placeholder="Type a command, switch tabs, or search..."
                spellCheck={false}
                className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 outline-none"
              />
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/50">ESC</kbd>
            </div>

            <div className="max-h-[340px] overflow-y-auto hub-scroll p-2 space-y-1">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === selected;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelected(idx)}
                    onClick={() => execute(item)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                      isSelected ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/[0.05]"
                    }`}
                  >
                    <Icon
                      size={14}
                      style={{ color: item.accent || (isSelected ? "var(--theme-accent)" : undefined) }}
                      className="shrink-0 opacity-85"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate">{item.label}</div>
                      {item.sub && <div className="text-[10px] text-white/40 truncate">{item.sub}</div>}
                    </div>
                    <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-white/45 shrink-0">
                      {item.group}
                    </span>
                    {isSelected && <CornerDownLeft size={12} className="text-white/45 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}