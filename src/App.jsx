import { useState, useRef } from "react";
import { X } from "lucide-react";
import { useTabs } from "./hooks/useTabs";
import Sidebar from "./components/Sidebar";
import AddressBar from "./components/AddressBar";
import StartHub from "./components/StartHub";

function InternalPage({ url, onNavigate }) {
  if (url === "cinder://settings") {
    const [engine, setEngine] = useState(() => localStorage.getItem("searchEngine") || "ddg");
    const [https, setHttps] = useState(() => localStorage.getItem("preferHttps") === "true");
    const [trackers, setTrackers] = useState(() => localStorage.getItem("stripTrackers") === "true");

    return (
      <div className="absolute inset-0 overflow-y-auto p-8 max-w-2xl mx-auto space-y-6">
        <h1 className="font-cursive text-4xl text-white">Settings</h1>
        <div className="space-y-4 rounded-2xl bg-white/[0.04] border border-white/10 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-white/80">Search Engine</span>
            <select
              value={engine}
              onChange={(e) => { setEngine(e.target.value); localStorage.setItem("searchEngine", e.target.value); }}
              className="bg-black border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
            >
              <option value="ddg">DuckDuckGo</option>
              <option value="google">Google</option>
              <option value="brave">Brave</option>
              <option value="bing">Bing</option>
              <option value="startpage">Startpage</option>
            </select>
          </div>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white/80">Upgrade HTTP to HTTPS</span>
            <input
              type="checkbox"
              checked={https}
              onChange={(e) => { setHttps(e.target.checked); localStorage.setItem("preferHttps", String(e.target.checked)); }}
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-white/80">Strip URL tracking parameters</span>
            <input
              type="checkbox"
              checked={trackers}
              onChange={(e) => { setTrackers(e.target.checked); localStorage.setItem("stripTrackers", String(e.target.checked)); }}
            />
          </label>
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
          <button
            onClick={() => { localStorage.removeItem("cinder-history"); setItems([]); }}
            className="text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
          >
            Clear
          </button>
        </div>
        {items.length === 0 ? (
          <p className="text-sm text-white/45">No browsing history yet.</p>
        ) : (
          <div className="space-y-1.5">
            {items.map((h) => (
              <button
                key={h.id}
                onClick={() => onNavigate(h.url)}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] text-left"
              >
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

function TabViewport({ tab, isVisible, onNavigate, reloadKey }) {
  const isInternal = !tab.url || tab.url.startsWith("cinder://");

  return (
    <div className="absolute inset-0" style={{ display: isVisible ? "block" : "none" }}>
      {isInternal ? (
        <InternalPage url={tab.url} onNavigate={onNavigate} />
      ) : (
        <iframe
          key={`${tab.id}-${reloadKey}`}
          src={tab.url}
          title={tab.title}
          className="w-full h-full border-none bg-white"
          sandbox="allow-same-origin allow-scripts allow-forms allow-modals allow-downloads allow-popups"
        />
      )}
    </div>
  );
}

export default function App() {
  const browser = useTabs();
  const [zoom, setZoom] = useState(100);
  const [reloadKey, setReloadKey] = useState(0);
  const contentRef = useRef(null);

  const toggleFullscreen = () => {
    if (!contentRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else contentRef.current.requestFullscreen().catch(() => {});
  };

  const mainTabs = browser.tabs.filter((t) => !browser.splitTab || t.id !== browser.splitTab.id);

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-black text-white">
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

      <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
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
        />

        <div ref={contentRef} className="flex-1 flex relative min-h-0 overflow-hidden bg-black">
          <div
            className="flex-1 relative min-w-0"
            onMouseDown={() => browser.setFocusedPane("main")}
            style={{
              transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
              transformOrigin: "top left",
            }}
          >
            {mainTabs.map((t) => (
              <TabViewport
                key={t.id}
                tab={t}
                isVisible={browser.activeTab?.id === t.id}
                onNavigate={browser.navigate}
                reloadKey={reloadKey}
              />
            ))}
          </div>

          {browser.splitTab && (
            <>
              <div className="w-px bg-white/10 shrink-0" />
              <div
                className="flex-1 relative min-w-0"
                onMouseDown={() => browser.setFocusedPane("split")}
              >
                <TabViewport
                  tab={browser.splitTab}
                  isVisible={true}
                  onNavigate={browser.navigate}
                  reloadKey={reloadKey}
                />
                <button
                  onClick={browser.closeSplit}
                  className="absolute top-2 right-2 z-40 p-1.5 rounded-lg glass-heavy text-white/70 hover:text-white"
                  title="Close split view"
                >
                  <X size={12} />
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}