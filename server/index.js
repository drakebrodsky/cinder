import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import wisp from "wisp-server-node";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";
import { epoxyPath } from "@mercuryworkshop/epoxy-transport";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8080;

app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  next();
});

// Proxy static assets (custom uv.config.js overrides the default)
const publicPath = path.resolve(__dirname, "../public");
app.get("/uv/uv.config.js", (_, res) => res.sendFile(path.join(publicPath, "uv.config.js")));
app.use("/uv/", express.static(uvPath));
app.use("/baremux/", express.static(baremuxPath));
app.use("/epoxy/", express.static(epoxyPath));

// Live search suggestions
app.get("/api/search/suggest", async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 80);
  if (!q) return res.json({ suggestions: [] });

  try {
    const upstream = await fetch(
      `https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`
    );
    const data = await upstream.json();
    const list = Array.isArray(data?.[1]) ? data[1] : [];
    res.json({
      suggestions: list.slice(0, 10).map((label) => ({ type: "web", label })),
    });
  } catch {
    res.json({ suggestions: [] });
  }
});

// Serve built frontend
const distPath = path.resolve(__dirname, "../dist");
app.use(express.static(distPath));
app.get("*", (_, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

const server = http.createServer(app);

server.on("upgrade", (req, socket, head) => {
  if (req.url?.startsWith("/wisp/")) {
    wisp.routeRequest(req, socket, head);
  } else {
    socket.destroy();
  }
});

server.listen(PORT, () => {
  console.log(`Cinder running at http://localhost:${PORT}`);
});