import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import wisp from "wisp-server-node";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";
import { epoxyPath } from "@mercuryworkshop/epoxy-transport";
import { libcurlPath } from "@mercuryworkshop/libcurl-transport";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 8080;

app.disable("x-powered-by");

// Lightweight in-memory sliding-window rate limiter
function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length) hits.set(key, recent);
      else hits.delete(key);
    }
  }, windowMs);
  cleanup.unref();

  return (key) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}

const suggestLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const wispUpgradeLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });

const allowedWispOrigins = new Set(
  String(process.env.WISP_ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function isOriginAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (allowedWispOrigins.has(origin)) return true;

  try {
    const originUrl = new URL(origin);
    const reqHost = req.headers.host;
    if (reqHost && originUrl.host === reqHost) return true;

    // Allow local dev proxy (e.g., Vite :5173 -> Express :8080)
    const reqHostname = reqHost ? reqHost.split(":")[0] : "";
    const isLocal = (h) => h === "localhost" || h === "127.0.0.1" || h === "[::1]";
    if (isLocal(originUrl.hostname) && isLocal(reqHostname)) return true;
  } catch {
    return false;
  }
  return false;
}

app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

// Proxy static assets (custom uv.config.js overrides the default)
const publicPath = path.resolve(__dirname, "../public");
app.get("/uv/uv.config.js", (_, res) => res.sendFile(path.join(publicPath, "uv.config.js")));
app.use("/uv/", express.static(uvPath));
app.use("/baremux/", express.static(baremuxPath));
app.use("/epoxy/", express.static(epoxyPath));
app.use("/libcurl/", express.static(libcurlPath));

// Prevent missing proxy assets from silently returning SPA index.html
app.use(["/uv", "/baremux", "/epoxy", "/libcurl"], (_, res) => {
  res.status(404).type("text/plain").send("Proxy asset not found");
});

// Live search suggestions
app.get("/api/search/suggest", async (req, res) => {
  if (!suggestLimiter(getClientIp(req))) {
    return res.status(429).json({ suggestions: [], error: "Rate limit exceeded" });
  }

  const q = String(req.query.q || "").trim().slice(0, 80);
  if (!q) return res.json({ suggestions: [] });

  try {
    const upstream = await fetch(
      `https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!upstream.ok) return res.json({ suggestions: [] });
    const data = await upstream.json();
    const list = Array.isArray(data?.[1]) ? data[1] : [];
    res.json({
      suggestions: list.slice(0, 10).map((label) => ({ type: "web", label })),
    });
  } catch {
    res.json({ suggestions: [] });
  }
});

app.use("/api", (_, res) => {
  res.status(404).json({ error: "Not found" });
});

// Serve built frontend
const distPath = path.resolve(__dirname, "../dist");
app.use(express.static(distPath));
app.get("*", (_, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

const server = http.createServer(app);

server.on("upgrade", (req, socket, head) => {
  let pathname = "";
  try {
    pathname = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`).pathname;
  } catch {
    socket.destroy();
    return;
  }

  // Only allow the exact /wisp/ endpoint (blocks raw /wisp/host:port wsproxy tunnels)
  if (pathname !== "/wisp/") {
    socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }

  if (!isOriginAllowed(req)) {
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }

  if (!wispUpgradeLimiter(getClientIp(req))) {
    socket.write("HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }

  wisp.routeRequest(req, socket, head);
});

server.listen(PORT, () => {
  console.log(`Cinder running at http://localhost:${PORT}`);
});
