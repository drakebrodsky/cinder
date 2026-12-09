let connection = null;

export function getDefaultWispUrl() {
  return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/wisp/";
}

export function getProxyConfig() {
  return {
    wispUrl: localStorage.getItem("cinder-wisp-url") || getDefaultWispUrl(),
    transport: localStorage.getItem("cinder-transport") || "epoxy",
  };
}

export async function applyProxyTransport() {
  if (!window.BareMux?.BareMuxConnection) return false;
  if (!connection) {
    connection = new window.BareMux.BareMuxConnection("/baremux/worker.js");
  }
  const { wispUrl, transport } = getProxyConfig();
  const transportPath = transport === "libcurl" ? "/libcurl/index.mjs" : "/epoxy/index.mjs";
  await connection.setTransport(transportPath, [{ wisp: wispUrl }]);
  return true;
}

export async function reloadProxy() {
  const ready = await initProxy();
  if (!ready) return false;
  return await applyProxyTransport();
}

let readyPromise = null;

export function initProxy() {
  if (readyPromise) return readyPromise;

  readyPromise = (async () => {
    if (!("serviceWorker" in navigator)) return false;
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    await applyProxyTransport();
    return true;
  })().catch((err) => {
    console.warn("Proxy init failed:", err);
    return false;
  });

  return readyPromise;
}

export function encodeProxyUrl(url) {
  if (!url || url.startsWith("cinder://") || url === "about:blank") return url;
  if (window.__uv$config?.encodeUrl) {
    return window.__uv$config.prefix + window.__uv$config.encodeUrl(url);
  }
  return url;
}