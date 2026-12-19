import { useState, useCallback, useEffect, useRef } from "react";
import { toDirectGameUrl } from "../proxy";

const SESSION_KEY = "cinder-session";

const SEARCH_ENGINES = {
  ddg: "https://duckduckgo.com/?q=",
  bing: "https://www.bing.com/search?q=",
  google: "https://www.google.com/search?q=",
  startpage: "https://www.startpage.com/sp/search?query=",
  brave: "https://search.brave.com/search?q=",
};

// Common file extensions that aren't real web TLDs (prevents searching "node.js" or "app.css" from navigating)
const NON_TLD_EXTENSIONS = new Set([
  "js", "jsx", "ts", "tsx", "mjs", "cjs", "css", "scss", "less", "html", "htm",
  "json", "yaml", "yml", "toml", "xml", "env", "txt", "log", "bak", "tmp",
  "png", "jpg", "jpeg", "gif", "webp", "svg", "ico", "mp3", "mp4", "wav",
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "zip", "tar", "gz", "rar",
  "exe", "dll", "dmg", "apk", "iso", "cpp", "hpp", "java", "class", "php",
]);

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getFavicon(url) {
  if (!url || url.startsWith("cinder://") || url === "about:blank") return "";
  if (url.startsWith("/stores/") || url.startsWith("/g/")) return "/favicon.svg";
  try {
    const full = url.startsWith("http") ? url : `https://${url}`;
    return `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(full)}&size=32`;
  } catch {
    return "";
  }
}

function stripTrackerParams(urlStr) {
  if (localStorage.getItem("stripTrackers") !== "true") return urlStr;
  try {
    const u = new URL(urlStr);
    [...u.searchParams.keys()].forEach((k) => {
      if (/^(utm_|fbclid|gclid|mc_eid|igshid|si$|ref_src$)/i.test(k)) {
        u.searchParams.delete(k);
      }
    });
    return u.toString();
  } catch {
    return urlStr;
  }
}

function isIpv4Address(host) {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
}

export function normalizeInput(raw) {
  let input = String(raw || "").trim();
  if (!input) return "cinder://newtab";
  if (input.startsWith("https://games.drakebrodsky.dev")) {
    return toDirectGameUrl(input);
  }
  if (
    input.startsWith("cinder://") ||
    input === "about:blank" ||
    input.startsWith("/stores/") ||
    input.startsWith("/g/")
  ) {
    return input;
  }

  if (localStorage.getItem("preferHttps") === "true" && input.startsWith("http://")) {
    try {
      const parsed = new URL(input);
      if (parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
        input = "https://" + input.slice(7);
      }
    } catch {
      input = "https://" + input.slice(7);
    }
  }

  if (input.startsWith("http://") || input.startsWith("https://")) {
    return stripTrackerParams(input);
  }

  if (!/\s/.test(input)) {
    // localhost or localhost:port(/path)
    if (/^localhost(?::\d+)?(?:\/.*)?$/i.test(input)) {
      return stripTrackerParams(`http://${input}`);
    }

    // IPv4 address (with optional port/path)
    const ipMatch = input.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?:\/.*)?$/);
    if (ipMatch && isIpv4Address(ipMatch[1])) {
      return stripTrackerParams(`http://${input}`);
    }

    // Domain with valid alphabetic TLD (excludes versions like v2.0, decimals like 3.14, and file names like node.js)
    const domainMatch = input.match(
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.([a-z]{2,24})(?::\d+)?(\/.*)?$/i
    );
    if (domainMatch) {
      const tld = domainMatch[1].toLowerCase();
      const hasPath = Boolean(domainMatch[2]);
      if (hasPath || !NON_TLD_EXTENSIONS.has(tld)) {
        return stripTrackerParams(`https://${input}`);
      }
    }
  }

  const engine = localStorage.getItem("searchEngine") || "ddg";
  return `${SEARCH_ENGINES[engine] || SEARCH_ENGINES.ddg}${encodeURIComponent(input)}`;
}

