import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Upload, Plus, Trash2, Layers, FileCode2, Gamepad2,
  Download, Lock, LogOut, Play, CheckCircle2, AlertTriangle, RefreshCw, Search, Globe,
  Star, ArrowUp, ArrowDown, Sparkles, Zap, Pencil, Image as ImageIcon, X, Link2,
} from "lucide-react";
import { GAME_CATEGORIES } from "../data/games";
import { toDirectGameUrl } from "../proxy";

const EASE = [0.22, 1, 0.36, 1];
const TOKEN_KEY = "cinder-admin-token";

const CATEGORY_OPTIONS = GAME_CATEGORIES.filter((c) => !["All", "Favorites", "Recent"].includes(c));

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

export default function AdminPage({ onNavigate, presence }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || "");
  const [authStatus, setAuthStatus] = useState({
    loading: true,
    authenticated: false,
    passwordConfigured: false,
    localDevMode: false,
  });
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState("choices");
  const [libraries, setLibraries] = useState([]);
  const [games, setGames] = useState([]);
  const [seraphGames, setSeraphGames] = useState([]);
  const [featured, setFeatured] = useState({
    title: "Cinder's Choices",
    subtitle: "Hand-picked games featured on Cinder",
    items: [],
  });
  const [choicesTitle, setChoicesTitle] = useState("Cinder's Choices");
  const [choicesSubtitle, setChoicesSubtitle] = useState("Hand-picked games featured on Cinder");
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerLib, setPickerLib] = useState("all");
  const [htmlFiles, setHtmlFiles] = useState([]);
  const [toast, setToast] = useState({ text: "", error: false });
  const [busy, setBusy] = useState(false);

  // Upload / Add game state
  const [targetLib, setTargetLib] = useState("web-classics");
  const [addMode, setAddMode] = useState("url"); // "url" | "html-paste"
  const [gameTitle, setGameTitle] = useState("");
  const [gameUrl, setGameUrl] = useState("");
  const [gameHtml, setGameHtml] = useState("");
  const [gameCover, setGameCover] = useState("");
  const [gameCategory, setGameCategory] = useState("Arcade");
  const [gameDesc, setGameDesc] = useState("");
  const [gameFeatured, setGameFeatured] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const addIconInputRef = useRef(null);

  // Edit game modal state
  const [editingGame, setEditingGame] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCover, setEditCover] = useState("");
  const [editCategory, setEditCategory] = useState("Arcade");
  const [editDesc, setEditDesc] = useState("");
  const [editMode, setEditMode] = useState("url"); // "url" | "html"
  const [editUrl, setEditUrl] = useState("");
  const [editHtml, setEditHtml] = useState("");
  const [editHtmlLoading, setEditHtmlLoading] = useState(false);
  const editIconInputRef = useRef(null);
  const editHtmlFileInputRef = useRef(null);

  // Library form state
  const [libName, setLibName] = useState("");
  const [libId, setLibId] = useState("");
  const [libDesc, setLibDesc] = useState("");
  const [libAccent, setLibAccent] = useState("#fb923c");
  const [libType, setLibType] = useState("html");
  const [libHtmlBase, setLibHtmlBase] = useState("");
  const [libCoverBase, setLibCoverBase] = useState("");

  // Import state
  const [importLib, setImportLib] = useState("gnmath");
  const [importMode, setImportMode] = useState("merge");
  const [importSourceUrl, setImportSourceUrl] = useState("");
  const [importHtmlBase, setImportHtmlBase] = useState("");
  const [importCoverBase, setImportCoverBase] = useState("");
  const [importJsonText, setImportJsonText] = useState("");

  // Catalog table filter
  const [catalogLibFilter, setCatalogLibFilter] = useState("all");
  const [catalogSearch, setCatalogSearch] = useState("");

  const notify = useCallback((text, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast({ text: "", error: false }), 4000);
  }, []);

  const authHeaders = useCallback(
    (extra = {}) => ({
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    }),
    [token]
  );

  const loadData = useCallback(async () => {
    try {
      const [statusRes, storesRes, seraphRes] = await Promise.all([
        fetch("/api/admin/status", { headers: authHeaders() }),
        fetch("/api/stores"),
        fetch("/data/games.json").catch(() => null),
      ]);
      const status = statusRes.ok ? await statusRes.json() : { authenticated: false };
      setAuthStatus({ loading: false, ...status });

      if (storesRes.ok) {
        const catalog = await storesRes.json();
        const libs = Array.isArray(catalog.libraries) ? catalog.libraries : [];
        setLibraries(libs);
        setGames(Array.isArray(catalog.games) ? catalog.games : []);
        if (catalog.featured) {
          setFeatured(catalog.featured);
          setChoicesTitle(catalog.featured.title || "Cinder's Choices");
          setChoicesSubtitle(catalog.featured.subtitle || "");
        }
        if (libs.length > 0 && !libs.some((l) => l.id === targetLib)) {
          setTargetLib(libs[0].id);
        }
        if (libs.length > 0 && !libs.some((l) => l.id === importLib)) {
          setImportLib(libs[0].id);
        }
      }

      if (seraphRes && seraphRes.ok) {
        try {
          const raw = await seraphRes.json();
          if (Array.isArray(raw)) {
            setSeraphGames(
              raw.map((item) => {
                const cats =
                  Array.isArray(item.categories) && item.categories.length > 0
                    ? item.categories
                    : ["Arcade"];
                return {
                  id: `seraph-${item.id}`,
                  title: item.label || item.title || item.id,
                  url: toDirectGameUrl(item.url),
                  cover: item.imageUrl ? toDirectGameUrl(item.imageUrl) : "",
                  category: cats[0],
                  categories: cats,
                  description: `${item.label || item.id} — hosted on Seraph R2`,
                  accent: "#fb923c",
                  badge: "Proxied",
                  launchMode: "direct",
                  libraryId: "seraph",
                  libraryName: "Seraph R2",
                  readOnly: true,
                };
              })
            );
          }
        } catch {}
      }

      if (status.authenticated) {
        const htmlRes = await fetch("/api/admin/html", { headers: authHeaders() });
        if (htmlRes.ok) {
          const hData = await htmlRes.json();
          setHtmlFiles(Array.isArray(hData.files) ? hData.files : []);
        }
      }
    } catch {
      setAuthStatus((prev) => ({ ...prev, loading: false }));
    }
  }, [authHeaders, importLib, targetLib]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const broadcastUpdate = () => {
    window.dispatchEvent(new CustomEvent("cinder-stores-updated"));
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Login failed");
        return;
      }
      if (data.token) {
        sessionStorage.setItem(TOKEN_KEY, data.token);
        setToken(data.token);
      }
      setPassword("");
      await loadData();
    } catch {
      setLoginError("Could not reach server.");
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken("");
    setAuthStatus((prev) => ({ ...prev, authenticated: false }));
  };

  const handleBatchHtmlFiles = async (fileList) => {
    const picked = Array.from(fileList || []).filter((f) => /\.html?$/i.test(f.name));
    if (picked.length === 0) {
      notify("Select one or more .html files.", true);
      return;
    }
    setBusy(true);
    try {
      const files = await Promise.all(
        picked.slice(0, 50).map(async (f) => ({
          filename: f.name,
          title: f.name.replace(/\.html?$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          html: await f.text(),
          category: gameCategory,
        }))
      );
      const res = await fetch("/api/admin/html/upload", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ libraryId: targetLib, files }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      notify(`Uploaded ${data.count} HTML game${data.count === 1 ? "" : "s"} into ${targetLib}.`);
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Upload failed", true);
    } finally {
      setBusy(false);
    }
  };

  const handleAddSingleGame = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        libraryId: targetLib,
        title: gameTitle,
        category: gameCategory,
        cover: gameCover,
        description: gameDesc,
        featured: gameFeatured,
        ...(addMode === "html-paste"
          ? { htmlContent: gameHtml, launchMode: "html" }
          : { url: gameUrl, launchMode: gameUrl.startsWith("/stores/html/") ? "html" : "proxy" }),
      };
      const res = await fetch("/api/admin/games", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add game");
      notify(`Added "${data.game.title}" to ${targetLib}.`);
      setGameTitle("");
      setGameUrl("");
      setGameHtml("");
      setGameCover("");
      setGameDesc("");
      setGameFeatured(false);
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Failed to add game", true);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLibrary = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/libraries", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          id: libId || undefined,
          name: libName,
          description: libDesc,
          accent: libAccent,
          type: libType,
          htmlBaseUrl: libHtmlBase,
          coverBaseUrl: libCoverBase,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save library");
      notify(`Saved library "${data.library.name}" (${data.library.id}).`);
      setLibName("");
      setLibId("");
      setLibDesc("");
      setLibHtmlBase("");
      setLibCoverBase("");
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Failed to save library", true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLibrary = async (id, name) => {
    if (!window.confirm(`Delete library "${name}" and its catalog JSON?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/libraries/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete library");
      notify(`Deleted library "${name}".`);
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Delete failed", true);
    } finally {
      setBusy(false);
    }
  };

  const handleImportManifest = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        mode: importMode,
        htmlBaseUrl: importHtmlBase || undefined,
        coverBaseUrl: importCoverBase || undefined,
      };
      if (importJsonText.trim()) {
        body.items = JSON.parse(importJsonText);
      } else if (importSourceUrl.trim()) {
        body.sourceUrl = importSourceUrl.trim();
      } else {
        throw new Error("Provide a remote JSON manifest URL or paste a JSON array.");
      }

      const res = await fetch(`/api/admin/libraries/${encodeURIComponent(importLib)}/import`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      notify(`Imported ${data.importedCount} games into "${importLib}" (total: ${data.totalCount}).`);
      setImportJsonText("");
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Import failed", true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGame = async (libraryId, gameId, title, isLocalHtml) => {
    const deleteHtml = isLocalHtml
      ? window.confirm(`Delete "${title}" AND remove its hosted .html file from disk? (Cancel = keep file)`)
      : false;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/libraries/${encodeURIComponent(libraryId)}/games/${encodeURIComponent(gameId)}?deleteHtml=${deleteHtml}`,
        { method: "DELETE", headers: authHeaders() }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete game");
      notify(`Removed "${title}".`);
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Delete failed", true);
    } finally {
      setBusy(false);
    }
  };

  const uploadIconFile = useCallback(
    async (file, onDone) => {
      if (!file) return;
      setBusy(true);
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Failed to read icon file"));
          reader.readAsDataURL(file);
        });
        const res = await fetch("/api/admin/icons/upload", {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ filename: file.name, dataUrl }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Icon upload failed");
        onDone(data.url);
        notify(`Uploaded icon (${data.filename}).`);
      } catch (err) {
        notify(err?.message || "Icon upload failed", true);
      } finally {
        setBusy(false);
      }
    },
    [authHeaders, notify]
  );

  const openEditGame = useCallback(
    async (game) => {
      if (!game) return;
      const isLocalHtml = Boolean(game.url?.startsWith("/stores/html/"));
      setEditingGame(game);
      setEditTitle(game.title || "");
      setEditCover(game.cover || "");
      setEditCategory(game.category || game.categories?.[0] || "Arcade");
      setEditDesc(game.description || "");
      setEditUrl(game.url || "");
      setEditMode(isLocalHtml ? "html" : "url");
      setEditHtml("");

      if (isLocalHtml) {
        const filename = game.url.replace(/^\/stores\/html\//, "");
        setEditHtmlLoading(true);
        try {
          const res = await fetch(`/api/admin/html/${encodeURIComponent(filename)}/content`, {
            headers: authHeaders(),
          });
          const data = await res.json();
          if (res.ok && typeof data.html === "string") {
            setEditHtml(data.html);
          }
        } catch {}
        setEditHtmlLoading(false);
      }
    },
    [authHeaders]
  );

  const loadLiveHtmlIntoEditor = useCallback(async () => {
    if (!editUrl) return;
    setEditHtmlLoading(true);
    try {
      const fetchTarget = editUrl.startsWith("/g/") || editUrl.startsWith("/stores/html/") ? editUrl : "";
      if (!fetchTarget) {
        notify("Only /g/... or /stores/html/... files can be fetched directly into the editor.", true);
        return;
      }
      const res = await fetch(fetchTarget);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      setEditHtml(text);
      setEditMode("html");
      notify("Loaded HTML source into editor. Saving will create a local editable HTML copy.");
    } catch (err) {
      notify(err?.message || "Failed to load HTML source", true);
    } finally {
      setEditHtmlLoading(false);
    }
  }, [editUrl, notify]);

  const handleSaveEditGame = async (e) => {
    e.preventDefault();
    if (!editingGame) return;
    setBusy(true);
    try {
      const payload = {
        title: editTitle,
        cover: editCover,
        category: editCategory,
        description: editDesc,
      };
      if (editMode === "html" && editHtml.trim()) {
        payload.htmlContent = editHtml;
      } else {
        payload.url = editUrl;
      }

      const res = await fetch(
        `/api/admin/libraries/${encodeURIComponent(editingGame.libraryId)}/games/${encodeURIComponent(editingGame.id)}`,
        {
          method: "PUT",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save changes");
      notify(`Updated "${data.game.title}".`);
      setEditingGame(null);
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Failed to update game", true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteHtmlFile = async (filename) => {
    if (!window.confirm(`Permanently delete /stores/html/${filename}?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/html/${encodeURIComponent(filename)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete file");
      notify(`Deleted ${filename}.`);
      broadcastUpdate();
      await loadData();
    } catch (err) {
      notify(err?.message || "Delete failed", true);
    } finally {
      setBusy(false);
    }
  };

  const allCatalogGames = useMemo(() => [...seraphGames, ...games], [seraphGames, games]);
  const pinnedIds = useMemo(() => new Set((featured.items || []).map((i) => i.id)), [featured.items]);

  const persistFeatured = useCallback(
    async (nextFeatured, successMsg = "") => {
      setBusy(true);
      try {
        const res = await fetch("/api/admin/featured", {
          method: "PUT",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(nextFeatured),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save Cinder's Choices");
        setFeatured(data.featured);
        setChoicesTitle(data.featured.title);
        setChoicesSubtitle(data.featured.subtitle);
        broadcastUpdate();
        if (successMsg) notify(successMsg);
      } catch (err) {
        notify(err?.message || "Failed to save Cinder's Choices", true);
      } finally {
        setBusy(false);
      }
    },
    [authHeaders, notify]
  );

  const togglePinChoice = useCallback(
    (game) => {
      const exists = (featured.items || []).some((i) => i.id === game.id);
      const nextItems = exists
        ? featured.items.filter((i) => i.id !== game.id)
        : [
            ...(featured.items || []),
            {
              id: game.id,
              title: game.title,
              url: game.url,
              cover: game.cover || "",
              category: game.category || game.categories?.[0] || "Arcade",
              categories: game.categories || [game.category || "Arcade"],
              libraryId: game.libraryId || "seraph",
              libraryName: game.libraryName || "Featured",
              badge: game.badge || "Choice",
              accent: game.accent || "#fb923c",
              description: game.description || "",
              launchMode: game.launchMode || "direct",
            },
          ];
      persistFeatured(
        { title: choicesTitle, subtitle: choicesSubtitle, items: nextItems },
        exists ? `Unpinned "${game.title}" from ${choicesTitle}.` : `Pinned "${game.title}" to ${choicesTitle}.`
      );
    },
    [featured.items, choicesTitle, choicesSubtitle, persistFeatured]
  );

  const moveChoice = useCallback(
    (index, delta) => {
      const items = [...(featured.items || [])];
      const nextIdx = index + delta;
      if (nextIdx < 0 || nextIdx >= items.length) return;
      [items[index], items[nextIdx]] = [items[nextIdx], items[index]];
      persistFeatured({ title: choicesTitle, subtitle: choicesSubtitle, items });
    },
    [featured.items, choicesTitle, choicesSubtitle, persistFeatured]
  );

  const pickerMatches = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return allCatalogGames
      .filter((g) => {
        if (pickerLib !== "all" && g.libraryId !== pickerLib) return false;
        if (!q) return true;
        return (
          g.title.toLowerCase().includes(q) ||
          (g.libraryName || "").toLowerCase().includes(q) ||
          (g.category || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 40);
  }, [allCatalogGames, pickerLib, pickerSearch]);

  const filteredCatalog = useMemo(() => {
    return allCatalogGames
      .filter((g) => {
        if (catalogLibFilter !== "all" && g.libraryId !== catalogLibFilter) return false;
        if (catalogSearch.trim()) {
          const q = catalogSearch.trim().toLowerCase();
          return (
            g.title.toLowerCase().includes(q) ||
            (g.url || "").toLowerCase().includes(q) ||
            (g.libraryName || "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 120);
  }, [allCatalogGames, catalogLibFilter, catalogSearch]);

  if (authStatus.loading) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-xs text-white/50">
        Loading Admin Dashboard...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <div className="absolute inset-0 flex items-center justify-center p-6">
        <motion.form
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          onSubmit={handleLogin}
          className="w-full max-w-sm glass-card rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "color-mix(in srgb, var(--theme-accent) 20%, transparent)" }}
            >
              <Lock size={18} style={{ color: "var(--theme-accent)" }} />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">Cinder Admin</h1>
              <p className="text-[11px] text-white/50">Manage HTML games &amp; store libraries</p>
            </div>
          </div>

          {!authStatus.passwordConfigured ? (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3 text-xs text-amber-200 space-y-1">
              <div className="font-semibold">Remote admin locked</div>
              <p className="text-amber-200/80 text-[11px]">
                Set the <code className="font-mono">CINDER_ADMIN_PASSWORD</code> environment variable on your server to enable admin login from non-local addresses.
              </p>
            </div>
          ) : (
            <>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-white/30"
              />
              {loginError && <p className="text-xs text-red-400">{loginError}</p>}
              <button
                type="submit"
                style={{ backgroundColor: "var(--theme-accent)" }}
                className="w-full py-2.5 rounded-xl text-black text-xs font-semibold hover:opacity-90"
              >
                Unlock Admin Dashboard
              </button>
            </>
          )}
        </motion.form>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 overflow-y-auto hub-scroll p-6 sm:p-10">
      <div className="max-w-5xl mx-auto space-y-6 pb-14">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <h1 className="font-cursive text-5xl text-white leading-none">Admin Dashboard</h1>
            <p className="text-xs text-white/50 mt-2">
              Upload standalone HTML5 games, manage libraries (GN-Math, Truffled, custom), and import store manifests.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("cinder://games")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-card text-xs text-white/80 hover:text-white"
            >
              <Gamepad2 size={13} style={{ color: "var(--theme-accent)" }} /> View Store
            </button>
            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-xl glass-card text-white/70 hover:text-white"
              title="Refresh"
            >
              <RefreshCw size={13} />
            </button>
            {authStatus.passwordConfigured && (
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-card text-xs text-white/75 hover:text-white"
              >
                <LogOut size={13} /> Lock
              </button>
            )}
          </div>
        </motion.div>

        {authStatus.localDevMode && (
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/20 text-[11px] text-amber-200/90">
            <AlertTriangle size={14} className="shrink-0 text-amber-300" />
            <span>
              <strong>Local Dev Mode:</strong> Admin writes are open on localhost. Set{" "}
              <code className="font-mono px-1 py-0.5 rounded bg-black/40">CINDER_ADMIN_PASSWORD</code> before deploying publicly.
            </span>
          </div>
        )}

        {toast.text && (
          <div
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs border ${
              toast.error
                ? "bg-red-500/15 border-red-400/30 text-red-200"
                : "bg-emerald-500/15 border-emerald-400/30 text-emerald-200"
            }`}
          >
            {toast.error ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Cinder's Choices", value: `${featured.items?.length || 0} pinned`, icon: Star },
            { label: "Total Games", value: allCatalogGames.length, icon: Gamepad2 },
            { label: "Hosted HTML Files", value: htmlFiles.length, icon: FileCode2 },
            { label: "Live Online", value: presence ? `${presence.online} (peak ${presence.peak})` : "1", icon: Shield },
          ].map((stat) => (
            <div key={stat.label} className="glass-card rounded-2xl p-4 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-white/45">{stat.label}</div>
                <div className="text-lg font-bold text-white mt-0.5">{stat.value}</div>
              </div>
              <stat.icon size={18} style={{ color: "var(--theme-accent)" }} className="opacity-80" />
            </div>
          ))}
        </div>

        {/* Workspace Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "choices", label: `Cinder's Choices (${featured.items?.length || 0})`, icon: Star },
            { id: "upload", label: "Add Game (URL / HTML)", icon: Plus },
            { id: "libraries", label: "Libraries & Store Import", icon: Layers },
            { id: "catalog", label: `Catalog (${allCatalogGames.length})`, icon: Gamepad2 },
            { id: "files", label: `HTML Files (${htmlFiles.length})`, icon: FileCode2 },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all ${
                  active ? "text-black font-semibold" : "glass-card text-white/75 hover:text-white"
                }`}
                style={active ? { backgroundColor: "var(--theme-accent)" } : undefined}
              >
                <t.icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 0: CINDER'S CHOICES (FEATURED / PINNED GAMES) */}
        {tab === "choices" && (
          <div className="space-y-5">
            {/* Showcase Heading Settings */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                persistFeatured(
                  { title: choicesTitle, subtitle: choicesSubtitle, items: featured.items || [] },
                  "Updated showcase heading."
                );
              }}
              className="glass-card rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                <Sparkles size={14} style={{ color: "var(--theme-accent)" }} />
                <span>Featured Showcase Settings</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={choicesTitle}
                  onChange={(e) => setChoicesTitle(e.target.value)}
                  placeholder="Section title (e.g. Cinder's Choices)"
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
                />
                <input
                  value={choicesSubtitle}
                  onChange={(e) => setChoicesSubtitle(e.target.value)}
                  placeholder="Short tagline shown under title"
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  style={{ backgroundColor: "var(--theme-accent)" }}
                  className="px-4 py-1.5 rounded-xl text-black text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  Save Heading
                </button>
              </div>
            </form>

            {/* Pinned Order List */}
            <section className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                  <Star size={14} style={{ color: "var(--theme-accent)" }} />
                  <span>Pinned Games ({featured.items?.length || 0} / 24)</span>
                </div>
                {(featured.items?.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Unpin all featured games?")) {
                        persistFeatured(
                          { title: choicesTitle, subtitle: choicesSubtitle, items: [] },
                          "Cleared all pinned games."
                        );
                      }
                    }}
                    className="text-[11px] text-white/50 hover:text-red-300 transition-colors"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {(featured.items?.length || 0) === 0 ? (
                <p className="text-xs text-white/45 py-4 text-center">
                  No games pinned yet. Search below to pin games from Seraph R2, Cinder HTML, or any store library.
                </p>
              ) : (
                <div className="space-y-2">
                  {featured.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                    >
                      <span
                        className="text-[10px] font-mono font-bold w-6 text-center shrink-0"
                        style={{ color: "var(--theme-accent)" }}
                      >
                        #{idx + 1}
                      </span>
                      {item.cover ? (
                        <img
                          src={item.cover}
                          alt=""
                          className="w-9 h-9 rounded-lg object-cover shrink-0 bg-black/40"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-xs font-bold text-white/80 shrink-0">
                          {item.title.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-white truncate">{item.title}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/65 shrink-0">
                            {item.libraryName}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-white/40 truncate">{item.url}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0 || busy}
                          onClick={() => moveChoice(idx, -1)}
                          title="Move up"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white disabled:opacity-25"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === featured.items.length - 1 || busy}
                          onClick={() => moveChoice(idx, 1)}
                          title="Move down"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white disabled:opacity-25"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditGame(allCatalogGames.find((g) => g.id === item.id) || item)}
                          title="Edit game"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/65 hover:text-white"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.url, item.title)}
                          title="Play"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white"
                        >
                          <Play size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => togglePinChoice(item)}
                          title="Unpin"
                          className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/50 hover:text-red-300"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Quick Picker across all libraries */}
            <section className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                <Plus size={14} style={{ color: "var(--theme-accent)" }} />
                <span>Pin Games From Any Library</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                  <input
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Search 500+ games (e.g. Mario, Slope, 1v1, Celeste)..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
                  />
                </div>
                <select
                  value={pickerLib}
                  onChange={(e) => setPickerLib(e.target.value)}
                  className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="all">All Libraries ({allCatalogGames.length})</option>
                  {seraphGames.length > 0 && (
                    <option value="seraph">Seraph R2 ({seraphGames.length})</option>
                  )}
                  {libraries.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[380px] overflow-y-auto hub-scroll pr-1">
                {pickerMatches.map((g) => {
                  const isPinned = pinnedIds.has(g.id);
                  return (
                    <div
                      key={`${g.libraryId}-${g.id}`}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.035] border border-white/[0.06]"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{g.title}</div>
                        <div className="text-[10px] font-mono text-white/45 truncate">
                          {g.libraryName} • {g.category}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => togglePinChoice(g)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors shrink-0 ${
                          isPinned
                            ? "text-black"
                            : "bg-white/10 hover:bg-white/15 text-white/85"
                        }`}
                        style={isPinned ? { backgroundColor: "var(--theme-accent)" } : undefined}
                      >
                        <Star size={11} className={isPinned ? "fill-black" : ""} />
                        {isPinned ? "Pinned" : "Pin"}
                      </button>
                    </div>
                  );
                })}
                {pickerMatches.length === 0 && (
                  <p className="col-span-full text-center py-6 text-xs text-white/45">
                    No matching games found.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 1: ADD GAME (URL / HTML) & BATCH UPLOAD */}
        {tab === "upload" && (
          <div className="space-y-5">
            {/* Single Game Form (Add by URL or Paste Raw HTML) */}
            <form onSubmit={handleAddSingleGame} className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                  <Plus size={14} style={{ color: "var(--theme-accent)" }} />
                  <span>Add Game</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={targetLib}
                    onChange={(e) => setTargetLib(e.target.value)}
                    className="bg-black/60 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                  >
                    {libraries.map((l) => (
                      <option key={l.id} value={l.id}>
                        Library: {l.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex rounded-xl bg-black/40 p-0.5 border border-white/10">
                    {[
                      { id: "url", label: "Add by URL" },
                      { id: "html-paste", label: "Paste Raw HTML" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAddMode(m.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                          addMode === m.id ? "bg-white/15 text-white" : "text-white/50 hover:text-white/80"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={gameTitle}
                  onChange={(e) => setGameTitle(e.target.value)}
                  placeholder="Game name"
                  required
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
                />
                <select
                  value={gameCategory}
                  onChange={(e) => setGameCategory(e.target.value)}
                  className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Icon URL or Upload */}
              <div className="flex items-center gap-2">
                {gameCover && (
                  <img
                    src={gameCover}
                    alt=""
                    className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0 bg-black/40"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <input
                  value={gameCover}
                  onChange={(e) => setGameCover(e.target.value)}
                  placeholder="Icon / cover image URL (optional) or upload →"
                  className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
                />
                <input
                  ref={addIconInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadIconFile(f, setGameCover);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => addIconInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/10 text-xs text-white/85 shrink-0"
                >
                  <ImageIcon size={13} /> Upload Icon
                </button>
              </div>

              <input
                value={gameDesc}
                onChange={(e) => setGameDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
              />

              {addMode === "html-paste" ? (
                <textarea
                  value={gameHtml}
                  onChange={(e) => setGameHtml(e.target.value)}
                  placeholder="<!doctype html><html>... Paste full single-file HTML5 game source here ...</html>"
                  rows={6}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-black/55 border border-white/10 text-xs font-mono text-white outline-none"
                />
              ) : (
                <div className="space-y-1.5">
                  <div className="relative">
                    <Link2 size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                    <input
                      value={gameUrl}
                      onChange={(e) => setGameUrl(e.target.value)}
                      placeholder="https://example-game.io, /g/games/..., or /stores/html/my-game.html"
                      required
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-white/40 px-1">
                    External <code className="font-mono">https://</code> URLs launch cleanly through Cinder's proxy; <code className="font-mono">/g/...</code> and <code className="font-mono">/stores/html/...</code> launch directly.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gameFeatured}
                    onChange={(e) => setGameFeatured(e.target.checked)}
                  />
                  Mark as Featured
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  style={{ backgroundColor: "var(--theme-accent)" }}
                  className="px-5 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {addMode === "html-paste" ? "Publish HTML Game" : "Add Game by URL"}
                </button>
              </div>
            </form>

            {/* Batch Drag & Drop HTML Uploader */}
            <section className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                  <Upload size={14} style={{ color: "var(--theme-accent)" }} />
                  <span>Batch Upload .html Game Files</span>
                </div>
                <span className="text-[11px] text-white/45">
                  Uploads into <span className="font-mono text-white/75">{targetLib}</span>
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,text/html"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleBatchHtmlFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleBatchHtmlFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-7 text-center cursor-pointer transition-colors space-y-2 ${
                  dragOver ? "border-white/50 bg-white/10" : "border-white/15 hover:border-white/30 bg-black/25"
                }`}
              >
                <FileCode2 size={26} style={{ color: "var(--theme-accent)" }} className="mx-auto" />
                <div className="text-sm font-semibold text-white">
                  {busy ? "Uploading HTML files..." : "Drop standalone .html game files here (or click to browse)"}
                </div>
                <div className="text-xs text-white/45">
                  Saves to <code className="font-mono text-white/70">stores/html/&lt;slug&gt;.html</code> and registers each game automatically (up to 50 files).
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: LIBRARIES & STORE IMPORT */}
        {tab === "libraries" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Create Library */}
            <form onSubmit={handleCreateLibrary} className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                <Layers size={14} style={{ color: "var(--theme-accent)" }} />
                <span>Create / Update Library</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={libName}
                  onChange={(e) => setLibName(e.target.value)}
                  placeholder="Display name (e.g. GN-Math)"
                  required
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
                />
                <input
                  value={libId}
                  onChange={(e) => setLibId(e.target.value)}
                  placeholder="ID slug (optional, e.g. gnmath)"
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
                />
              </div>
              <input
                value={libDesc}
                onChange={(e) => setLibDesc(e.target.value)}
                placeholder="Library description"
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={libType}
                  onChange={(e) => setLibType(e.target.value)}
                  className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="html">HTML Library</option>
                  <option value="web">Web / Proxy Library</option>
                </select>
                <label className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white/75">
                  <span>Accent</span>
                  <input
                    type="color"
                    value={libAccent}
                    onChange={(e) => setLibAccent(e.target.value)}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>
              <input
                value={libHtmlBase}
                onChange={(e) => setLibHtmlBase(e.target.value)}
                placeholder="Default HTML base URL (optional, replaces {HTML_URL})"
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
              />
              <input
                value={libCoverBase}
                onChange={(e) => setLibCoverBase(e.target.value)}
                placeholder="Default Cover base URL (optional, replaces {COVER_URL})"
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                style={{ backgroundColor: "var(--theme-accent)" }}
                className="px-4 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90"
              >
                Save Library
              </button>

              {/* Existing Libraries List */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                {libraries.map((lib) => (
                  <div key={lib.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.07]">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: lib.accent }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {lib.name}{" "}
                        <span className="text-[10px] font-mono text-white/45">({lib.id})</span>
                      </div>
                      <div className="text-[10px] text-white/45 truncate">
                        {lib.count} games • {lib.type.toUpperCase()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteLibrary(lib.id, lib.name)}
                      className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/45 hover:text-red-300"
                      title="Delete library"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </form>

            {/* Import JSON / Remote Store Manifest (GN-Math / Truffled compatible) */}
            <form onSubmit={handleImportManifest} className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                <Download size={14} style={{ color: "var(--theme-accent)" }} />
                <span>Import Store JSON / zones.json</span>
              </div>
              <p className="text-[11px] text-white/45 leading-relaxed">
                Supports standard JSON arrays (<code className="font-mono text-white/70">title/name, url/file, cover</code>) and GN-Math / Truffled manifests with{" "}
                <code className="font-mono text-white/70">{"{HTML_URL}"}</code> and <code className="font-mono text-white/70">{"{COVER_URL}"}</code> placeholders.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={importLib}
                  onChange={(e) => setImportLib(e.target.value)}
                  className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  {libraries.map((l) => (
                    <option key={l.id} value={l.id}>
                      Into: {l.name}
                    </option>
                  ))}
                </select>
                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value)}
                  className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="merge">Merge (keep existing)</option>
                  <option value="replace">Replace library</option>
                </select>
              </div>

              <input
                value={importSourceUrl}
                onChange={(e) => setImportSourceUrl(e.target.value)}
                placeholder="Remote manifest URL (e.g. https://.../zones.json)"
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={importHtmlBase}
                  onChange={(e) => setImportHtmlBase(e.target.value)}
                  placeholder="HTML Base URL (for {HTML_URL})"
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
                />
                <input
                  value={importCoverBase}
                  onChange={(e) => setImportCoverBase(e.target.value)}
                  placeholder="Cover Base URL (for {COVER_URL})"
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none"
                />
              </div>

              <textarea
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='Or paste JSON directly: [{"name":"Game","url":"{HTML_URL}/game.html","cover":"{COVER_URL}/game.png"}]'
                rows={6}
                className="w-full px-3 py-2 rounded-xl bg-black/55 border border-white/10 text-xs font-mono text-white outline-none"
              />

              <button
                type="submit"
                disabled={busy}
                style={{ backgroundColor: "var(--theme-accent)" }}
                className="px-4 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Importing..." : "Import Into Library"}
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: CATALOG MANAGER */}
        {tab === "catalog" && (
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Filter games by title, library, or URL..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
                />
              </div>
              <select
                value={catalogLibFilter}
                onChange={(e) => setCatalogLibFilter(e.target.value)}
                className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
              >
                <option value="all">All Libraries ({allCatalogGames.length})</option>
                {seraphGames.length > 0 && (
                  <option value="seraph">Seraph R2 ({seraphGames.length})</option>
                )}
                {libraries.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 max-h-[480px] overflow-y-auto hub-scroll pr-1">
              {filteredCatalog.map((g) => {
                const isHtml = g.url?.startsWith("/stores/html/");
                const isDirect = g.url?.startsWith("/g/");
                const isPinned = pinnedIds.has(g.id);
                return (
                  <div
                    key={`${g.libraryId}-${g.id}`}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.035] border border-white/[0.06]"
                  >
                    <span className="text-white/50 shrink-0">
                      {isDirect ? (
                        <Zap size={14} style={{ color: "var(--theme-accent)" }} />
                      ) : isHtml ? (
                        <FileCode2 size={14} style={{ color: "var(--theme-accent)" }} />
                      ) : (
                        <Globe size={14} />
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white truncate">{g.title}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/65 shrink-0">
                          {g.libraryName}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-white/40 truncate">{g.url}</div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => togglePinChoice(g)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        isPinned
                          ? "bg-white/15"
                          : "hover:bg-white/10 text-white/50 hover:text-white"
                      }`}
                      style={isPinned ? { color: "var(--theme-accent)" } : undefined}
                      title={isPinned ? "Unpin from Cinder's Choices" : "Pin to Cinder's Choices"}
                    >
                      <Star size={13} className={isPinned ? "fill-current" : ""} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditGame(g)}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-white/65 hover:text-white"
                      title="Edit name, icon, URL or HTML"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(g.url, g.title)}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white"
                      title="Play"
                    >
                      <Play size={13} />
                    </button>
                    {!g.readOnly && (
                      <button
                        type="button"
                        onClick={() => handleDeleteGame(g.libraryId, g.id, g.title, isHtml)}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/45 hover:text-red-300"
                        title="Delete game"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
              {filteredCatalog.length === 0 && (
                <p className="text-center py-8 text-xs text-white/45">No games found.</p>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: HOSTED HTML FILES */}
        {tab === "files" && (
          <section className="glass-card rounded-2xl p-5 space-y-3">
            <div className="text-xs text-white/50">
              Standalone files in <code className="font-mono text-white/75">stores/html/</code> are served directly by Cinder with zero proxy overhead.
            </div>
            <div className="space-y-1.5">
              {htmlFiles.map((f) => (
                <div
                  key={f.filename}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.035] border border-white/[0.06]"
                >
                  <FileCode2 size={15} style={{ color: "var(--theme-accent)" }} className="shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{f.filename}</div>
                    <div className="text-[10px] font-mono text-white/45">
                      {f.url} • {formatBytes(f.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const linked = allCatalogGames.find((g) => g.url === f.url);
                      if (linked) {
                        openEditGame(linked);
                      } else {
                        openEditGame({
                          id: f.filename,
                          libraryId: targetLib || "cinder-html",
                          title: f.filename.replace(/\.html$/i, ""),
                          url: f.url,
                          cover: "",
                          category: "Arcade",
                          description: "",
                        });
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] text-white/85 flex items-center gap-1"
                  >
                    <Pencil size={11} /> Edit HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(f.url)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] text-white/85 flex items-center gap-1"
                  >
                    <Play size={11} /> Launch
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteHtmlFile(f.filename)}
                    className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/45 hover:text-red-300"
                    title="Delete file"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {htmlFiles.length === 0 && (
                <p className="text-center py-8 text-xs text-white/45">No hosted HTML files yet.</p>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Edit Game Modal (Name, Icon, URL, and HTML Content) */}
      <AnimatePresence>
        {editingGame && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setEditingGame(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveEditGame}
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto hub-scroll rounded-2xl glass-heavy p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">Edit Game</h2>
                  <p className="text-[11px] font-mono text-white/45">
                    {editingGame.libraryName || editingGame.libraryId} • {editingGame.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingGame(null)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-white/55">Game Name</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-white/30"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-white/55">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full bg-black/70 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    {!CATEGORY_OPTIONS.includes(editCategory) && (
                      <option value={editCategory}>{editCategory}</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Icon / Cover Editor */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-white/55">Icon / Cover Image</label>
                <div className="flex items-center gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                    {editCover ? (
                      <img
                        src={editCover}
                        alt=""
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <ImageIcon size={16} className="text-white/35" />
                    )}
                  </div>
                  <input
                    value={editCover}
                    onChange={(e) => setEditCover(e.target.value)}
                    placeholder="https://... or /g/images/... or /stores/icons/..."
                    className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none focus:border-white/30"
                  />
                  <input
                    ref={editIconInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadIconFile(f, setEditCover);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => editIconInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white/90 shrink-0"
                  >
                    <Upload size={12} /> Upload
                  </button>
                  {editCover && (
                    <button
                      type="button"
                      onClick={() => setEditCover("")}
                      className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-white/60"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-white/55">Description</label>
                <input
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-white/30"
                />
              </div>

              {/* Source Switcher: URL vs HTML Content */}
              <div className="space-y-2.5 pt-1 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex rounded-xl bg-black/45 p-0.5 border border-white/10">
                    {[
                      { id: "url", label: "Game URL" },
                      { id: "html", label: "HTML Content" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setEditMode(m.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                          editMode === m.id ? "bg-white/15 text-white" : "text-white/50 hover:text-white/80"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {(editUrl.startsWith("/g/") || editUrl.startsWith("/stores/html/")) && (
                      <button
                        type="button"
                        disabled={editHtmlLoading}
                        onClick={loadLiveHtmlIntoEditor}
                        className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/15 text-[11px] text-white/80"
                      >
                        {editHtmlLoading ? "Loading..." : "Load Live HTML"}
                      </button>
                    )}
                    <input
                      ref={editHtmlFileInputRef}
                      type="file"
                      accept=".html,.htm,text/html"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setEditHtml(await f.text());
                          setEditMode("html");
                        }
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => editHtmlFileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/15 text-[11px] text-white/80"
                    >
                      Load .html File
                    </button>
                  </div>
                </div>

                {editMode === "url" ? (
                  <input
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="https://example-game.io, /g/games/..., or /stores/html/..."
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white outline-none focus:border-white/30"
                  />
                ) : (
                  <div className="space-y-1">
                    <textarea
                      value={editHtml}
                      onChange={(e) => setEditHtml(e.target.value)}
                      placeholder={
                        editHtmlLoading
                          ? "Loading HTML source..."
                          : "<!doctype html><html>... Edit or paste full HTML content here ...</html>"
                      }
                      rows={10}
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-[11px] font-mono text-white outline-none focus:border-white/30"
                    />
                    <p className="text-[10px] text-white/40">
                      Saving HTML writes directly to <code className="font-mono text-white/65">stores/html/</code> and points this game to the self-hosted HTML file.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingGame(null)}
                  className="px-4 py-2 rounded-xl text-xs text-white/70 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  style={{ backgroundColor: "var(--theme-accent)" }}
                  className="px-5 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {busy ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
