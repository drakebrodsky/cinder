import { useState, useRef, useEffect } from "react";
import { X, Trash2, Plus } from "lucide-react";
import { useTabs, getFavicon } from "./hooks/useTabs";
import { initProxy, encodeProxyUrl } from "./proxy";
import Sidebar from "./components/Sidebar";
import HorizontalTabBar from "./components/HorizontalTabBar";
import AddressBar from "./components/AddressBar";
import StartHub from "./components/StartHub";
import InspectDrawer from "./components/InspectDrawer";
import DebugHud from "./components/DebugHud";

function emitSettings() {
  window.dispatchEvent(new CustomEvent("cinder-settings-updated"));
}

function InternalPage({ url, onNavigate }) {
  if (url === "cinder://settings") {
    const [engine, setEngine] = useState(() => localStorage.getItem("searchEngine") || "ddg");
    const [https, setHttps] = useState(() => localStorage.getItem("preferHttps") === "true");
    const [trackers, setTrackers] = useState(() => localStorage.getItem("stripTrackers") === "true");
    const [horiz, setHoriz] = useState(() => localStorage.getItem("horizontalTabs") === "true");
    const [hud, setHud] = useState(() => localStorage.getItem("debugHud") === "true");

    return (
      <div className="absolute inset-0 overflow-y-auto p-8 max-w-2xl mx-auto space-y-6">
        <h1 className="font-cursive text-4xl text-white">Settings</h1>
        <div className="space-y-4 rounded-2xl bg-white/[0.04] border border-white/10 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/80">Search Engine</span>
            <select value={engine} onChange={(e) => { setEngine(e.target.value); localStorage.setItem("searchEngine", e.target.value); emitSettings(); }} className="bg-black border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white outline-none">
              <option value="ddg">DuckDuckGo</option>
              <option value="google">Google</option>
              <option value="brave">Brave</option>
              <option value="bing">Bing</option>
              <option value="startpage">Startpage</option>
            </select>
          </div>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white/80">Horizontal tab bar</span>
            <input type="checkbox" checked={horiz} onChange={(e) => { setHoriz(e.target.checked); localStorage.setItem("horizontalTabs", String(e.target.checked)); emitSettings(); }} />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white/80">Show FPS &amp; Heap Debug HUD</span>
            <input type="checkbox" checked={hud} onChange={(e) => { setHud(e.target.checked); localStorage.setItem("debugHud", String(e.target.checked)); emitSettings(); }} />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white/80">Upgrade HTTP to HTTPS</span>
            <input type="checkbox" checked={https} onChange={(e) => { setHttps(e.target.checked); localStorage.setItem("preferHttps", String(e.target.checked)); emitSettings(); }} />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white/80">Strip URL tracking parameters</span>
            <input type="checkbox" checked={trackers} onChange={(e) => { setTrackers(e.target.checked); localStorage.setItem("stripTrackers", String(e.target.checked)); emitSettings(); }} />
          </label>
        </div>
      </div>
    );
  }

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
      <div className="absolute inset-0 overflow-y-auto p-8 max-w-2xl mx-auto space-y-6">
        <h1 className="font-cursive text-4xl text-white">Bookmarks</h1>
        <form onSubmit={add} className="flex gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="w-40 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-white/25" />
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://example.com" required className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-white/25" />
          <button type="submit" className="px-3.5 py-2 rounded-xl bg-white text-black text-xs font-semibold flex items-center gap-1 hover:bg-white/90">
            <Plus size={13} /> Add
          </button>
        </form>
        <div className="space-y-1.5">
          {bookmarks.map((b) => (
            <div key={b.id} className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <img src={getFavicon(b.url)} alt="" className="w-4 h-4 object-contain" />
              <button onClick={() => onNavigate(b.url)} className="flex-1 text-left min-w-0">
                <div className="text-xs text-white/90 font-medium truncate">{b.title}</div>
                <div className="text-[11px] text-white/40 truncate">{b.url}</div>
              </button>
              <button onClick={() => remove(b.id)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/45 hover:text-red-300">
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (url === "cinder://history") {
    const [items, setItems] = useState(() => {
      try { return JSON.parse(localStorage.getItem("cinder-history") || "[]"); } catch { return []; }
    });
    return (
      <div className="absolute inset-0 overflow-y-auto p-8 max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-cursive text-4xl text-white">History</h1>
          <button onClick={() => { localStorage.removeItem("cinder-history"); setItems([]); }} className="text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/80">Clear</button>
        </div>
        {items.length === 0 ? (
          <p className="text-sm text-white/45">No browsing history yet.</p>
        ) : (
          <div className="space-y-1.5">
            {items.map((h) => (
              <button key={h.id} onClick={() => onNavigate(h.url)} className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] text-left">
                <span className="text-xs text-white/85 truncate">{h.title}</span>
                <span className="text-[11px] text-white/40 truncate ml-4">{h.url}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return <StartHub onNavigate={onNavigate} />;
}

function TabViewport({ tab, isVisible, onNavigate, reloadKey, proxyReady }) {
  const isInternal = !tab.url || tab.url.startsWith("cinder://");
  const frameSrc = isInternal ? "" : encodeProxyUrl(tab.url);

  return (
    <div className="absolute inset-0" style={{ display: isVisible ? "block" : "none" }}>
      {isInternal ? (
        <InternalPage url={tab.url} onNavigate={onNavigate} />
      ) : !proxyReady ? (
        <div className="w-full h-full flex items-center justify-center bg-black text-xs text-white/50">
          Starting proxy...
        </div>
      ) : (
        <iframe key={`${tab.id}-${reloadKey}`} src={frameSrc} title={tab.title} className="w-full h-full border-none bg-white" />
      )}
    </div>
  );
}

export default function App() {
  const browser = useTabs();
  const [zoom, setZoom] = useState(100);
  const [reloadKey, setReloadKey] = useState(0);
  const [proxyReady, setProxyReady] = useState(false);
  const [inspectOpen, setInspectOpen] = useState(false);
  const [horizontalTabs, setHorizontalTabs] = useState(() => localStorage.getItem("horizontalTabs") === "true");
  const [debugHud, setDebugHud] = useState(() => localStorage.getItem("debugHud") === "true");
  const contentRef = useRef(null);

  useEffect(() => {
    initProxy().then(() => setProxyReady(true));
  }, []);

  useEffect(() => {
    const sync = () => {
      setHorizontalTabs(localStorage.getItem("horizontalTabs") === "true");
      setDebugHud(localStorage.getItem("debugHud") === "true");
    };
    window.addEventListener("cinder-settings-updated", sync);
    return () => window.removeEventListener("cinder-settings-updated", sync);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "F11") {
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

  const toggleFullscreen = () => {
    if (!contentRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else contentRef.current.requestFullscreen().catch(() => {});
  };

  const mainTabs = browser.tabs.filter((t) => !browser.splitTab || t.id !== browser.splitTab.id);

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-black text-white">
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
          onReload={() => setReloadKey((k) => k + 1)}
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

        <div ref={contentRef} className="flex-1 flex relative min-h-0 overflow-hidden bg-black">
          <div
            className="flex-1 relative min-w-0"
            onMouseDown={() => browser.setFocusedPane("main")}
            style={{ transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined, transformOrigin: "top left" }}
          >
            {mainTabs.map((t) => (
              <TabViewport key={t.id} tab={t} isVisible={browser.activeTab?.id === t.id} onNavigate={browser.navigate} reloadKey={reloadKey} proxyReady={proxyReady} />
            ))}
          </div>

          {browser.splitTab && (
            <>
              <div className="w-px bg-white/10 shrink-0" />
              <div className="flex-1 relative min-w-0" onMouseDown={() => browser.setFocusedPane("split")}>
                <TabViewport tab={browser.splitTab} isVisible={true} onNavigate={browser.navigate} reloadKey={reloadKey} proxyReady={proxyReady} />
                <button onClick={browser.closeSplit} className="absolute top-2 right-2 z-40 p-1.5 rounded-lg glass-heavy text-white/70 hover:text-white" title="Close split view">
                  <X size={12} />
                </button>
              </div>
            </>
          )}
        </div>
      </main>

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