let readyPromise = null;

export function initProxy() {
  if (readyPromise) return readyPromise;

  readyPromise = (async () => {
    if (!("serviceWorker" in navigator)) return false;

    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;

    if (window.BareMux?.BareMuxConnection) {
      const connection = new window.BareMux.BareMuxConnection("/baremux/worker.js");
      const wispUrl =
        (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/wisp/";
      if ((await connection.getTransport()) !== "/epoxy/index.mjs") {
        await connection.setTransport("/epoxy/index.mjs", [{ wisp: wispUrl }]);
      }
    }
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