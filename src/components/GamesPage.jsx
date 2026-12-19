import { useState, useMemo, useEffect, useCallback, useRef, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Gamepad2, Search, Play, Heart, Plus, Trash2,
  Maximize2, ExternalLink, Clock, Sparkles, Shield, FileCode2, Globe, Zap, Star,
} from "lucide-react";
import { CURATED_GAMES, GAME_CATEGORIES } from "../data/games";
import { toDirectGameUrl } from "../proxy";

const EASE = [0.22, 1, 0.36, 1];
const FAVORITES_KEY = "cinder-game-favorites";
const RECENTS_KEY = "cinder-game-recents";
const CUSTOM_GAMES_KEY = "cinder-custom-games";
const PAGE_SIZE = 48;

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readJson(key, fallback) {
  try {
    const val = JSON.parse(localStorage.getItem(key) || "null");
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function getGameInitials(title) {
  const clean = String(title || "G").replace(/[^a-zA-Z0-9\s]/g, " ").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || "G";
}

function accentForSlug(seed) {
  const palette = ["#fb923c", "#38bdf8", "#c084fc", "#34d399", "#f472b6", "#facc15", "#818cf8", "#22d3ee"];
  let hash = 0;
  const s = String(seed || "");
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

const ChoiceCard = memo(function ChoiceCard({ game, rank, isFav, onLaunch, onToggleFav }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [game.cover]);

  const showImage = Boolean(game.cover) && !imgFailed;
  const initials = getGameInitials(game.title);
  const accent = game.accent || accentForSlug(game.id);

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.18, ease: EASE }}
      className="group glass-card rounded-2xl overflow-hidden flex flex-col relative"
      style={{
        borderColor: `color-mix(in srgb, ${accent} 38%, var(--theme-border))`,
        boxShadow: `0 12px 32px rgba(0,0,0,0.34), 0 0 24px color-mix(in srgb, ${accent} 10%, transparent)`,
      }}
    >
      <div
        onClick={() => onLaunch(game, "current")}
        className="h-40 relative flex items-center justify-center cursor-pointer overflow-hidden"
        style={{
          background: `radial-gradient(circle at 22% 20%, color-mix(in srgb, ${accent} 38%, transparent), rgba(10, 10, 14, 0.86))`,
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {showImage ? (
          <>
            <img
              src={game.cover}
              alt={game.title}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/10" />
          </>
        ) : (
          <div
            className="relative z-10 w-16 h-16 rounded-2xl flex items-center justify-center font-display font-bold text-2xl text-white/95 backdrop-blur-md shadow-xl transition-transform duration-200 group-hover:scale-105"
            style={{
              background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 34%, rgba(255,255,255,0.08)), rgba(255,255,255,0.04))`,
              border: `1px solid color-mix(in srgb, ${accent} 48%, rgba(255,255,255,0.16))`,
            }}
          >
            {initials}
          </div>
        )}

        <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold text-black shadow" style={{ backgroundColor: "var(--theme-accent)" }}>
          <Star size={10} className="fill-black" />
          <span>{rank === 1 ? "#1 Pick" : `Choice #${rank}`}</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFav(game.id);
          }}
          title={isFav ? "Remove from favorites" : "Add to favorites"}
          className="absolute top-3 right-3 z-10 p-1.5 rounded-lg bg-black/60 backdrop-blur-md hover:bg-black/80 transition-colors"
        >
          <Heart
            size={12}
            className={isFav ? "text-rose-400 fill-rose-400" : "text-white/80 hover:text-white"}
          />
        </button>

        <div className="absolute bottom-3 left-3.5 right-3.5 z-10">
          <h3 className="text-base font-display font-bold text-white truncate drop-shadow">
            {game.title}
          </h3>
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-white/75">
            <span>{game.libraryName || "Featured"}</span>
            <span>•</span>
            <span>{game.categories?.[0] || game.category || "Arcade"}</span>
          </div>
        </div>
      </div>

      <div className="p-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onLaunch(game, "current")}
          style={{ backgroundColor: "var(--theme-accent)" }}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <Play size={12} fill="currentColor" /> Play Now
        </button>
        <button
          type="button"
          onClick={() => onLaunch(game, "fullscreen")}
          title="Play Fullscreen"
          className="p-2 rounded-xl bg-white/[0.07] hover:bg-white/15 text-white/80 transition-colors"
        >
          <Maximize2 size={13} />
        </button>
        <button
          type="button"
          onClick={() => onLaunch(game, "newtab")}
          title="Open in new tab"
          className="p-2 rounded-xl bg-white/[0.07] hover:bg-white/15 text-white/80 transition-colors"
        >
          <ExternalLink size={13} />
        </button>
      </div>
    </motion.div>
  );
});

const GameCard = memo(function GameCard({ game, isFav, isPinned, onLaunch, onToggleFav, onRemoveCustom }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [game.cover]);

  const isHtml = game.launchMode === "html" || game.url?.startsWith("/stores/html/");
  const isGProxied = game.url?.startsWith("/g/");
  const showImage = Boolean(game.cover) && !imgFailed;
  const initials = getGameInitials(game.title);
  const accent = game.accent || accentForSlug(game.id);
  const primaryCat = game.categories?.[0] || game.category || "Arcade";
  const badgeText = isGProxied
    ? "Proxied"
    : game.badge === "Direct"
      ? "Proxied"
      : game.badge || (isHtml ? "HTML5" : "Web");

  return (
    <div className="group glass-card rounded-2xl overflow-hidden flex flex-col">
      {/* Thumbnail or Glassmorphic Initials Fallback */}
      <div
        onClick={() => onLaunch(game, "current")}
        className="h-36 relative flex items-center justify-center cursor-pointer overflow-hidden"
        style={{
          background: `radial-gradient(circle at 25% 20%, color-mix(in srgb, ${accent} 32%, transparent), rgba(10, 10, 14, 0.84))`,
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        {showImage ? (
          <>
            <img
              src={game.cover}
              alt={game.title}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/10" />
          </>
        ) : (
          <div className="relative z-10 flex flex-col items-center justify-center">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center font-display font-bold text-xl tracking-tight text-white/95 backdrop-blur-md shadow-lg transition-transform duration-200 group-hover:scale-105"
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 28%, rgba(255,255,255,0.08)), rgba(255,255,255,0.04))`,
                border: `1px solid color-mix(in srgb, ${accent} 40%, rgba(255,255,255,0.14))`,
                boxShadow: `0 8px 24px rgba(0,0,0,0.35), inset 0 1px rgba(255,255,255,0.15)`,
              }}
            >
              {initials}
            </div>
          </div>
        )}

        {/* Top-left Pinned Star */}
        {isPinned && (
          <div
            title="Featured in Cinder's Choices"
            className="absolute top-2.5 left-2.5 z-10 p-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15"
            style={{ color: "var(--theme-accent)" }}
          >
            <Star size={10} className="fill-current" />
          </div>
        )}

        {/* Top-right Badge + Favorite */}
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1">
          <span
            title={
              isGProxied
                ? "Reverse-proxied through Cinder (/g/*)"
                : isHtml
                  ? "Self-hosted HTML5 file"
                  : "Web game via proxy"
            }
            className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-white/85"
          >
            {isGProxied ? <Zap size={9} /> : isHtml ? <FileCode2 size={9} /> : <Globe size={9} />}
            {badgeText}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFav(game.id);
            }}
            title={isFav ? "Remove from favorites" : "Add to favorites"}
            className="p-1.5 rounded-lg bg-black/60 backdrop-blur-md hover:bg-black/80 transition-colors"
          >
            <Heart
              size={12}
              className={isFav ? "text-rose-400 fill-rose-400" : "text-white/75 hover:text-white"}
            />
          </button>
        </div>

        {/* Bottom-left Title Overlay when thumbnail is visible */}
        <div className="absolute bottom-2.5 left-3 right-3 z-10 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white truncate drop-shadow">{game.title}</h3>
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-white/70 truncate">
              <span>{game.libraryName || "Library"}</span>
              <span>•</span>
              <span className="truncate">{primaryCat}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Tags & Launch Actions */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        {game.categories && game.categories.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {game.categories.slice(0, 3).map((cat) => (
              <span
                key={cat}
                className="text-[10px] px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.07] text-white/65"
              >
                {cat}
              </span>
            ))}
          </div>
        ) : game.description ? (
          <p className="text-[11px] text-white/55 line-clamp-2">{game.description}</p>
        ) : null}

        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => onLaunch(game, "current")}
            style={{ backgroundColor: "var(--theme-accent)" }}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-black text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Play size={12} fill="currentColor" /> Play
          </button>
          <button
            type="button"
            onClick={() => onLaunch(game, "fullscreen")}
            title="Play Fullscreen"
            className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/15 text-white/75 transition-colors"
          >
            <Maximize2 size={12} />
          </button>
          <button
            type="button"
            onClick={() => onLaunch(game, "newtab")}
            title="Open in new tab"
            className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/15 text-white/75 transition-colors"
          >
            <ExternalLink size={12} />
          </button>
          {game.custom && (
            <button
              type="button"
              onClick={() => onRemoveCustom(game.id)}
              title="Delete custom game"
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-red-500/20 text-white/55 hover:text-red-300 transition-colors"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export default function GamesPage({ onNavigate, onOpenNewTab, onPlayFullscreen }) {
  const [seraphGames, setSeraphGames] = useState([]);
  const [storeGames, setStoreGames] = useState([]);
  const [featuredShowcase, setFeaturedShowcase] = useState({
    title: "Cinder's Choices",
    subtitle: "Hand-picked games featured on Cinder",
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef(null);

  const [favorites, setFavorites] = useState(() => {
    const saved = readJson(FAVORITES_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });
  const [recents, setRecents] = useState(() => {
    const saved = readJson(RECENTS_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });
  const [customGames, setCustomGames] = useState(() => {
    const saved = readJson(CUSTOM_GAMES_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [adding, setAdding] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formCategory, setFormCategory] = useState("Arcade");
  const [formDesc, setFormDesc] = useState("");
  const [formErr, setFormErr] = useState("");

  const fetchCatalogs = useCallback(async () => {
    const [seraphRes, storesRes] = await Promise.allSettled([
      fetch("/data/games.json"),
      fetch("/api/stores"),
    ]);

    if (seraphRes.status === "fulfilled" && seraphRes.value.ok) {
      try {
        const raw = await seraphRes.value.json();
        if (Array.isArray(raw)) {
          setSeraphGames(
            raw.map((item) => {
              const cats = Array.isArray(item.categories) && item.categories.length > 0
                ? item.categories
                : ["Arcade"];
              const resolvedUrl = toDirectGameUrl(item.url);
              const isLocalHtml = resolvedUrl.startsWith("/stores/html/");
              return {
                id: `seraph-${item.id}`,
                title: item.label || item.title || item.id,
                url: resolvedUrl,
                cover: item.imageUrl ? toDirectGameUrl(item.imageUrl) : "",
                categories: cats,
                category: cats[0],
                description: `${item.label || item.id} — hosted on Seraph R2`,
                accent: accentForSlug(item.id),
                badge: isLocalHtml ? "HTML5" : "Proxied",
                launchMode: isLocalHtml ? "html" : "direct",
                libraryId: "seraph",
                libraryName: "Seraph",
                tags: cats,
              };
            })
          );
        }
      } catch {}
    }

    if (storesRes.status === "fulfilled" && storesRes.value.ok) {
      try {
        const data = await storesRes.value.json();
        setStoreGames(
          (Array.isArray(data.games) ? data.games : []).map((g) => ({
            ...g,
            url: toDirectGameUrl(g.url),
            cover: g.cover ? toDirectGameUrl(g.cover) : "",
            categories:
              Array.isArray(g.categories) && g.categories.length > 0
                ? g.categories
                : [g.category || "Arcade"],
          }))
        );
        if (data.featured && Array.isArray(data.featured.items)) {
          setFeaturedShowcase({
            title: data.featured.title || "Cinder's Choices",
            subtitle: data.featured.subtitle || "",
            items: data.featured.items.map((item) => ({
              ...item,
              url: toDirectGameUrl(item.url),
              cover: item.cover ? toDirectGameUrl(item.cover) : "",
            })),
          });
        }
      } catch {}
    } else if (seraphRes.status !== "fulfilled" || !seraphRes.value.ok) {
      setStoreGames(
        CURATED_GAMES.map((g) => ({
          ...g,
          categories: [g.category || "Arcade"],
          libraryId: "web-classics",
          libraryName: "Web Classics",
        }))
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCatalogs();
    window.addEventListener("cinder-stores-updated", fetchCatalogs);
    return () => window.removeEventListener("cinder-stores-updated", fetchCatalogs);
  }, [fetchCatalogs]);

  const allGames = useMemo(
    () => [
      ...customGames.map((g) => ({
        ...g,
        categories: Array.isArray(g.categories) ? g.categories : [g.category || "Arcade"],
        libraryId: "local-custom",
        libraryName: "My Custom",
      })),
      ...seraphGames,
      ...storeGames,
    ],
    [customGames, seraphGames, storeGames]
  );

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const pinnedIds = useMemo(
    () => new Set((featuredShowcase.items || []).map((i) => i.id)),
    [featuredShowcase.items]
  );

  const toggleFavorite = useCallback((id) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const recordRecent = useCallback((id) => {
    setRecents((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 12);
      localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const launchGame = useCallback(
    (game, mode = "current") => {
      recordRecent(game.id);
      if (mode === "newtab" && onOpenNewTab) {
        onOpenNewTab(game.url, game.title);
      } else if (mode === "fullscreen" && onPlayFullscreen) {
        onPlayFullscreen(game.url, game.title);
      } else {
        onNavigate(game.url, game.title);
      }
    },
    [onNavigate, onOpenNewTab, onPlayFullscreen, recordRecent]
  );

  const handleAddGame = (e) => {
    e.preventDefault();
    const raw = formUrl.trim();
    if (!raw) return;
    const isLocalPath = raw.startsWith("/stores/html/");
    const candidate = isLocalPath || /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let finalUrl = candidate;
    let fallbackName = "Custom Game";

    if (!isLocalPath) {
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error("Invalid protocol");
        }
        finalUrl = parsed.href;
        fallbackName = parsed.hostname.replace(/^www\./, "");
      } catch {
        setFormErr("Please enter a valid http(s):// or /stores/html/... URL.");
        return;
      }
    }

    const title = formTitle.trim() || fallbackName;
    const resolvedUrl = toDirectGameUrl(finalUrl);
    const isDirect = isLocalPath || resolvedUrl.startsWith("/g/");
    const nextGame = {
      id: `custom-${makeId()}`,
      title,
      url: resolvedUrl,
      category: formCategory,
      categories: [formCategory],
      description: formDesc.trim() || `Personal shortcut to ${fallbackName}`,
      accent: "#fb923c",
      badge: isLocalPath ? "HTML5" : isDirect ? "Proxied" : "Custom",
      custom: true,
      launchMode: isLocalPath ? "html" : isDirect ? "direct" : "proxy",
      tags: ["Custom"],
    };

    const next = [nextGame, ...customGames];
    setCustomGames(next);
    localStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(next));
    setFormTitle("");
    setFormUrl("");
    setFormDesc("");
    setFormErr("");
    setAdding(false);
  };

  const removeCustomGame = useCallback((id) => {
    setCustomGames((prev) => {
      const next = prev.filter((g) => g.id !== id);
      localStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Dynamically populate categories from games.json + store games (keeping "All" default)
  const dynamicCategories = useMemo(() => {
    const set = new Set();
    for (const g of allGames) {
      if (Array.isArray(g.categories)) {
        for (const c of g.categories) {
          if (c && c.trim()) set.add(c.trim());
        }
      } else if (g.category) {
        set.add(g.category);
      }
    }
    return ["All", "Favorites", "Recent", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [allGames]);

  useEffect(() => {
    if (!dynamicCategories.includes(category)) {
      setCategory("All");
    }
  }, [dynamicCategories, category]);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = allGames;

    if (category === "Favorites") {
      list = list.filter((g) => favSet.has(g.id));
    } else if (category === "Recent") {
      const byId = new Map(list.map((g) => [g.id, g]));
      list = recents.map((id) => byId.get(id)).filter(Boolean);
    } else if (category !== "All") {
      const target = category.toLowerCase();
      list = list.filter((g) => {
        if (Array.isArray(g.categories) && g.categories.length > 0) {
          return g.categories.some((c) => c.toLowerCase() === target);
        }
        return (g.category || "").toLowerCase() === target;
      });
    }

    if (q) {
      list = list.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          (g.description || "").toLowerCase().includes(q) ||
          (g.libraryName || "").toLowerCase().includes(q) ||
          (Array.isArray(g.categories) && g.categories.some((c) => c.toLowerCase().includes(q)))
      );
    }
    return list;
  }, [allGames, category, favSet, recents, query]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [category, query]);

  // Smooth infinite scroll for large catalogs (492+ Seraph games)
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || visibleCount >= filteredGames.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredGames.length));
        }
      },
      { rootMargin: "300px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visibleCount, filteredGames.length]);

  const visibleGames = useMemo(
    () => filteredGames.slice(0, visibleCount),
    [filteredGames, visibleCount]
  );

  const featuredGame = useMemo(() => {
    return allGames.find((g) => g.featured) || allGames.find((g) => g.cover) || allGames[0] || null;
  }, [allGames]);

  const recentGamesList = useMemo(() => {
    const byId = new Map(allGames.map((g) => [g.id, g]));
    return recents.map((id) => byId.get(id)).filter(Boolean).slice(0, 6);
  }, [allGames, recents]);

  return (
    <div className="absolute inset-0 overflow-y-auto hub-scroll p-6 sm:p-10">
      <div className="max-w-6xl mx-auto space-y-6 pb-14">
        {/* Header & Search / Category Dropdown */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <h1 className="font-cursive text-5xl text-white leading-none">Games</h1>
            <p className="text-xs text-white/50 mt-2">
              {allGames.length} playable games — instant direct HTML5, Flash, Retro &amp; web launches.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Search size={13} className="absolute left-3 text-white/40 pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 500+ games..."
                className="w-48 sm:w-56 pl-8 pr-3 py-2 rounded-xl glass-card text-xs text-white placeholder:text-white/35 outline-none"
              />
            </div>
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none cursor-pointer"
            >
              {dynamicCategories.map((cat) => (
                <option key={cat} value={cat} className="bg-zinc-950">
                  {cat === "All" ? "All Categories" : cat}
                </option>
              ))}
            </select>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate("cinder://admin")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl glass-card text-xs text-white/85 hover:text-white shrink-0"
              title="Open Admin Dashboard"
            >
              <Shield size={13} style={{ color: "var(--theme-accent)" }} /> Admin
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                setFormErr("");
                setAdding(true);
              }}
              style={{ backgroundColor: "var(--theme-accent)" }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90 shrink-0"
            >
              <Plus size={13} /> Quick Add
            </motion.button>
          </div>
        </motion.div>

        {/* Cinder's Choices (Admin-Pinned Showcase) or Fallback Spotlight */}
        {category === "All" && !query.trim() && featuredShowcase.items.length > 0 ? (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.04, ease: EASE }}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Star size={16} style={{ color: "var(--theme-accent)" }} className="fill-current" />
                  <h2 className="text-lg sm:text-xl font-display font-bold text-white">
                    {featuredShowcase.title}
                  </h2>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-white/65">
                    {featuredShowcase.items.length}
                  </span>
                </div>
                {featuredShowcase.subtitle && (
                  <p className="text-xs text-white/50 mt-0.5">{featuredShowcase.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigate("cinder://admin")}
                className="text-[11px] text-white/50 hover:text-white transition-colors"
              >
                Edit picks →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredShowcase.items.map((item, idx) => (
                <ChoiceCard
                  key={item.id}
                  game={item}
                  rank={idx + 1}
                  isFav={favSet.has(item.id)}
                  onLaunch={launchGame}
                  onToggleFav={toggleFavorite}
                />
              ))}
            </div>
          </motion.section>
        ) : category === "All" && !query.trim() && featuredGame ? (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.04, ease: EASE }}
            className="glass-card rounded-2xl p-6 relative overflow-hidden"
            style={{
              background: `radial-gradient(ellipse 65% 90% at 88% 20%, color-mix(in srgb, ${featuredGame.accent || "#fb923c"} 22%, transparent), var(--theme-surface))`,
            }}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 text-white/80">
                  <Sparkles size={11} style={{ color: featuredGame.accent }} />
                  Featured • {featuredGame.libraryName || featuredGame.category}
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-white">
                  {featuredGame.title}
                </h2>
                <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
                  {featuredGame.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => launchGame(featuredGame, "current")}
                  style={{ backgroundColor: "var(--theme-accent)" }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-black text-xs font-semibold shadow-lg hover:opacity-90"
                >
                  <Play size={14} fill="currentColor" /> Play Now
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => launchGame(featuredGame, "fullscreen")}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/10 text-xs text-white/90"
                  title="Play Fullscreen"
                >
                  <Maximize2 size={13} /> Fullscreen
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => launchGame(featuredGame, "newtab")}
                  className="p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-white/75"
                  title="Open in new tab"
                >
                  <ExternalLink size={13} />
                </motion.button>
              </div>
            </div>
          </motion.section>
        ) : null}

        {/* Recently Played Strip */}
        {category === "All" && !query.trim() && recentGamesList.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-white/45">
              <Clock size={12} style={{ color: "var(--theme-accent)" }} />
              <span>Recently Played</span>
            </div>
            <div className="flex gap-2.5 overflow-x-auto scrollbar-none pb-1">
              {recentGamesList.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => launchGame(g, "current")}
                  className="glass-card shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors"
                >
                  <span className="text-xs font-medium text-white/90">{g.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Dynamic Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {dynamicCategories.map((cat) => {
            const active = category === cat;
            const count =
              cat === "Favorites"
                ? favorites.length
                : cat === "Recent"
                  ? recents.length
                  : null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  active ? "text-black font-semibold" : "glass-card text-white/70 hover:text-white"
                }`}
                style={active ? { backgroundColor: "var(--theme-accent)" } : undefined}
              >
                {cat}
                {count !== null && count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        {/* Results Count */}
        {!loading && filteredGames.length > 0 && (
          <div className="text-[11px] font-mono text-white/40">
            Showing {visibleGames.length} of {filteredGames.length} game{filteredGames.length === 1 ? "" : "s"}
          </div>
        )}

        {/* Games Grid */}
        {loading ? (
          <div className="glass-card rounded-2xl p-10 text-center text-xs text-white/50">
            Loading game stores...
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center space-y-3">
            <Gamepad2 size={26} className="mx-auto text-white/35" />
            <p className="text-sm text-white/75 font-medium">No games matched your filter.</p>
            <p className="text-xs text-white/45 max-w-md mx-auto">
              Try another category, clear your search, or add a game in the Admin Dashboard.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("cinder://admin")}
                style={{ backgroundColor: "var(--theme-accent)" }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90"
              >
                <Shield size={13} /> Open Admin Dashboard
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {visibleGames.map((game) => (
                <GameCard
                  key={`${game.libraryId}-${game.id}`}
                  game={game}
                  isFav={favSet.has(game.id)}
                  isPinned={pinnedIds.has(game.id)}
                  onLaunch={launchGame}
                  onToggleFav={toggleFavorite}
                  onRemoveCustom={removeCustomGame}
                />
              ))}
            </div>

            {visibleCount < filteredGames.length && (
              <div ref={loadMoreRef} className="flex justify-center pt-4">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredGames.length))}
                  className="px-5 py-2.5 rounded-xl glass-card text-xs font-medium text-white/80 hover:text-white"
                >
                  Load more ({filteredGames.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Quick Add Personal Game Modal */}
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
              onSubmit={handleAddGame}
              className="w-full max-w-md rounded-2xl glass-heavy p-5 space-y-4"
            >
              <h2 className="text-base font-semibold text-white">Quick Add Personal Game</h2>
              <p className="text-[11px] text-white/45 -mt-2">
                Saves to your browser only. Use <span className="font-mono text-white/75">cinder://admin</span> to publish HTML files or store libraries for everyone.
              </p>
              <div className="space-y-2.5">
                <input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Game title"
                  className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-white/30"
                />
                <input
                  value={formUrl}
                  onChange={(e) => {
                    setFormUrl(e.target.value);
                    setFormErr("");
                  }}
                  placeholder="https://games.drakebrodsky.dev/... or https://example-game.io"
                  required
                  className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-mono text-white outline-none focus:border-white/30"
                />
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/70 border border-white/15 text-sm text-white outline-none"
                >
                  {GAME_CATEGORIES.filter((c) => !["All", "Favorites", "Recent"].includes(c)).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-white/30"
                />
                {formErr && <p className="text-[11px] text-red-400">{formErr}</p>}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-white/70 hover:bg-white/5"
                >
                  Cancel
                </button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  style={{ backgroundColor: "var(--theme-accent)" }}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-black hover:opacity-90"
                >
                  Save Shortcut
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
