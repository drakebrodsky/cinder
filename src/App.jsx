import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2, Plus } from "lucide-react";
import { useTabs, getFavicon } from "./hooks/useTabs";
import { initProxy, reloadProxy, encodeProxyUrl } from "./proxy";
import { applyThemeToDom, getActiveTheme } from "./themes";
import Sidebar from "./components/Sidebar";
import HorizontalTabBar from "./components/HorizontalTabBar";
import AddressBar from "./components/AddressBar";
import StartHub from "./components/StartHub";
import SettingsPage from "./components/SettingsPage";
import ExtensionsPage, { injectUserscriptsIntoFrame } from "./components/ExtensionsPage";
import InspectDrawer from "./components/InspectDrawer";
import DebugHud from "./components/DebugHud";
import CommandPalette from "./components/CommandPalette";

const EASE = [0.22, 1, 0.36, 1];

function InternalPage({ url, onNavigate }) {
  if (url === "cinder://settings") return <SettingsPage />;
  if (url === "cinder://extensions") return <ExtensionsPage />;

  if (url === "cinder://bookmarks") {
    const [bookmarks, setBookmarks] = useState(() => {
      try { return JSON.parse(localStorage.getItem("cinder-bookmarks") || "[]"); } catch { return []; }
    });
    const [title, setTitle] = useState("");
    const [link, setLink] = useState("");

    const add = (e) => {
      e.preventDefault();
      if (!link.trim()) return;
      const full = link.startsWith("http") ? link.trim() : `https://${link.trim()}`;
      const label = title.trim() || new URL(full).hostname.replace(/^www\./, "");
      const next = [...bookmarks, { id: String(Date.now()), title: label, url: full }];
      setBookmarks(next);
      localStorage.setItem("cinder-bookmarks", JSON.stringify(next));
      setTitle("");
      setLink("");
    };

    const remove = (id) => {
      const next = bookmarks.filter((b) => b.id !== id);
      setBookmarks(next);
      localStorage.setItem("cinder-bookmarks", JSON.stringify(next));
    };

    return (
      <div className="absolute inset-0 overflow-y-auto hub-scroll p-8 max-w-2xl mx-auto space-y-6">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-cursive text-5xl text-white">
          Bookmarks
        </motion.h1>
        <form onSubmit={add} className="flex gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="w-40 px-3 py-2 rounded-xl glass-card text-xs text-white outline-none" />
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://example.com" required className="flex-1 px-3 py-2 rounded-xl glass-card text-xs text-white outline-none" />
          <motion.button whileTap={{ scale: 0.96 }} type="submit" style={{ backgroundColor: "var(--theme-accent)" }} className="px-4 py-2 rounded-xl text-black text-xs font-semibold flex items-center gap-1 hover:opacity-90">
            <Plus size={13} /> Add
          </motion.button>
        </form>
        <div className="space-y-2">
          <AnimatePresence>
            {bookmarks.map((b, i) => (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2, delay: i * 0.03, ease: EASE }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl glass-card"
              >
                <img src={getFavicon(b.url)} alt="" className="w-4 h-4 object-contain" />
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
        </div>
      </div>
    );
  }

  if (url === "cinder://history") {
    const [items, setItems] = useState(() => {
      try { return JSON.parse(localStorage.getItem("cinder-history") || "[]"); } catch { return []; }
    });
    return (
      <div className="absolute inset-0 overflow-y-auto hub-scroll p-8 max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-cursive text-5xl text-white">
            History
          </motion.h1>
          <button onClick={() => { localStorage.removeItem("cinder-history"); setItems([]); }} className="text-xs px-3 py-1.5 rounded-xl glass-card hover:bg-white/10 text-white/80">Clear</button>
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

  return <StartHub onNavigate={onNavigate} />;
}

function TabViewport({ tab, isVisible, onNavigate, reloadCount, proxyReady }) {
  const isInternal = !tab.url || tab.url.startsWith("cinder://");
  const frameSrc = isInternal ? "" : encodeProxyUrl(tab.url);

  return (
    <motion.div
      initial={false}
      animate={{ opacity: isVisible ? 1 : 0, scale: isVisible ? 1 : 0.992 }}
      transition={{ duration: 0.18, ease: EASE }}
      className="absolute inset-0"
      style={{
        pointerEvents: isVisible ? "auto" : "none",
        visibility: isVisible ? "visible" : "hidden",
        zIndex: isVisible ? 2 : 1,
      }}
    >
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
            <InternalPage url={tab.url} onNavigate={onNavigate} />
          </motion.div>
        </AnimatePresence>
      ) : !proxyReady ? (
        <div className="w-full h-full flex items-center justify-center bg-transparent text-xs text-white/50">
          Starting proxy...
        </div>
      ) : (
        <iframe
          key={`${tab.id}-${reloadCount}`}
          src={frameSrc}
          title={tab.title}
          onLoad={(e) => injectUserscriptsIntoFrame(e.currentTarget)}
          className="w-full h-full border-none bg-white"
        />
      )}
    </motion.div>
  );
}

export default function App() {
  const browser = useTabs();
  const [zoom, setZoom] = useState(100);
  const [tabReloads, setTabReloads] = useState({});
  const [proxyReady, setProxyReady] = useState(false);
  const [inspectOpen, setInspectOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [theme, setTheme] = useState(() => applyThemeToDom());
  const [horizontalTabs, setHorizontalTabs] = useState(() => localStorage.getItem("horizontalTabs") === "true");
  const [debugHud, setDebugHud] = useState(() => localStorage.getItem("debugHud") === "true");
  const contentRef = useRef(null);

  useEffect(() => {
    initProxy().then(() => setProxyReady(true));
  }, []);

  useEffect(() => {
    const sync = () => {
      setTheme(getActiveTheme());
      setHorizontalTabs(localStorage.getItem("horizontalTabs") === "true");
      setDebugHud(localStorage.getItem("debugHud") === "true");
    };
    window.addEventListener("cinder-settings-updated", sync);
    return () => window.removeEventListener("cinder-settings-updated", sync);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.key === "F11") {
        e.preventDefault();
        if (document.fullscreenElement) document.exitFullscreen();
        else contentRef.current?.requestFullscreen().catch(() => {});
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "i") {
        e.preventDefault();
        setInspectOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleReload = async () => {
    const targetId = browser.focusedTab?.id;
    if (!targetId) return;
    await reloadProxy();
    setTabReloads((prev) => ({ ...prev, [targetId]: (prev[targetId] || 0) + 1 }));
  };

  const toggleFullscreen = () => {
    if (!contentRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else contentRef.current.requestFullscreen().catch(() => {});
  };

  const mainTabs = browser.tabs.filter((t) => !browser.splitTab || t.id !== browser.splitTab.id);

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden cinder-backdrop text-white relative">
      {theme.ambientAurora && !theme.wallpaper && (
        <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div className="cinder-aurora-1 absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full blur-[130px] opacity-20" style={{ background: theme.accent }} />
          <div className="cinder-aurora-2 absolute -bottom-40 right-1/4 w-[460px] h-[460px] rounded-full blur-[140px] opacity-15" style={{ background: theme.accent }} />
        </div>
      )}

      {theme.wallpaper && (
        <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none bg-cover bg-center transition-opacity duration-500" style={{ backgroundImage: `url(${theme.wallpaper})` }}>
          <div className="w-full h-full" style={{ backgroundColor: `rgba(0, 0, 0, ${theme.wallpaperDim / 100})` }} />
        </div>
      )}

      <div className="relative z-10 flex w-full h-full overflow-hidden">
        {!horizontalTabs && (
          <Sidebar
            pinnedTabs={browser.pinnedTabs}
            unpinnedTabs={browser.unpinnedTabs}
            activeTabId={browser.focusedTabId}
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
              onSelect={browser.selectTab}
              onClose={browser.closeTab}
              onReorder={browser.reorderTabs}
              onAddTab={browser.addTab}
            />
          )}

          <AddressBar
            activeTab={browser.focusedTab}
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

          <div ref={contentRef} className="flex-1 flex relative min-h-0 overflow-hidden bg-transparent">
            <div className="flex-1 relative min-w-0" onMouseDown={() => browser.setFocusedPane("main")} style={{ transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined, transformOrigin: "top left" }}>
              {mainTabs.map((t) => (
                <TabViewport
                  key={t.id}
                  tab={t}
                  isVisible={browser.activeTab?.id === t.id}
                  onNavigate={browser.navigate}
                  reloadCount={tabReloads[t.id] || 0}
                  proxyReady={proxyReady}
                />
              ))}
            </div>

            <AnimatePresence>
              {browser.splitTab && (
                <motion.div
                  key="split-pane"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "50%" }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className="relative flex min-w-0 border-l"
                  style={{ borderColor: "var(--theme-border)" }}
                  onMouseDown={() => browser.setFocusedPane("split")}
                >
                  <TabViewport
                    tab={browser.splitTab}
                    isVisible={true}
                    onNavigate={browser.navigate}
                    reloadCount={tabReloads[browser.splitTab.id] || 0}
                    proxyReady={proxyReady}
                  />
                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={browser.closeSplit}
                    className="absolute top-2 right-2 z-40 p-1.5 rounded-lg glass-heavy text-white/70 hover:text-white"
                    title="Close split view"
                  >
                    <X size={12} />
                  </motion.button>
                </motion.div>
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
      />
      <DebugHud enabled={debugHud} />
    </div>
  );
}