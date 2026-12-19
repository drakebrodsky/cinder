import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import express from "express";
import wisp from "wisp-server-node";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";
import { epoxyPath } from "@mercuryworkshop/epoxy-transport";
import { libcurlPath } from "@mercuryworkshop/libcurl-transport";
import {
  HTML_DIR,
  ICONS_DIR,
  getFullCatalog,
  getFeaturedGames,
  saveFeaturedGames,
  upsertLibrary,
  deleteLibrary,
  addGameToLibrary,
  updateGameInLibrary,
  deleteGameFromLibrary,
  listHtmlFiles,
  readHtmlFile,
  writeHtmlFile,
  saveIconUpload,
  deleteHtmlFile,
  importIntoLibrary,
} from "./stores.js";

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

// Serve built-in static data (e.g., /data/games.json) directly from public/data
app.use("/data/", express.static(path.join(publicPath, "data")));

// Same-origin proxy for R2-hosted Seraph games & thumbnails (strips frame-blocking headers)
const R2_GAMES_ORIGIN = "https://games.drakebrodsky.dev";
const STRIPPED_R2_HEADERS = new Set([
  "x-frame-options",
  "content-security-policy",
  "content-security-policy-report-only",
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "strict-transport-security",
]);

app.use("/g", async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).type("text/plain").send("Method Not Allowed");
  }

  let targetUrl;
  try {
    const suffix = req.url.startsWith("/") ? req.url : `/${req.url}`;
    targetUrl = new URL(suffix, R2_GAMES_ORIGIN);
    if (targetUrl.origin !== R2_GAMES_ORIGIN) {
      return res.status(400).type("text/plain").send("Invalid path");
    }
  } catch {
    return res.status(400).type("text/plain").send("Invalid URL");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  req.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const upstreamHeaders = {};
    if (req.headers.range) upstreamHeaders.range = req.headers.range;
    if (req.headers["if-none-match"]) upstreamHeaders["if-none-match"] = req.headers["if-none-match"];
    if (req.headers["if-modified-since"]) upstreamHeaders["if-modified-since"] = req.headers["if-modified-since"];

    const upstream = await fetch(targetUrl.href, {
      method: req.method,
      headers: upstreamHeaders,
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    res.status(upstream.status);
    for (const [key, value] of upstream.headers.entries()) {
      if (STRIPPED_R2_HEADERS.has(key.toLowerCase())) continue;
      res.setHeader(key, value);
    }
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");

    if (req.method === "HEAD" || !upstream.body) {
      return res.end();
    }

    const nodeStream = Readable.fromWeb(upstream.body);
    nodeStream.on("error", () => {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    nodeStream.pipe(res);
  } catch (err) {
    clearTimeout(timeout);
    if (res.headersSent) return res.end();
    const status = err?.name === "AbortError" ? 504 : 502;
    res.status(status).type("text/plain").send("Failed to fetch game asset from R2");
  }
});

// Serve self-hosted HTML5 game files
app.use(
  "/stores/html/",
  express.static(HTML_DIR, {
    index: false,
    setHeaders: (res, filePath) => {
      if (filePath.toLowerCase().endsWith(".html")) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
      }
    },
  })
);
app.use("/stores/html", (_, res) => {
  res.status(404).type("text/plain").send("HTML game file not found");
});

// Serve uploaded game icons
app.use("/stores/icons/", express.static(ICONS_DIR, { index: false }));
app.use("/stores/icons", (_, res) => {
  res.status(404).type("text/plain").send("Icon not found");
});

// Admin authentication helpers (HMAC-SHA256 stateless token when CINDER_ADMIN_PASSWORD is set)
const ADMIN_PASSWORD = String(process.env.CINDER_ADMIN_PASSWORD || "");
const ADMIN_SECRET = crypto
  .createHash("sha256")
  .update(ADMIN_PASSWORD || crypto.randomBytes(32).toString("hex"))
  .digest();
const adminLoginLimiter = createRateLimiter({ windowMs: 60_000, max: 15 });

function isLoopbackIp(ip) {
  return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
}

function signAdminToken() {
  const payload = Buffer.from(
    JSON.stringify({ exp: Date.now() + 24 * 60 * 60 * 1000, nonce: crypto.randomBytes(8).toString("hex") })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", ADMIN_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || !ADMIN_PASSWORD) return false;
  const parts = String(token).split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", ADMIN_SECRET).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function isRequestAdmin(req) {
  if (ADMIN_PASSWORD) {
    const auth = String(req.headers.authorization || "");
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    return verifyAdminToken(token);
  }
  // When no password is set, allow localhost-only admin access for dev ergonomics
  const remote = req.socket?.remoteAddress || "";
  return isLoopbackIp(remote);
}

function requireAdmin(req, res, next) {
  if (isRequestAdmin(req)) return next();
  if (!ADMIN_PASSWORD) {
    return res.status(403).json({
      error: "Admin writes from non-local hosts require setting CINDER_ADMIN_PASSWORD.",
    });
  }
  return res.status(401).json({ error: "Admin authentication required." });
}

const adminJson = express.json({ limit: "20mb" });

// Public catalog endpoint
app.get("/api/stores", async (_, res) => {
  try {
    const catalog = await getFullCatalog();
    res.json(catalog);
  } catch (err) {
    res.status(500).json({ error: err?.message || "Failed to load stores" });
  }
});

app.get("/api/featured", async (_, res) => {
  try {
    const featured = await getFeaturedGames();
    res.json(featured);
  } catch (err) {
    res.status(500).json({ error: err?.message || "Failed to load featured games" });
  }
});

app.put("/api/admin/featured", requireAdmin, adminJson, async (req, res) => {
  try {
    const featured = await saveFeaturedGames(req.body || {});
    res.json({ ok: true, featured });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to save featured games" });
  }
});

// Admin auth & status endpoints
app.get("/api/admin/status", (req, res) => {
  const remote = req.socket?.remoteAddress || "";
  res.json({
    passwordConfigured: Boolean(ADMIN_PASSWORD),
    localDevMode: !ADMIN_PASSWORD && isLoopbackIp(remote),
    authenticated: isRequestAdmin(req),
  });
});

app.post("/api/admin/login", adminJson, (req, res) => {
  if (!adminLoginLimiter(getClientIp(req))) {
    return res.status(429).json({ error: "Too many login attempts. Try again in a minute." });
  }
  if (!ADMIN_PASSWORD) {
    if (isLoopbackIp(req.socket?.remoteAddress || "")) {
      return res.json({ ok: true, localDevMode: true, token: "" });
    }
    return res.status(403).json({ error: "Set CINDER_ADMIN_PASSWORD on the server to enable remote admin login." });
  }
  const supplied = String(req.body?.password || "");
  const a = Buffer.from(supplied);
  const b = Buffer.from(ADMIN_PASSWORD);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Invalid admin password." });
  }
  res.json({ ok: true, token: signAdminToken() });
});

// Admin library, game & HTML file CRUD
app.post("/api/admin/libraries", requireAdmin, adminJson, async (req, res) => {
  try {
    const library = await upsertLibrary(req.body || {});
    res.json({ ok: true, library });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to save library" });
  }
});

app.delete("/api/admin/libraries/:id", requireAdmin, async (req, res) => {
  try {
    await deleteLibrary(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to delete library" });
  }
});

app.post("/api/admin/games", requireAdmin, adminJson, async (req, res) => {
  try {
    const { libraryId, ...gameInput } = req.body || {};
    const game = await addGameToLibrary(libraryId || "cinder-html", gameInput);
    res.json({ ok: true, game });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to add game" });
  }
});

app.put("/api/admin/libraries/:libraryId/games/:gameId", requireAdmin, adminJson, async (req, res) => {
  try {
    const game = await updateGameInLibrary(req.params.libraryId, req.params.gameId, req.body || {});
    res.json({ ok: true, game });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to update game" });
  }
});

app.post("/api/admin/icons/upload", requireAdmin, adminJson, async (req, res) => {
  try {
    const result = await saveIconUpload(req.body?.filename, req.body?.dataUrl);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to upload icon" });
  }
});

app.get("/api/admin/html/:filename/content", requireAdmin, async (req, res) => {
  try {
    const data = await readHtmlFile(req.params.filename);
    res.json({ ok: true, ...data });
  } catch (err) {
    res.status(404).json({ error: err?.message || "HTML file not found" });
  }
});

app.delete("/api/admin/libraries/:libraryId/games/:gameId", requireAdmin, async (req, res) => {
  try {
    const deleteHtml = req.query.deleteHtml === "true";
    const removed = await deleteGameFromLibrary(req.params.libraryId, req.params.gameId, { deleteHtml });
    res.json({ ok: true, removed });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to delete game" });
  }
});

app.post("/api/admin/libraries/:libraryId/import", requireAdmin, adminJson, async (req, res) => {
  try {
    const result = await importIntoLibrary(req.params.libraryId, req.body || {});
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Import failed" });
  }
});

app.get("/api/admin/html", requireAdmin, async (_, res) => {
  try {
    const files = await listHtmlFiles();
    res.json({ files });
  } catch (err) {
    res.status(500).json({ error: err?.message || "Failed to list HTML files" });
  }
});

app.post("/api/admin/html/upload", requireAdmin, adminJson, async (req, res) => {
  try {
    const libraryId = req.body?.libraryId || "cinder-html";
    const files = Array.isArray(req.body?.files) ? req.body.files : [];
    if (files.length === 0) {
      return res.status(400).json({ error: "No HTML files provided." });
    }
    const added = [];
    for (const f of files.slice(0, 50)) {
      const written = await writeHtmlFile(f.filename || f.title || "game", f.html);
      const game = await addGameToLibrary(libraryId, {
        title: f.title || written.filename.replace(/\.html$/i, "").replace(/[-_]+/g, " "),
        url: written.url,
        category: f.category || "Arcade",
        description: f.description || "",
        cover: f.cover || "",
        launchMode: "html",
      });
      added.push({ file: written, game });
    }
    res.json({ ok: true, count: added.length, added });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to upload HTML files" });
  }
});

app.delete("/api/admin/html/:filename", requireAdmin, async (req, res) => {
  try {
    const removed = await deleteHtmlFile(req.params.filename);
    res.json({ ok: true, removed });
  } catch (err) {
    res.status(400).json({ error: err?.message || "Failed to delete HTML file" });
  }
});

// Real-time online presence tracking (deduplicated by clientId)
const presenceClients = new Map(); // clientId -> Set<res>
let peakOnline = 0;

function getPresenceSnapshot() {
  const online = presenceClients.size;
  if (online > peakOnline) peakOnline = online;
  return { online, peak: peakOnline };
}

function broadcastPresence() {
  const payload = `data: ${JSON.stringify(getPresenceSnapshot())}\n\n`;
  for (const sockets of presenceClients.values()) {
    for (const res of sockets) {
      try {
        res.write(payload);
      } catch {}
    }
  }
}

app.get("/api/presence", (_, res) => {
  res.json(getPresenceSnapshot());
});

app.get("/api/presence/stream", (req, res) => {
  const rawId = String(req.query.clientId || "").trim();
  const clientId =
    /^[a-zA-Z0-9_-]{6,64}$/.test(rawId) ? rawId : crypto.randomUUID();

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let group = presenceClients.get(clientId);
  const isNewClient = !group;
  if (!group) {
    group = new Set();
    presenceClients.set(clientId, group);
  }
  if (group.size < 10) {
    group.add(res);
  }

  // Always send current snapshot to the newly connected stream; broadcast if unique count changed
  if (isNewClient) {
    broadcastPresence();
  } else {
    res.write(`data: ${JSON.stringify(getPresenceSnapshot())}\n\n`);
  }

  const heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {}
  }, 25_000);
  heartbeat.unref?.();

  req.on("close", () => {
    clearInterval(heartbeat);
    const set = presenceClients.get(clientId);
    if (set) {
      set.delete(res);
      if (set.size === 0) {
        presenceClients.delete(clientId);
        broadcastPresence();
      }
    }
  });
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
