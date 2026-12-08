import { useState, useCallback } from "react";

let nextId = 1;

const SEARCH_ENGINES = {
  ddg: "https://duckduckgo.com/?q=",
  bing: "https://www.bing.com/search?q=",
  google: "https://www.google.com/search?q=",
  startpage: "https://www.startpage.com/sp/search?query=",
  brave: "https://search.brave.com/search?q=",
};

export function getFavicon(url) {
  if (!url || url.startsWith("cinder://") || url === "about:blank") return "";
  try {
    const full = url.startsWith("http") ? url : `https://${url}`;
    return `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(full)}&size=32`;
  } catch {
    return "";
  }
}

export function normalizeInput(raw) {
  let input = String(raw || "").trim();
  if (!input) return "cinder://newtab";
  if (input.startsWith("cinder://") || input === "about:blank") return input;

  if (localStorage.getItem("preferHttps") === "true" && input.startsWith("http://")) {
    input = "https://" + input.slice(7);
  }

  if (input.startsWith("http://") || input.startsWith("https://")) {
    if (localStorage.getItem("stripTrackers") === "true") {
      try {
        const u = new URL(input);
        [...u.searchParams.keys()].forEach((k) => {
          if (/^(utm_|fbclid|gclid|mc_eid|igshid)/i.test(k)) u.searchParams.delete(k);
        });
        return u.toString();
      } catch {}
    }
    return input;
  }

  if (input.includes(".") && !input.includes(" ")) {
    return `https://${input}`;
  }

  const engine = localStorage.getItem("searchEngine") || "ddg";
  return `${SEARCH_ENGINES[engine] || SEARCH_ENGINES.ddg}${encodeURIComponent(input)}`;
}

function titleForUrl(url) {
  if (!url || url === "cinder://newtab") return "Home";
  if (url.startsWith("cinder://")) {
    const name = url.replace("cinder://", "").split("?")[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function createTab(url = "cinder://newtab") {
  return {
    id: String(nextId++),
    url,
    title: titleForUrl(url),
    favicon: getFavicon(url),
    pinned: false,
    navStack: [url],
    navIndex: 0,
  };
}

export function useTabs() {
  const [tabs, setTabs] = useState(() => [createTab()]);
  const [activeTabId, setActiveTabId] = useState(() => String(nextId - 1));
  const [splitTabId, setSplitTabId] = useState(null);
  const [focusedPane, setFocusedPane] = useState("main");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const focusedTabId = focusedPane === "split" && splitTabId ? splitTabId : activeTabId;
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const splitTab = splitTabId ? tabs.find((t) => t.id === splitTabId) || null : null;
  const focusedTab = tabs.find((t) => t.id === focusedTabId) || activeTab;

  const pinnedTabs = tabs.filter((t) => t.pinned);
  const unpinnedTabs = tabs.filter((t) => !t.pinned);

  const addTab = useCallback((url = "cinder://newtab") => {
    const tab = createTab(normalizeInput(url));
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(tab.id);
    setFocusedPane("main");
    return tab;
  }, []);

  const closeTab = useCallback(
    (id) => {
      setTabs((prev) => {
        const remaining = prev.filter((t) => t.id !== id);
        if (remaining.length === 0) {
          const fresh = createTab();
          setActiveTabId(fresh.id);
          return [fresh];
        }
        if (id === activeTabId) {
          const idx = prev.findIndex((t) => t.id === id);
          setActiveTabId(remaining[Math.min(idx, remaining.length - 1)].id);
        }
        return remaining;
      });
      setSplitTabId((prev) => (prev === id ? null : prev));
    },
    [activeTabId]
  );

  const closeAllTabs = useCallback(() => {
    const fresh = createTab();
    setTabs([fresh]);
    setActiveTabId(fresh.id);
    setSplitTabId(null);
    setFocusedPane("main");
  }, []);

  const selectTab = useCallback(
    (id) => {
      if (splitTabId && id === splitTabId) {
        setFocusedPane("split");
        return;
      }
      setActiveTabId(id);
      setFocusedPane("main");
    },
    [splitTabId]
  );

  const togglePin = useCallback((id) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)));
  }, []);

  const reorderTabs = useCallback((orderedIds) => {
    setTabs((prev) => {
      const map = new Map(prev.map((t) => [t.id, t]));
      const reordered = orderedIds.map((id) => map.get(id)).filter(Boolean);
      const pinned = reordered.filter((t) => t.pinned);
      const unpinned = reordered.filter((t) => !t.pinned);
      return [...pinned, ...unpinned];
    });
  }, []);

  const toggleSplit = useCallback(
    (id) => {
      if (splitTabId === id) {
        setSplitTabId(null);
        setFocusedPane("main");
        return;
      }
      if (id === activeTabId) {
        const fresh = createTab();
        setTabs((prev) => [...prev, fresh]);
        setSplitTabId(id);
        setActiveTabId(fresh.id);
        setFocusedPane("main");
        return;
      }
      setSplitTabId(id);
      setFocusedPane("split");
    },
    [activeTabId, splitTabId]
  );

  const navigate = useCallback(
    (rawUrl, mode = "push") => {
      const url = normalizeInput(rawUrl);
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== focusedTabId) return t;
          let navStack = [...t.navStack];
          let navIndex = t.navIndex;

          if (mode === "push" && navStack[navIndex] !== url) {
            navStack = [...navStack.slice(0, navIndex + 1), url].slice(-40);
            navIndex = navStack.length - 1;
          } else if (mode === "back") {
            navIndex = Math.max(0, navIndex - 1);
          } else if (mode === "forward") {
            navIndex = Math.min(navStack.length - 1, navIndex + 1);
          }

          return {
            ...t,
            url,
            title: titleForUrl(url),
            favicon: getFavicon(url),
            navStack,
            navIndex,
          };
        })
      );

      // Save external URLs to local history
      if (url.startsWith("http")) {
        try {
          const hist = JSON.parse(localStorage.getItem("cinder-history") || "[]");
          const entry = { id: `${Date.now()}`, url, title: titleForUrl(url), visitedAt: Date.now() };
          localStorage.setItem(
            "cinder-history",
            JSON.stringify([entry, ...hist.filter((h) => h.url !== url)].slice(0, 500))
          );
        } catch {}
      }
    },
    [focusedTabId]
  );

  const goBack = useCallback(() => {
    if (!focusedTab || focusedTab.navIndex <= 0) return;
    navigate(focusedTab.navStack[focusedTab.navIndex - 1], "back");
  }, [focusedTab, navigate]);

  const goForward = useCallback(() => {
    if (!focusedTab || focusedTab.navIndex >= focusedTab.navStack.length - 1) return;
    navigate(focusedTab.navStack[focusedTab.navIndex + 1], "forward");
  }, [focusedTab, navigate]);

  return {
    tabs,
    activeTab,
    splitTab,
    focusedTab,
    focusedTabId,
    focusedPane,
    setFocusedPane,
    pinnedTabs,
    unpinnedTabs,
    sidebarCollapsed,
    setSidebarCollapsed,
    addTab,
    closeTab,
    closeAllTabs,
    selectTab,
    togglePin,
    reorderTabs,
    toggleSplit,
    closeSplit: () => {
      setSplitTabId(null);
      setFocusedPane("main");
    },
    navigate,
    goBack,
    goForward,
  };
}