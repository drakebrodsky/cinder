import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Search, Plus, Globe, Settings, History, Trash2 } from "lucide-react";
import { getFavicon } from "../hooks/useTabs";

const DEFAULT_BOOKMARKS = [
  { id: "1", title: "GitHub", url: "https://github.com" },
  { id: "2", title: "DuckDuckGo", url: "https://duckduckgo.com" },
  { id: "3", title: "Wikipedia", url: "https://wikipedia.org" },
];

export default function StartHub({ onNavigate }) {
  const [query, setQuery] = useState("");
  const [bookmarks, setBookmarks] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cinder-bookmarks") || "null");
      return Array.isArray(saved) && saved.length ? saved : DEFAULT_BOOKMARKS;
    } catch {
      return DEFAULT_BOOKMARKS;
    }
  });
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const saveBookmark = (e) => {
    e.preventDefault();
    if (!newUrl.trim()) return;
    const url = newUrl.startsWith("http") ? newUrl.trim() : `https://${newUrl.trim()}`;
    const title = newTitle.trim() || new URL(url).hostname.replace(/^www\./, "");
    const next = [...bookmarks, { id: String(Date.now()), title, url }];
    setBookmarks(next);
    localStorage.setItem("cinder-bookmarks", JSON.stringify(next));
    setNewTitle("");
    setNewUrl("");
    setAdding(false);
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-5 overflow-hidden bg-black">
      <div className="relative z-10 flex w-full max-w-[520px] flex-col items-center gap-6 text-center">
        <motion.h1
          initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.35 }}
          className="font-cursive text-7xl sm:text-8xl text-white select-none leading-none"
          style={{ textShadow: "0 0 28px hsla(0, 0%, 100%, 0.14)" }}
        >
          cinder
        </motion.h1>

        <motion.form
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) onNavigate(query);
          }}
          className="w-full max-w-[480px]"
        >
          <div className="flex items-center gap-3 rounded-2xl nt-search px-5 py-3 focus-within:border-white/20 transition-colors">
            <Search size={15} className="text-white/45 shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or enter a URL..."
              spellCheck={false}
              className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 outline-none"
            />
          </div>
        </motion.form>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          className="flex flex-wrap justify-center gap-3.5"
        >
          {bookmarks.map((b) => (
            <button
              key={b.id}
              onClick={() => onNavigate(b.url)}
              className="group flex flex-col items-center justify-center gap-1.5 w-[80px] h-[80px] rounded-xl bg-white/[0.04] border border-white/10 hover:border-white/25 hover:-translate-y-1 transition-all"
            >
              <img
                src={getFavicon(b.url)}
                alt=""
                className="w-7 h-7 object-contain"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
              <span className="text-[11px] font-medium text-white/80 max-w-[68px] truncate">{b.title}</span>
            </button>
          ))}

          <button
            onClick={() => setAdding(true)}
            className="flex flex-col items-center justify-center gap-1.5 w-[80px] h-[80px] rounded-xl border border-dashed border-white/20 hover:border-white/40 hover:-translate-y-1 text-white/60 transition-all"
          >
            <Plus size={22} />
            <span className="text-[11px] font-medium">Add</span>
          </button>
        </motion.div>
      </div>

      {/* Quicklinks */}
      <nav className="fixed right-4 bottom-4 flex items-center gap-4 text-[11px] text-white/55">
        <button onClick={() => onNavigate("cinder://history")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <History size={13} /> History
        </button>
        <button onClick={() => onNavigate("cinder://settings")} className="flex items-center gap-1.5 hover:text-white transition-colors">
          <Settings size={13} /> Settings
        </button>
      </nav>

      {/* Add Bookmark Modal */}
      {adding && (
        <div
          onClick={() => setAdding(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveBookmark}
            className="w-full max-w-sm rounded-2xl bg-[#0c0c0c] border border-white/15 p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-white">Add Bookmark</h2>
            <div className="space-y-2.5">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Title (optional)"
                className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-white/30"
              />
              <input
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.com"
                required
                className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-white/30"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdding(false)} className="px-3 py-1.5 rounded-lg text-xs text-white/70 hover:bg-white/5">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-white text-black hover:bg-white/90">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}