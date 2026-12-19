let connection = null;

export function getDefaultWispUrl() {
  return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/wisp/";
}

export function normalizeWispUrl(raw) {
  let value = String(raw || "").trim();
  if (!value) return getDefaultWispUrl();

  if (value.startsWith("http://")) value = "ws://" + value.slice(7);
  else if (value.startsWith("https://")) value = "wss://" + value.slice(8);
  else if (!value.startsWith("ws://") && !value.startsWith("wss://")) {
    value = (location.protocol === "https:" ? "wss://" : "ws://") + value;
  }

  const parsed = new URL(value);
  if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:") {
    throw new Error("Wisp URL must use ws:// or wss://");
  }
  if (!parsed.pathname.endsWith("/")) {
    parsed.pathname += "/";
  }
  return parsed.toString();
}

export function getProxyConfig() {
  const savedWisp = localStorage.getItem("cinder-wisp-url") || "";
  let wispUrl = getDefaultWispUrl();
  if (savedWisp) {
    try {
      wispUrl = normalizeWispUrl(savedWisp);
    } catch {
      wispUrl = getDefaultWispUrl();
    }
  }
  return {
    wispUrl,
    transport: localStorage.getItem("cinder-transport") || "epoxy",
  };
}

export async function applyProxyTransport() {
  if (!window.BareMux?.BareMuxConnection) {
    return { ok: false, error: "BareMux script did not load." };
  }
  try {
    if (!connection) {
      connection = new window.BareMux.BareMuxConnection("/baremux/worker.js");
    }
    const { wispUrl, transport } = getProxyConfig();
    const transportPath = transport === "libcurl" ? "/libcurl/index.mjs" : "/epoxy/index.mjs";
    await connection.setTransport(transportPath, [{ wisp: wispUrl }]);
    return { ok: true, error: "" };
  } catch (err) {
    console.warn("Transport setup failed:", err);
    return { ok: false, error: err?.message || "Failed to initialize proxy transport." };
  }
}

let readyPromise = null;

export function initProxy({ force = false } = {}) {
  if (force) readyPromise = null;
  if (readyPromise) return readyPromise;

  readyPromise = (async () => {
    if (!("serviceWorker" in navigator)) {
      return { ok: false, error: "Service Workers are not supported in this browser or context (requires HTTPS or localhost)." };
    }
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    const res = await applyProxyTransport();
    if (!res.ok) {
      readyPromise = null;
      return res;
    }
    return { ok: true, error: "" };
  })().catch((err) => {
    console.warn("Proxy init failed:", err);
    readyPromise = null;
    return { ok: false, error: err?.message || "Proxy initialization failed." };
  });

  return readyPromise;
}

export async function reloadProxy() {
  return await initProxy({ force: true });
}

export const DIRECT_R2_PREFIX = "https://games.drakebrodsky.dev";

export function toDirectGameUrl(url) {
  if (!url || typeof url !== "string") return url;
  if (url.startsWith(`${DIRECT_R2_PREFIX}/`)) {
    return "/g" + url.slice(DIRECT_R2_PREFIX.length);
  }
  if (url === DIRECT_R2_PREFIX) {
    return "/g/";
  }
  return url;
}

export function isDirectUrl(url) {
  if (!url || typeof url !== "string") return false;
  return (
    url.startsWith("/g/") ||
    url === "/g" ||
    url.startsWith("/stores/") ||
    url.startsWith(DIRECT_R2_PREFIX)
  );
}

export function encodeProxyUrl(url) {
  if (!url || url.startsWith("cinder://") || url === "about:blank") {
    return url;
  }
  if (isDirectUrl(url)) {
    return toDirectGameUrl(url);
  }
  if (window.__uv$config?.encodeUrl) {
    return window.__uv$config.prefix + window.__uv$config.encodeUrl(url);
  }
  return url;
}

export function decodeProxyUrl(proxied) {
  if (!proxied || !window.__uv$config?.decodeUrl) return "";
  try {
    const prefix = window.__uv$config.prefix || "/service/";
    let pathname = proxied;
    if (proxied.startsWith("http://") || proxied.startsWith("https://")) {
      const parsed = new URL(proxied);
      pathname = parsed.pathname + parsed.search + parsed.hash;
    }
    const idx = pathname.indexOf(prefix);
    if (idx === -1) return "";
    const encoded = pathname.slice(idx + prefix.length);
    if (!encoded) return "";
    return window.__uv$config.decodeUrl(encoded);
  } catch {
    return "";
  }
}