export function titleForUrl(url) {
  if (!url || url === "cinder://newtab") return "Home";
  if (url.startsWith("cinder://")) {
    const name = url.replace("cinder://", "").split("?")[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  if (url.startsWith("/stores/html/")) {
    return url
      .replace(/^\/stores\/html\//, "")
      .replace(/\.html?$/i, "")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const gMatch = url.match(/^\/g\/games\/([^/]+)\//i);
  if (gMatch) {
    return decodeURIComponent(gMatch[1])
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  try {
    const parsed = new URL(url);
    const seraphMatch = parsed.pathname.match(/^\/games\/([^/]+)\//i);
    if (parsed.origin === "https://games.drakebrodsky.dev" && seraphMatch) {
      return decodeURIComponent(seraphMatch[1])
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function isGameUrl(url) {
  if (!url || typeof url !== "string") return false;
  return url.startsWith("/g/games/") || url.startsWith("/stores/html/");
}

function createTab(url = "cinder://newtab", explicitTitle = "", options = {}) {
  return {
    id: makeId(),
    url,
    frameUrl: url,
    title: explicitTitle || titleForUrl(url),
    favicon: getFavicon(url),
    pinned: false,
    isGame: Boolean(options.isGame) || isGameUrl(url),
    navStack: [url],
    navIndex: 0,
  };
}

function recordHistory(url, title) {
  if (!url || !url.startsWith("http")) return;
  try {
    const hist = JSON.parse(localStorage.getItem("cinder-history") || "[]");
    const entry = {
      id: makeId(),
      url,
      title: title || titleForUrl(url),
      visitedAt: Date.now(),
    };
    localStorage.setItem(
      "cinder-history",
      JSON.stringify([entry, ...hist.filter((h) => h.url !== url)].slice(0, 500))
    );
  } catch {}
}

function shouldRestoreSession() {
  return localStorage.getItem("cinder-restore-session") !== "false";
}

function loadInitialSession() {
  if (shouldRestoreSession()) {
    try {
      const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      if (raw && Array.isArray(raw.tabs) && raw.tabs.length > 0) {
        const tabs = raw.tabs
          .filter((t) => t && typeof t.url === "string")
          .slice(0, 40)
          .map((t) => {
            const url = t.url || "cinder://newtab";
            const stack =
              Array.isArray(t.navStack) && t.navStack.length > 0
                ? t.navStack.filter((u) => typeof u === "string").slice(-25)
                : [url];
            const navIndex = Math.min(
              Math.max(0, Number.isInteger(t.navIndex) ? t.navIndex : stack.length - 1),
              stack.length - 1
            );
            return {
              id: typeof t.id === "string" && t.id ? t.id : makeId(),
              url,
              frameUrl: url,
              title: typeof t.title === "string" && t.title ? t.title : titleForUrl(url),
              favicon: getFavicon(url),
              pinned: Boolean(t.pinned),
              isGame: Boolean(t.isGame) || isGameUrl(url),
              navStack: stack,
              navIndex,
            };
          });

        if (tabs.length > 0) {
          const activeTabId = tabs.some((t) => t.id === raw.activeTabId) ? raw.activeTabId : tabs[0].id;
          const splitTabId =
            raw.splitTabId && raw.splitTabId !== activeTabId && tabs.some((t) => t.id === raw.splitTabId)
              ? raw.splitTabId
              : null;
          return { tabs, activeTabId, splitTabId, focusedPane: "main" };
        }
      }
    } catch {}
  }

  const first = createTab();
  return { tabs: [first], activeTabId: first.id, splitTabId: null, focusedPane: "main" };
}

export function useTabs() {
  const [session, setSession] = useState(loadInitialSession);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const lastRecordedUrlRef = useRef(new Map());

  const { tabs, activeTabId, splitTabId, focusedPane } = session;

  // Persist session when enabled; clear saved session if disabled
  useEffect(() => {
    const persist = () => {
      if (!shouldRestoreSession()) {
        localStorage.removeItem(SESSION_KEY);
        return;
      }
      try {
        const payload = {
          activeTabId: session.activeTabId,
          splitTabId: session.splitTabId,
          tabs: session.tabs.map((t) => ({
            id: t.id,
            url: t.url,
            title: t.title,
            pinned: t.pinned,
            isGame: Boolean(t.isGame),
            navStack: t.navStack.slice(-20),
            navIndex: Math.min(t.navIndex, Math.max(0, t.navStack.slice(-20).length - 1)),
          })),
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
      } catch {}
    };

    persist();
    window.addEventListener("cinder-settings-updated", persist);
    return () => window.removeEventListener("cinder-settings-updated", persist);
  }, [session.tabs, session.activeTabId, session.splitTabId]);

  const focusedTabId = focusedPane === "split" && splitTabId ? splitTabId : activeTabId;
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const splitTab = splitTabId ? tabs.find((t) => t.id === splitTabId) || null : null;
  const focusedTab = tabs.find((t) => t.id === focusedTabId) || activeTab;

  const pinnedTabs = tabs.filter((t) => t.pinned);
  const unpinnedTabs = tabs.filter((t) => !t.pinned);

  const setFocusedPane = useCallback((pane) => {
    setSession((prev) => ({
      ...prev,
      focusedPane: pane === "split" && prev.splitTabId ? "split" : "main",
    }));
  }, []);

  const addTab = useCallback((url = "cinder://newtab", explicitTitle = "", options = {}) => {
    const normalized = normalizeInput(url);
    const tab = createTab(normalized, explicitTitle, options);
    setSession((prev) => ({
      ...prev,
      tabs: [...prev.tabs, tab],
      activeTabId: tab.id,
      focusedPane: "main",
    }));
    recordHistory(normalized, tab.title);
    return tab;
  }, []);

  const closeTab = useCallback((id) => {
    setSession((prev) => {
      const remaining = prev.tabs.filter((t) => t.id !== id);
      if (remaining.length === 0) {
        const fresh = createTab();
        return {
          tabs: [fresh],
          activeTabId: fresh.id,
          splitTabId: null,
          focusedPane: "main",
        };
      }

      let nextActiveId = prev.activeTabId;
      let nextSplitId = prev.splitTabId === id ? null : prev.splitTabId;
      let nextFocusedPane = prev.splitTabId === id ? "main" : prev.focusedPane;

      if (id === prev.activeTabId) {
        const idx = prev.tabs.findIndex((t) => t.id === id);
        const candidates = remaining.filter((t) => t.id !== nextSplitId);
        if (candidates.length > 0) {
          nextActiveId = candidates[Math.min(idx, candidates.length - 1)].id;
        } else {
          // Only the split tab remains: promote it to main
          nextActiveId = remaining[0].id;
          nextSplitId = null;
          nextFocusedPane = "main";
        }
      }

      return {
        tabs: remaining,
        activeTabId: nextActiveId,
        splitTabId: nextSplitId,
        focusedPane: nextFocusedPane,
      };
    });
  }, []);

  const closeAllTabs = useCallback(() => {
    const fresh = createTab();
    setSession({
      tabs: [fresh],
      activeTabId: fresh.id,
      splitTabId: null,
      focusedPane: "main",
    });
  }, []);

  const selectTab = useCallback((id) => {
    setSession((prev) => {
      if (prev.splitTabId && id === prev.splitTabId) {
        return { ...prev, focusedPane: "split" };
      }
      return { ...prev, activeTabId: id, focusedPane: "main" };
    });
  }, []);

  const togglePin = useCallback((id) => {
    setSession((prev) => {
      const updated = prev.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t));
      const pinned = updated.filter((t) => t.pinned);
      const unpinned = updated.filter((t) => !t.pinned);
      return { ...prev, tabs: [...pinned, ...unpinned] };
    });
  }, []);

  const reorderTabs = useCallback((orderedIds) => {
    setSession((prev) => {
      const map = new Map(prev.tabs.map((t) => [t.id, t]));
      const reordered = orderedIds.map((id) => map.get(id)).filter(Boolean);
      // Preserve any tabs not in orderedIds just in case
      for (const t of prev.tabs) {
        if (!reordered.some((r) => r.id === t.id)) reordered.push(t);
      }
      const pinned = reordered.filter((t) => t.pinned);
      const unpinned = reordered.filter((t) => !t.pinned);
      return { ...prev, tabs: [...pinned, ...unpinned] };
    });
  }, []);

  const toggleSplit = useCallback((id) => {
    setSession((prev) => {
      if (prev.splitTabId === id) {
        return { ...prev, splitTabId: null, focusedPane: "main" };
      }
      if (id === prev.activeTabId) {
        const other = prev.tabs.find((t) => t.id !== id);
        if (other) {
          return {
            ...prev,
            splitTabId: id,
            activeTabId: other.id,
            focusedPane: "split",
          };
        }
        const fresh = createTab();
        return {
          ...prev,
          tabs: [...prev.tabs, fresh],
          splitTabId: id,
          activeTabId: fresh.id,
          focusedPane: "main",
        };
      }
      return { ...prev, splitTabId: id, focusedPane: "split" };
    });
  }, []);

  const closeSplit = useCallback(() => {
    setSession((prev) => ({ ...prev, splitTabId: null, focusedPane: "main" }));
  }, []);

  const navigate = useCallback((rawUrl, mode = "push", explicitTabId = null, explicitTitle = "", options = {}) => {
    const url = normalizeInput(rawUrl);
    const resolvedTitle = explicitTitle || titleForUrl(url);
    const nextIsGame =
      url.startsWith("cinder://") || url === "about:blank"
        ? false
        : Boolean(options.isGame) || isGameUrl(url);
    setSession((prev) => {
      const targetId =
        explicitTabId ||
        (prev.focusedPane === "split" && prev.splitTabId ? prev.splitTabId : prev.activeTabId);

      return {
        ...prev,
        tabs: prev.tabs.map((t) => {
          if (t.id !== targetId) return t;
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
            frameUrl: url,
            title: resolvedTitle,
            favicon: getFavicon(url),
            isGame: nextIsGame,
            navStack,
            navIndex,
          };
        }),
      };
    });

    if (mode === "push") {
      recordHistory(url, resolvedTitle);
    }
  }, []);

  // Sync live URL and title from an iframe without mutating frameUrl (avoids reload loops)
  const syncTabFromFrame = useCallback((tabId, { url, title }) => {
    if (!tabId) return;

    if (url && url.startsWith("http") && lastRecordedUrlRef.current.get(tabId) !== url) {
      lastRecordedUrlRef.current.set(tabId, url);
      recordHistory(url, title && title.trim() ? title.trim() : titleForUrl(url));
    }

    setSession((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) => {
        if (t.id !== tabId) return t;
        const nextUrl = url && url.startsWith("http") ? url : t.url;
        const nextTitle = title && title.trim() ? title.trim() : titleForUrl(nextUrl);
        let navStack = t.navStack;
        let navIndex = t.navIndex;

        if (nextUrl !== t.url) {
          if (navIndex > 0 && navStack[navIndex - 1] === nextUrl) {
            navIndex = navIndex - 1;
          } else if (navIndex < navStack.length - 1 && navStack[navIndex + 1] === nextUrl) {
            navIndex = navIndex + 1;
          } else if (navStack[navIndex] !== nextUrl) {
            navStack = [...navStack.slice(0, navIndex + 1), nextUrl].slice(-40);
            navIndex = navStack.length - 1;
          }
        }

        if (nextUrl === t.url && nextTitle === t.title) return t;

        return {
          ...t,
          url: nextUrl,
          title: nextTitle,
          favicon: getFavicon(nextUrl),
          navStack,
          navIndex,
        };
      }),
    }));
  }, []);

  const goBack = useCallback(() => {
    if (!focusedTab || focusedTab.navIndex <= 0) return;
    navigate(focusedTab.navStack[focusedTab.navIndex - 1], "back", focusedTab.id);
  }, [focusedTab, navigate]);

  const goForward = useCallback(() => {
    if (!focusedTab || focusedTab.navIndex >= focusedTab.navStack.length - 1) return;
    navigate(focusedTab.navStack[focusedTab.navIndex + 1], "forward", focusedTab.id);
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
    closeSplit,
    navigate,
    syncTabFromFrame,
    goBack,
    goForward,
  };
}
