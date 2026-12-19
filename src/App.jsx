import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2, Plus, RotateCw, AlertTriangle } from "lucide-react";
import { useTabs, getFavicon } from "./hooks/useTabs";
import { usePresence } from "./hooks/usePresence";
import { MusicProvider } from "./context/MusicContext";
import { initProxy, reloadProxy, encodeProxyUrl, decodeProxyUrl, isDirectUrl, toDirectGameUrl } from "./proxy";
import { applyThemeToDom, getActiveTheme } from "./themes";
import Sidebar from "./components/Sidebar";
import HorizontalTabBar from "./components/HorizontalTabBar";
import AddressBar from "./components/AddressBar";
import StartHub from "./components/StartHub";
import SettingsPage from "./components/SettingsPage";
import ExtensionsPage, { injectUserscriptsIntoFrame } from "./components/ExtensionsPage";
import GamesPage from "./components/GamesPage";
import MusicPage from "./components/MusicPage";
import AdminPage from "./components/AdminPage";
import GameViewerBar from "./components/GameViewerBar";
import InspectDrawer from "./components/InspectDrawer";
import DebugHud from "./components/DebugHud";
import CommandPalette from "./components/CommandPalette";

const EASE = [0.22, 1, 0.36, 1];

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function getSafeWallpaperUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:image/")) {
    return trimmed.replace(/["\\\r\n]/g, "");
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href.replace(/["\\\r\n]/g, "");
    }
  } catch {}
  return "";
}

function BookmarksPage({ onNavigate }) {
  const [bookmarks, setBookmarks] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cinder-bookmarks") || "null");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const sync = () => {
      try {
        const saved = JSON.parse(localStorage.getItem("cinder-bookmarks") || "null");
        if (Array.isArray(saved)) setBookmarks(saved);
      } catch {}
    };
    window.addEventListener("cinder-bookmarks-updated", sync);
    return () => window.removeEventListener("cinder-bookmarks-updated", sync);
  }, []);

  const persist = (next) => {
    setBookmarks(next);
    localStorage.setItem("cinder-bookmarks", JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("cinder-bookmarks-updated"));
  };

  const add = (e) => {
    e.preventDefault();
    const raw = link.trim();
    if (!raw) return;
    const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let parsed;
    try {
      parsed = new URL(candidate);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Invalid protocol");
      }
    } catch {
      setError("Please enter a valid http:// or https:// URL.");
      return;
    }

    const label = title.trim() || parsed.hostname.replace(/^www\./, "");
    persist([...bookmarks, { id: makeId(), title: label, url: parsed.href }]);
    setTitle("");
    setLink("");
    setError("");
  };

  const remove = (id) => {
    persist(bookmarks.filter((b) => b.id !== id));
  };

  return (
    <div className="absolute inset-0 overflow-y-auto hub-scroll p-8 max-w-2xl mx-auto space-y-6">
      <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-cursive text-5xl text-white">
        Bookmarks
      </motion.h1>
      <div className="space-y-1.5">
        <form onSubmit={add} className="flex gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="w-40 px-3 py-2 rounded-xl glass-card text-xs text-white outline-none" />
          <input value={link} onChange={(e) => { setLink(e.target.value); setError(""); }} placeholder="https://example.com" required className="flex-1 px-3 py-2 rounded-xl glass-card text-xs text-white outline-none" />
          <motion.button whileTap={{ scale: 0.96 }} type="submit" style={{ backgroundColor: "var(--theme-accent)" }} className="px-4 py-2 rounded-xl text-black text-xs font-semibold flex items-center gap-1 hover:opacity-90">
            <Plus size={13} /> Add
          </motion.button>
        </form>
        {error && <p className="text-[11px] text-red-400 px-1">{error}</p>}
      </div>
      <div className="space-y-2">
        {bookmarks.length === 0 ? (
          <p className="text-sm text-white/45">No bookmarks saved yet.</p>
        ) : (
          <AnimatePresence>
            {bookmarks.map((b, i) => (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.25), ease: EASE }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl glass-card"
              >
                <img src={getFavicon(b.url)} alt="" className="w-4 h-4 object-contain" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                <button onClick={() => onNavigate(b.url)} className="flex-1 text-left min-w-0">
                  <div className="text-xs text-white/90 font-medium truncate">{b.title}</div>
                  <div className="text-[11px] text-white/45 truncate">{b.url}</div>
                </button>
                <button onClick={() => remove(b.id)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/45 hover:text-red-300 transition-colors">
                  <Trash2 size={13} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function HistoryPage({ onNavigate }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cinder-history") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  return (
    <div className="absolute inset-0 overflow-y-auto hub-scroll p-8 max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-cursive text-5xl text-white">
          History
        </motion.h1>
        <button onClick={() => { localStorage.removeItem("cinder-history"); setItems([]); }} className="text-xs px-3 py-1.5 rounded-xl glass-card hover:bg-white/10 text-white/80">
          Clear
        </button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-white/45">No browsing history yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map((h, i) => (
            <motion.button
              key={h.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(i * 0.025, 0.3), ease: EASE }}
              onClick={() => onNavigate(h.url)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl glass-card text-left"
            >
              <span className="text-xs text-white/90 truncate">{h.title}</span>
              <span className="text-[11px] text-white/45 truncate ml-4">{h.url}</span>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}

function InternalPage({ url, onNavigate, onOpenNewTab, onPlayFullscreen, presence }) {
  if (url === "cinder://settings") return <SettingsPage />;
  if (url === "cinder://extensions") return <ExtensionsPage />;
  if (url === "cinder://games") {
    return (
      <GamesPage
        onNavigate={(u, title) => onNavigate(u, title, { isGame: !String(u || "").startsWith("cinder://") })}
        onOpenNewTab={(u, title) => onOpenNewTab(u, title, { isGame: !String(u || "").startsWith("cinder://") })}
        onPlayFullscreen={onPlayFullscreen}
      />
    );
  }
  if (url === "cinder://music") return <MusicPage />;
  if (url === "cinder://admin") return <AdminPage onNavigate={onNavigate} presence={presence} />;
  if (url === "cinder://bookmarks") return <BookmarksPage onNavigate={onNavigate} />;
  if (url === "cinder://history") return <HistoryPage onNavigate={onNavigate} />;
  return <StartHub onNavigate={onNavigate} presence={presence} />;
}

function TabViewport({
  tab,
  paneRole,
  hasSplit,
  isFocused,
  zoom,
  presence,
  onFocusPane,
  onNavigate,
  onOpenNewTab,
  onPlayFullscreen,
  onReloadTab,
  onSyncFrame,
  onShortcut,
  registerFrame,
  reloadCount,
  proxyState,
  onRetryProxy,
}) {
  const targetUrl = tab.frameUrl || tab.url;
  const isInternal = !targetUrl || targetUrl.startsWith("cinder://");
  const isDirectFrame = !isInternal && isDirectUrl(targetUrl);
  const isGameTab =
    !isInternal &&
    (Boolean(tab.isGame) ||
      targetUrl.startsWith("/g/games/") ||
      targetUrl.startsWith("/stores/html/"));
  const frameSrc = isInternal ? "" : isDirectFrame ? toDirectGameUrl(targetUrl) : encodeProxyUrl(targetUrl);
  const isVisible = paneRole === "main" || paneRole === "split";
  const gameWrapperRef = useRef(null);
  const localIframeRef = useRef(null);

  const positionStyle =
    paneRole === "split"
      ? { left: "50%", width: "50%" }
      : paneRole === "main" && hasSplit
        ? { left: 0, width: "50%" }
        : { left: 0, width: "100%" };

  const zoomStyle =
    zoom !== 100
      ? {
          width: `${10000 / zoom}%`,
          height: `${10000 / zoom}%`,
          transform: `scale(${zoom / 100})`,
          transformOrigin: "top left",
        }
      : { width: "100%", height: "100%" };

  const handleFrameLoad = (e) => {
    const iframe = e.currentTarget;
    let decodedUrl = tab.url;
    let pageTitle = "";

    if (isGameTab && isVisible) {
      requestAnimationFrame(() => {
        try {
          iframe.focus();
          iframe.contentWindow?.focus?.();
        } catch {}
      });
    }

    try {
      const win = iframe.contentWindow;
      const doc = iframe.contentDocument;

      if (!isDirectFrame) {
        if (win?.location) {
          const current = decodeProxyUrl(
            win.location.pathname + win.location.search + win.location.hash
          );
          if (current) decodedUrl = current;
        }
        if (doc?.title) pageTitle = doc.title;

        onSyncFrame(tab.id, { url: decodedUrl, title: pageTitle });
        injectUserscriptsIntoFrame(iframe, decodedUrl);
      }

      if (win && !win.__cinderHooked) {
        win.__cinderHooked = true;

        if (!isDirectFrame) {
          const syncNow = () => {
            try {
              const liveUrl = decodeProxyUrl(
                win.location.pathname + win.location.search + win.location.hash
              );
              onSyncFrame(tab.id, {
                url: liveUrl || decodedUrl,
                title: win.document?.title || "",
              });
            } catch {}
          };

          // Sync SPA navigations
          const origPush = win.history?.pushState;
          if (typeof origPush === "function") {
            win.history.pushState = function (...args) {
              const ret = origPush.apply(this, args);
              syncNow();
              return ret;
            };
          }
          const origReplace = win.history?.replaceState;
          if (typeof origReplace === "function") {
            win.history.replaceState = function (...args) {
              const ret = origReplace.apply(this, args);
              syncNow();
              return ret;
            };
          }
          win.addEventListener("popstate", syncNow);
          win.addEventListener("hashchange", syncNow);

          // Observe dynamic <title> updates in SPAs
          if (doc?.head) {
            const observer = new MutationObserver(() => {
              try {
                if (doc.title) {
                  const liveUrl = decodeProxyUrl(
                    win.location.pathname + win.location.search + win.location.hash
                  );
                  onSyncFrame(tab.id, { url: liveUrl || decodedUrl, title: doc.title });
                }
              } catch {}
            });
            observer.observe(doc.head, { subtree: true, childList: true, characterData: true });
          }
        }

        // Focus pane when interacting inside the iframe
        win.addEventListener("pointerdown", () => {
          onFocusPane();
        });

        // Forward shell keyboard shortcuts from inside frames
        win.addEventListener("keydown", (ev) => {
          const key = ev.key?.toLowerCase();
          const mod = ev.ctrlKey || ev.metaKey;
          if ((mod && key === "k") || (mod && key === "l") || (mod && ev.shiftKey && key === "i") || ev.key === "F11") {
            ev.preventDefault();
            onShortcut({ key, rawKey: ev.key, ctrlKey: ev.ctrlKey, metaKey: ev.metaKey, shiftKey: ev.shiftKey });
          }
        });
      }
    } catch {
      if (!isDirectFrame) injectUserscriptsIntoFrame(iframe, tab.url);
    }
  };

  return (
    <motion.div
      initial={false}
      animate={{
        opacity: isVisible ? 1 : 0,
        scale: isVisible ? 1 : 0.992,
      }}
      transition={{ duration: 0.18, ease: EASE }}
      onMouseDown={onFocusPane}
      className={`absolute top-0 bottom-0 overflow-hidden ${paneRole === "split" ? "border-l" : ""}`}
      style={{
        ...positionStyle,
        borderColor:
          paneRole === "split"
            ? isFocused
              ? "color-mix(in srgb, var(--theme-accent) 45%, var(--theme-border))"
              : "var(--theme-border)"
            : undefined,
        pointerEvents: isVisible ? "auto" : "none",
        visibility: isVisible ? "visible" : "hidden",
        zIndex: isVisible ? (isFocused ? 3 : 2) : 1,
      }}
    >
      <div className="relative" style={zoomStyle}>
        {isInternal ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={tab.url}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="absolute inset-0"
            >
              <InternalPage
                url={tab.url}
                onNavigate={(u, title, opts) => onNavigate(u, "push", tab.id, title, opts)}
                onOpenNewTab={onOpenNewTab}
                onPlayFullscreen={(u, title) => onPlayFullscreen(u, tab.id, title)}
                presence={presence}
              />
            </motion.div>
          </AnimatePresence>
        ) : !isDirectFrame && proxyState.status === "loading" ? (
          <div className="w-full h-full flex items-center justify-center bg-transparent text-xs text-white/50">
            Starting proxy...
          </div>
        ) : !isDirectFrame && proxyState.status === "error" ? (
          <div className="w-full h-full flex items-center justify-center p-6 bg-transparent">
            <div className="glass-card rounded-2xl p-6 max-w-md text-center space-y-3">
              <AlertTriangle size={22} style={{ color: "var(--theme-accent)" }} className="mx-auto" />
              <h2 className="text-sm font-semibold text-white">Proxy failed to start</h2>
              <p className="text-xs text-white/55">{proxyState.error || "Unable to connect to the Wisp proxy transport."}</p>
              <button
                onClick={onRetryProxy}
                style={{ backgroundColor: "var(--theme-accent)" }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-black text-xs font-semibold hover:opacity-90"
              >
                <RotateCw size={12} /> Retry Proxy
              </button>
            </div>
          </div>
        ) : (
          <div ref={gameWrapperRef} className="relative w-full h-full bg-black">
            <iframe
              ref={(el) => {
                localIframeRef.current = el;
                registerFrame(tab.id, el);
              }}
              key={`${tab.id}-${reloadCount}`}
              src={frameSrc}
              title={tab.title}
              onLoad={handleFrameLoad}
              allow="fullscreen; autoplay; gamepad; clipboard-read; clipboard-write"
              className="w-full h-full border-none bg-white"
            />
            {isGameTab && (
              <GameViewerBar
                title={tab.title}
                gameKey={`${tab.id}-${targetUrl}`}
                containerRef={gameWrapperRef}
                iframeRef={localIframeRef}
                onReload={() => onReloadTab(tab.id)}
                onBackToCatalog={() => onNavigate("cinder://games", "push", tab.id)}
              />
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function AppShell() {
  const browser = useTabs();
  const presence = usePresence();
  const [zoom, setZoom] = useState(100);
  const [tabReloads, setTabReloads] = useState({});
  const [proxyState, setProxyState] = useState({ status: "loading", error: "" });
  const [inspectOpen, setInspectOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [theme, setTheme] = useState(() => applyThemeToDom());
  const [horizontalTabs, setHorizontalTabs] = useState(() => localStorage.getItem("horizontalTabs") === "true");
  const [debugHud, setDebugHud] = useState(() => localStorage.getItem("debugHud") === "true");
  const contentRef = useRef(null);
  const iframeRefs = useRef(new Map());

  const bootstrapProxy = useCallback(async (force = false) => {
    setProxyState({ status: "loading", error: "" });
    const res = await initProxy({ force });
    if (res.ok) {
      setProxyState({ status: "ready", error: "" });
    } else {
      setProxyState({ status: "error", error: res.error || "Proxy failed to initialize." });
    }
  }, []);

  useEffect(() => {
    bootstrapProxy(false);
  }, [bootstrapProxy]);

  useEffect(() => {
    const sync = () => {
      setTheme(getActiveTheme());
      setHorizontalTabs(localStorage.getItem("horizontalTabs") === "true");
      setDebugHud(localStorage.getItem("debugHud") === "true");
    };
    window.addEventListener("cinder-settings-updated", sync);
    return () => window.removeEventListener("cinder-settings-updated", sync);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!contentRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else contentRef.current.requestFullscreen().catch(() => {});
  }, []);

  const handlePlayFullscreen = useCallback(
    (url, tabId, title = "") => {
      browser.navigate(url, "push", tabId, title, { isGame: true });
      if (contentRef.current && !document.fullscreenElement) {
        contentRef.current.requestFullscreen().catch(() => {});
      }
    },
    [browser.navigate]
  );

  const handleGlobalShortcut = useCallback(
    ({ key, rawKey, ctrlKey, metaKey, shiftKey }) => {
      const mod = ctrlKey || metaKey;
      if (mod && key === "k") {
        setPaletteOpen((o) => !o);
      } else if (mod && key === "l") {
        window.dispatchEvent(new CustomEvent("cinder-focus-addressbar"));
      } else if (rawKey === "F11") {
        toggleFullscreen();
      } else if (mod && shiftKey && key === "i") {
        setInspectOpen((o) => !o);
      }
    },
    [toggleFullscreen]
  );

  useEffect(() => {
    const onKey = (e) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if ((mod && key === "k") || (mod && e.shiftKey && key === "i") || e.key === "F11") {
        e.preventDefault();
        handleGlobalShortcut({
          key,
          rawKey: e.key,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          shiftKey: e.shiftKey,
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleGlobalShortcut]);

  const registerFrame = useCallback((tabId, el) => {
    if (el) iframeRefs.current.set(tabId, el);
    else iframeRefs.current.delete(tabId);
  }, []);

  const getActiveFrame = useCallback(() => {
    return iframeRefs.current.get(browser.focusedTabId) || null;
  }, [browser.focusedTabId]);

  const handleReloadTab = useCallback(
    async (explicitTabId = null) => {
      const targetTab = explicitTabId
        ? browser.tabs.find((t) => t.id === explicitTabId)
        : browser.focusedTab;
      if (!targetTab?.id) return;
      const isDirect = isDirectUrl(targetTab.frameUrl || targetTab.url);
      if (!isDirect && proxyState.status !== "ready") {
        const res = await reloadProxy();
        setProxyState(
          res.ok
            ? { status: "ready", error: "" }
            : { status: "error", error: res.error || "Proxy failed to initialize." }
        );
        if (!res.ok) return;
      }
      setTabReloads((prev) => ({ ...prev, [targetTab.id]: (prev[targetTab.id] || 0) + 1 }));
    },
    [browser.focusedTab, browser.tabs, proxyState.status]
  );

  const handleReload = () => handleReloadTab();

  const safeWallpaper = getSafeWallpaperUrl(theme.wallpaper);

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden cinder-backdrop text-white relative">
      {theme.ambientAurora && !safeWallpaper && (
        <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div className="cinder-aurora-1 absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full blur-[130px] opacity-20" style={{ background: theme.accent }} />
          <div className="cinder-aurora-2 absolute -bottom-40 right-1/4 w-[460px] h-[460px] rounded-full blur-[140px] opacity-15" style={{ background: theme.accent }} />
        </div>
      )}

      {safeWallpaper && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none bg-cover bg-center transition-opacity duration-500"
          style={{ backgroundImage: `url("${safeWallpaper}")` }}
        >
          <div className="w-full h-full" style={{ backgroundColor: `rgba(0, 0, 0, ${theme.wallpaperDim / 100})` }} />
        </div>
      )}

      <div className="relative z-10 flex w-full h-full overflow-hidden">
        {!horizontalTabs && (
          <Sidebar
            pinnedTabs={browser.pinnedTabs}
            unpinnedTabs={browser.unpinnedTabs}
            activeTabId={browser.focusedTabId}
            activeUrl={browser.focusedTab?.url}
            presence={presence}
            collapsed={browser.sidebarCollapsed}
            onSelect={browser.selectTab}
            onClose={browser.closeTab}
            onTogglePin={browser.togglePin}
            onToggleSplit={browser.toggleSplit}
            onReorder={browser.reorderTabs}
            onAddTab={browser.addTab}
            onToggleCollapse={() => browser.setSidebarCollapsed((c) => !c)}
            onNavigate={browser.navigate}
          />
        )}

        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {horizontalTabs && (
            <HorizontalTabBar
              pinnedTabs={browser.pinnedTabs}
              unpinnedTabs={browser.unpinnedTabs}
              activeTabId={browser.focusedTabId}
              presence={presence}
              onSelect={browser.selectTab}
              onClose={browser.closeTab}
              onTogglePin={browser.togglePin}
              onToggleSplit={browser.toggleSplit}
              onReorder={browser.reorderTabs}
              onAddTab={browser.addTab}
              onNavigate={browser.navigate}
            />
          )}

          <AddressBar
            activeTab={browser.focusedTab}
            showMusicPill={horizontalTabs}
            onNavigate={browser.navigate}
            onBack={browser.goBack}
            onForward={browser.goForward}
            onReload={handleReload}
            onNewTab={browser.addTab}
            onCloseTab={() => browser.focusedTab && browser.closeTab(browser.focusedTab.id)}
            onCloseAllTabs={browser.closeAllTabs}
            zoomLevel={zoom}
            onZoomIn={() => setZoom((z) => Math.min(z + 10, 200))}
            onZoomOut={() => setZoom((z) => Math.max(z - 10, 50))}
            onResetZoom={() => setZoom(100)}
            onFullscreen={toggleFullscreen}
            onInspect={() => setInspectOpen(true)}
          />

          <div ref={contentRef} className="flex-1 relative min-h-0 overflow-hidden bg-transparent">
            {browser.tabs.map((t) => {
              const isSplit = browser.splitTab?.id === t.id;
              const isMain = browser.activeTab?.id === t.id;
              const paneRole = isSplit ? "split" : isMain ? "main" : "hidden";
              const isFocused = browser.focusedTabId === t.id;

              return (
                <TabViewport
                  key={t.id}
                  tab={t}
                  paneRole={paneRole}
                  hasSplit={Boolean(browser.splitTab)}
                  isFocused={isFocused}
                  zoom={zoom}
                  presence={presence}
                  onFocusPane={() => browser.setFocusedPane(isSplit ? "split" : "main")}
                  onNavigate={browser.navigate}
                  onOpenNewTab={browser.addTab}
                  onPlayFullscreen={handlePlayFullscreen}
                  onReloadTab={handleReloadTab}
                  onSyncFrame={browser.syncTabFromFrame}
                  onShortcut={handleGlobalShortcut}
                  registerFrame={registerFrame}
                  reloadCount={tabReloads[t.id] || 0}
                  proxyState={proxyState}
                  onRetryProxy={() => bootstrapProxy(true)}
                />
              );
            })}

            <AnimatePresence>
              {browser.splitTab && (
                <motion.button
                  key="close-split"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={browser.closeSplit}
                  className="absolute top-2 right-2 z-40 p-1.5 rounded-lg glass-heavy text-white/70 hover:text-white"
                  title="Close split view"
                >
                  <X size={12} />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        tabs={browser.tabs}
        activeTabId={browser.focusedTabId}
        onSelectTab={browser.selectTab}
        onNavigate={browser.navigate}
        onNewTab={browser.addTab}
        onToggleSplit={browser.toggleSplit}
        onInspect={() => setInspectOpen(true)}
      />

      <InspectDrawer
        open={inspectOpen}
        onClose={() => setInspectOpen(false)}
        url={browser.focusedTab?.url}
        title={browser.focusedTab?.title}
        getActiveFrame={getActiveFrame}
      />
      <DebugHud enabled={debugHud} />
    </div>
  );
}

export default function App() {
  return (
    <MusicProvider>
      <AppShell />
    </MusicProvider>
  );
}
