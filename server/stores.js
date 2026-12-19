import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STORES_DIR = path.resolve(__dirname, "../stores");
export const HTML_DIR = path.join(STORES_DIR, "html");
export const ICONS_DIR = path.join(STORES_DIR, "icons");
const SERAPH_CATALOG_FILE = path.resolve(__dirname, "../public/data/games.json");
const LIBRARIES_FILE = path.join(STORES_DIR, "libraries.json");
const FEATURED_FILE = path.join(STORES_DIR, "featured.json");

const ICON_EXT_MAP = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
};

const DEFAULT_FEATURED = {
  title: "Cinder's Choices",
  subtitle: "Hand-picked games featured on Cinder",
  items: [],
};

const SAFE_ID_RE = /^[a-z0-9][a-z0-9-_]{0,63}$/;

export function slugify(raw, fallback = "item") {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/\.html?$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return cleaned || `${fallback}-${crypto.randomBytes(3).toString("hex")}`;
}

export function assertSafeId(id, label = "ID") {
  const value = String(id || "").trim().toLowerCase();
  if (!SAFE_ID_RE.test(value)) {
    throw new Error(`Invalid ${label}: use lowercase letters, numbers, hyphens, or underscores.`);
  }
  return value;
}

function resolveInside(baseDir, filename) {
  const full = path.resolve(baseDir, filename);
  if (!full.startsWith(baseDir + path.sep)) {
    throw new Error("Path escapes store directory");
  }
  return full;
}

async function ensureDirs() {
  await fs.mkdir(STORES_DIR, { recursive: true });
  await fs.mkdir(HTML_DIR, { recursive: true });
  await fs.mkdir(ICONS_DIR, { recursive: true });
}

async function readJsonFile(filePath, fallback) {
  try {
    const text = await fs.readFile(filePath, "utf8");
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

async function writeJsonFile(filePath, data) {
  await ensureDirs();
  await fs.writeFile(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

export async function getLibraries() {
  await ensureDirs();
  const libs = await readJsonFile(LIBRARIES_FILE, []);
  return Array.isArray(libs) ? libs : [];
}

export async function getLibraryGames(libraryId) {
  const safeId = assertSafeId(libraryId, "library ID");
  const filePath = resolveInside(STORES_DIR, `${safeId}.json`);
  const games = await readJsonFile(filePath, []);
  return Array.isArray(games) ? games : [];
}

export async function saveLibraryGames(libraryId, games) {
  const safeId = assertSafeId(libraryId, "library ID");
  const filePath = resolveInside(STORES_DIR, `${safeId}.json`);
  await writeJsonFile(filePath, games);
}

export async function getFeaturedGames() {
  await ensureDirs();
  const data = await readJsonFile(FEATURED_FILE, DEFAULT_FEATURED);
  if (!data || typeof data !== "object") return { ...DEFAULT_FEATURED };
  return {
    title: String(data.title || DEFAULT_FEATURED.title).trim().slice(0, 60) || DEFAULT_FEATURED.title,
    subtitle: String(data.subtitle || "").trim().slice(0, 160),
    items: Array.isArray(data.items) ? data.items.filter((i) => i && i.id && i.url) : [],
  };
}

export async function saveFeaturedGames(input) {
  await ensureDirs();
  const title = String(input?.title || DEFAULT_FEATURED.title).trim().slice(0, 60) || DEFAULT_FEATURED.title;
  const subtitle = String(input?.subtitle || "").trim().slice(0, 160);
  const rawItems = Array.isArray(input?.items) ? input.items : [];

  const seen = new Set();
  const items = [];
  for (const item of rawItems.slice(0, 24)) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "").trim().slice(0, 100);
    const url = String(item.url || "").trim().slice(0, 600);
    const label = String(item.title || item.label || "").trim().slice(0, 80);
    if (!id || !url || !label || seen.has(id)) continue;
    // Allow only /g/, /stores/, http://, or https:// URLs
    if (
      !url.startsWith("/g/") &&
      !url.startsWith("/stores/") &&
      !url.startsWith("http://") &&
      !url.startsWith("https://")
    ) {
      continue;
    }
    seen.add(id);
    const cats = Array.isArray(item.categories)
      ? item.categories.map((c) => String(c).trim()).filter(Boolean).slice(0, 5)
      : item.category
        ? [String(item.category).trim()]
        : ["Arcade"];
    items.push({
      id,
      title: label,
      url,
      cover: String(item.cover || item.imageUrl || "").trim().slice(0, 600),
      category: cats[0] || "Arcade",
      categories: cats,
      libraryId: String(item.libraryId || "seraph").trim().slice(0, 64),
      libraryName: String(item.libraryName || "Featured").trim().slice(0, 60),
      badge: String(item.badge || "Choice").trim().slice(0, 24),
      accent: /^#[0-9a-fA-F]{3,8}$/.test(String(item.accent || "")) ? item.accent : "#fb923c",
      description: String(item.description || "").trim().slice(0, 240),
      launchMode: item.launchMode || (url.startsWith("/stores/html/") ? "html" : url.startsWith("/g/") ? "direct" : "proxy"),
    });
  }

  const next = { title, subtitle, items };
  await writeJsonFile(FEATURED_FILE, next);
  return next;
}

export async function getFullCatalog() {
  const libraries = await getLibraries();
  const featured = await getFeaturedGames();
  const enrichedLibraries = [];
  const allGames = [];

  for (const lib of libraries) {
    if (!lib?.id || !SAFE_ID_RE.test(lib.id)) continue;
    const games = await getLibraryGames(lib.id);
    enrichedLibraries.push({ ...lib, count: games.length });
    for (const g of games) {
      allGames.push({
        ...g,
        libraryId: lib.id,
        libraryName: lib.name,
        libraryAccent: lib.accent,
      });
    }
  }

  return { libraries: enrichedLibraries, games: allGames, featured };
}

export async function upsertLibrary(input) {
  const id = assertSafeId(input.id || slugify(input.name, "lib"), "library ID");
  const name = String(input.name || "").trim();
  if (!name) throw new Error("Library name is required.");

  const libraries = await getLibraries();
  const existingIdx = libraries.findIndex((l) => l.id === id);

  const entry = {
    id,
    name: name.slice(0, 60),
    description: String(input.description || "").trim().slice(0, 240),
    accent: /^#[0-9a-fA-F]{3,8}$/.test(String(input.accent || "")) ? input.accent : "#fb923c",
    badge: String(input.badge || (input.type === "html" ? "HTML" : "Library")).trim().slice(0, 20),
    type: input.type === "web" ? "web" : "html",
    sourceUrl: String(input.sourceUrl || "").trim().slice(0, 500),
    htmlBaseUrl: String(input.htmlBaseUrl || "").trim().slice(0, 500),
    coverBaseUrl: String(input.coverBaseUrl || "").trim().slice(0, 500),
  };

  if (existingIdx >= 0) {
    libraries[existingIdx] = { ...libraries[existingIdx], ...entry };
  } else {
    libraries.push(entry);
    // Ensure its store JSON file exists
    const filePath = resolveInside(STORES_DIR, `${id}.json`);
    try {
      await fs.access(filePath);
    } catch {
      await writeJsonFile(filePath, []);
    }
  }

  await writeJsonFile(LIBRARIES_FILE, libraries);
  return entry;
}

export async function deleteLibrary(libraryId) {
  const safeId = assertSafeId(libraryId, "library ID");
  const libraries = await getLibraries();
  const next = libraries.filter((l) => l.id !== safeId);
  if (next.length === libraries.length) {
    throw new Error("Library not found.");
  }
  await writeJsonFile(LIBRARIES_FILE, next);
  try {
    await fs.unlink(resolveInside(STORES_DIR, `${safeId}.json`));
  } catch {}
  return true;
}

export async function listHtmlFiles() {
  await ensureDirs();
  const entries = await fs.readdir(HTML_DIR, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".html")) continue;
    const full = resolveInside(HTML_DIR, entry.name);
    const stat = await fs.stat(full);
    files.push({
      filename: entry.name,
      url: `/stores/html/${entry.name}`,
      size: stat.size,
      updatedAt: stat.mtimeMs,
    });
  }
  files.sort((a, b) => b.updatedAt - a.updatedAt);
  return files;
}

export async function writeHtmlFile(slugOrFilename, htmlContent) {
  await ensureDirs();
  const content = String(htmlContent || "");
  if (!content.trim()) throw new Error("HTML content cannot be empty.");
  if (Buffer.byteLength(content, "utf8") > 15 * 1024 * 1024) {
    throw new Error("HTML file exceeds 15 MB limit.");
  }
  const slug = slugify(slugOrFilename, "game");
  const filename = `${slug}.html`;
  const target = resolveInside(HTML_DIR, filename);
  await fs.writeFile(target, content, "utf8");
  return { filename, url: `/stores/html/${filename}` };
}

export async function readHtmlFile(filename) {
  const safeName = path.basename(String(filename || ""));
  if (!/^[a-z0-9][a-z0-9-_]{0,63}\.html$/i.test(safeName)) {
    throw new Error("Invalid HTML filename.");
  }
  const target = resolveInside(HTML_DIR, safeName);
  const html = await fs.readFile(target, "utf8");
  return { filename: safeName, url: `/stores/html/${safeName}`, html };
}

export async function saveIconUpload(filename, dataUrl) {
  await ensureDirs();
  const match = String(dataUrl || "").match(/^data:(image\/[a-z0-9.+-]+);base64,([a-zA-Z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error("Invalid image data URL.");
  }
  const mime = match[1].toLowerCase();
  const ext = ICON_EXT_MAP[mime];
  if (!ext) {
    throw new Error("Unsupported icon format. Use PNG, JPG, WebP, GIF, SVG, or ICO.");
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error("Icon image exceeds 5 MB limit.");
  }
  const slug = slugify(String(filename || "icon").replace(/\.[^.]+$/, ""), "icon");
  const outName = `${slug}-${crypto.randomBytes(2).toString("hex")}${ext}`;
  const target = resolveInside(ICONS_DIR, outName);
  await fs.writeFile(target, buffer);
  return { filename: outName, url: `/stores/icons/${outName}` };
}

export async function deleteHtmlFile(filename) {
  const safeName = path.basename(String(filename || ""));
  if (!/^[a-z0-9][a-z0-9-_]{0,63}\.html$/i.test(safeName)) {
    throw new Error("Invalid HTML filename.");
  }
  const target = resolveInside(HTML_DIR, safeName);
  await fs.unlink(target);
  return safeName;
}

function normalizeGameUrl(rawUrl, htmlBaseUrl = "") {
  let u = String(rawUrl || "").trim();
  if (!u) return "";
  if (htmlBaseUrl) {
    const cleanBase = htmlBaseUrl.replace(/\/+$/, "");
    u = u.replace(/\{HTML_URL\}/gi, cleanBase);
    if (!u.startsWith("http://") && !u.startsWith("https://") && !u.startsWith("/stores/")) {
      u = `${cleanBase}/${u.replace(/^\/+/, "")}`;
    }
  }
  if (u.startsWith("/stores/html/") || u.startsWith("/g/")) return u;
  try {
    const parsed = new URL(u);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {}
  return "";
}

function normalizeCoverUrl(rawCover, coverBaseUrl = "") {
  let c = String(rawCover || "").trim();
  if (!c) return "";
  if (coverBaseUrl) {
    const cleanBase = coverBaseUrl.replace(/\/+$/, "");
    c = c.replace(/\{COVER_URL\}/gi, cleanBase);
    if (!c.startsWith("http://") && !c.startsWith("https://") && !c.startsWith("/")) {
      c = `${cleanBase}/${c.replace(/^\/+/, "")}`;
    }
  }
  if (c.startsWith("/")) return c;
  try {
    const parsed = new URL(c);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {}
  return "";
}

export async function addGameToLibrary(libraryId, input) {
  const safeLib = assertSafeId(libraryId, "library ID");
  const libraries = await getLibraries();
  const lib = libraries.find((l) => l.id === safeLib);
  if (!lib) throw new Error(`Library "${safeLib}" does not exist.`);

  let url = "";
  let launchMode = input.launchMode || "proxy";

  if (input.htmlContent && String(input.htmlContent).trim()) {
    const written = await writeHtmlFile(input.filename || input.title || "game", input.htmlContent);
    url = written.url;
    launchMode = "html";
  } else {
    url = normalizeGameUrl(input.url, lib.htmlBaseUrl);
    if (!url) throw new Error("A valid http(s):// URL, /stores/html/... path, or HTML file is required.");
    if (url.startsWith("/stores/html/")) launchMode = "html";
  }

  const title =
    String(input.title || "").trim() ||
    path.basename(url, ".html").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  const id = input.id && SAFE_ID_RE.test(String(input.id))
    ? String(input.id)
    : `${safeLib}-${slugify(title, "game")}-${crypto.randomBytes(2).toString("hex")}`;

  const cover = normalizeCoverUrl(input.cover, lib.coverBaseUrl);
  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
    : String(input.tags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6);

  const game = {
    id,
    title: title.slice(0, 80),
    url,
    cover,
    category: String(input.category || "Arcade").trim().slice(0, 32),
    description: String(input.description || "").trim().slice(0, 260) || `${title} in ${lib.name}`,
    accent: /^#[0-9a-fA-F]{3,8}$/.test(String(input.accent || "")) ? input.accent : lib.accent || "#fb923c",
    badge: String(input.badge || (launchMode === "html" ? "HTML5" : lib.badge || "Web")).trim().slice(0, 20),
    featured: Boolean(input.featured),
    launchMode,
    tags: tags.length ? tags : [launchMode === "html" ? "HTML" : "Web"],
  };

  const games = await getLibraryGames(safeLib);
  const existingIdx = games.findIndex((g) => g.id === game.id || g.url === game.url);
  if (existingIdx >= 0) {
    games[existingIdx] = { ...games[existingIdx], ...game, id: games[existingIdx].id };
  } else {
    games.unshift(game);
  }
  await saveLibraryGames(safeLib, games);
  return existingIdx >= 0 ? games[existingIdx] : game;
}

async function syncFeaturedItem(updated) {
  try {
    const featured = await getFeaturedGames();
    let changed = false;
    const nextItems = featured.items.map((item) => {
      if (item.id !== updated.id) return item;
      changed = true;
      return {
        ...item,
        title: updated.title || item.title,
        url: updated.url || item.url,
        cover: updated.cover !== undefined ? updated.cover : item.cover,
        category: updated.category || item.category,
        categories: updated.categories || item.categories,
        description: updated.description !== undefined ? updated.description : item.description,
        launchMode: updated.launchMode || item.launchMode,
      };
    });
    if (changed) {
      await saveFeaturedGames({ ...featured, items: nextItems });
    }
  } catch {}
}

export async function updateGameInLibrary(libraryId, gameId, input) {
  const libId = String(libraryId || "").trim().toLowerCase();
  const title = String(input.title || "").trim().slice(0, 80);
  const cover = input.cover !== undefined ? normalizeCoverUrl(input.cover) : undefined;
  const description = input.description !== undefined ? String(input.description).trim().slice(0, 260) : undefined;
  const category = input.category ? String(input.category).trim().slice(0, 32) : undefined;
  const hasHtml = typeof input.htmlContent === "string" && input.htmlContent.trim().length > 0;

  // Handle Seraph R2 catalog entries stored in public/data/games.json
  if (libId === "seraph") {
    const rawList = await readJsonFile(SERAPH_CATALOG_FILE, []);
    if (!Array.isArray(rawList)) throw new Error("Seraph catalog not found.");
    const slugId = String(gameId || "").replace(/^seraph-/, "");
    const idx = rawList.findIndex((g) => g.id === slugId || `seraph-${g.id}` === gameId);
    if (idx === -1) throw new Error("Seraph game not found.");

    const existing = rawList[idx];
    let nextUrl = existing.url;

    if (hasHtml) {
      const existingFile = existing.url?.startsWith("/stores/html/")
        ? path.basename(existing.url)
        : `seraph-${existing.id}`;
      const written = await writeHtmlFile(existingFile, input.htmlContent);
      nextUrl = written.url;
    } else if (input.url !== undefined && String(input.url).trim()) {
      const normalized = normalizeGameUrl(input.url);
      if (!normalized) throw new Error("Invalid game URL.");
      nextUrl = normalized;
    }

    const nextCategories = category
      ? [category, ...(Array.isArray(existing.categories) ? existing.categories.filter((c) => c.toLowerCase() !== category.toLowerCase()) : [])].slice(0, 5)
      : existing.categories;

    const updatedEntry = {
      ...existing,
      label: title || existing.label,
      url: nextUrl,
      imageUrl: cover !== undefined ? cover : existing.imageUrl,
      categories: nextCategories,
    };

    rawList[idx] = updatedEntry;
    await writeJsonFile(SERAPH_CATALOG_FILE, rawList);

    const normalizedResult = {
      id: `seraph-${updatedEntry.id}`,
      title: updatedEntry.label,
      url: updatedEntry.url,
      cover: updatedEntry.imageUrl || "",
      category: updatedEntry.categories?.[0] || "Arcade",
      categories: updatedEntry.categories || ["Arcade"],
      description: description !== undefined ? description : `${updatedEntry.label} — Seraph`,
      launchMode: updatedEntry.url.startsWith("/stores/html/") ? "html" : "direct",
      libraryId: "seraph",
      libraryName: "Seraph R2",
    };
    await syncFeaturedItem(normalizedResult);
    return normalizedResult;
  }

  // Standard library in stores/<libraryId>.json
  const safeLib = assertSafeId(libId, "library ID");
  const games = await getLibraryGames(safeLib);
  const idx = games.findIndex((g) => g.id === gameId);
  if (idx === -1) throw new Error("Game not found in library.");

  const existing = games[idx];
  let nextUrl = existing.url;
  let nextLaunchMode = input.launchMode || existing.launchMode || "proxy";

  if (hasHtml) {
    const targetSlug = existing.url?.startsWith("/stores/html/")
      ? path.basename(existing.url)
      : title || existing.title || existing.id;
    const written = await writeHtmlFile(targetSlug, input.htmlContent);
    nextUrl = written.url;
    nextLaunchMode = "html";
  } else if (input.url !== undefined && String(input.url).trim()) {
    const normalized = normalizeGameUrl(input.url);
    if (!normalized) throw new Error("Invalid game URL.");
    nextUrl = normalized;
    if (nextUrl.startsWith("/stores/html/")) nextLaunchMode = "html";
    else if (nextUrl.startsWith("/g/")) nextLaunchMode = "direct";
    else if (input.launchMode === "direct") nextLaunchMode = "direct";
    else nextLaunchMode = "proxy";
  }

  const updated = {
    ...existing,
    title: title || existing.title,
    url: nextUrl,
    cover: cover !== undefined ? cover : existing.cover,
    category: category || existing.category,
    categories: category ? [category] : existing.categories || [existing.category || "Arcade"],
    description: description !== undefined ? description : existing.description,
    launchMode: nextLaunchMode,
    badge: nextLaunchMode === "html" ? "HTML5" : nextLaunchMode === "direct" ? "Proxied" : existing.badge || "Web",
  };

  games[idx] = updated;
  await saveLibraryGames(safeLib, games);
  await syncFeaturedItem({ ...updated, libraryId: safeLib });
  return updated;
}

export async function deleteGameFromLibrary(libraryId, gameId, { deleteHtml = false } = {}) {
  const safeLib = assertSafeId(libraryId, "library ID");
  const games = await getLibraryGames(safeLib);
  const target = games.find((g) => g.id === gameId);
  if (!target) throw new Error("Game not found in library.");

  const next = games.filter((g) => g.id !== gameId);
  await saveLibraryGames(safeLib, next);

  if (deleteHtml && target.url?.startsWith("/stores/html/")) {
    const catalog = await getFullCatalog();
    const stillUsed = catalog.games.some((g) => g.url === target.url);
    if (!stillUsed) {
      try {
        await deleteHtmlFile(path.basename(target.url));
      } catch {}
    }
  }
  return target;
}

// Import external JSON manifest (supports standard JSON arrays and GN-Math / Truffled zones.json formats)
export async function importIntoLibrary(libraryId, { items, sourceUrl, htmlBaseUrl, coverBaseUrl, mode = "merge" }) {
  const safeLib = assertSafeId(libraryId, "library ID");
  const libraries = await getLibraries();
  const lib = libraries.find((l) => l.id === safeLib);
  if (!lib) throw new Error(`Library "${safeLib}" does not exist.`);

  const resolvedHtmlBase = String(htmlBaseUrl ?? lib.htmlBaseUrl ?? "").trim();
  const resolvedCoverBase = String(coverBaseUrl ?? lib.coverBaseUrl ?? "").trim();

  let rawList = items;
  if (!rawList && sourceUrl) {
    const parsedSource = new URL(String(sourceUrl).trim());
    if (parsedSource.protocol !== "http:" && parsedSource.protocol !== "https:") {
      throw new Error("Source URL must use http:// or https://");
    }
    const res = await fetch(parsedSource.href, {
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: "application/json, text/plain, */*" },
    });
    if (!res.ok) throw new Error(`Failed to fetch manifest (HTTP ${res.status})`);
    rawList = await res.json();
  }

  if (rawList && !Array.isArray(rawList)) {
    rawList = rawList.games || rawList.zones || rawList.items || [];
  }
  if (!Array.isArray(rawList)) {
    throw new Error("Manifest must be a JSON array (or object with games/zones/items array).");
  }

  const imported = [];
  for (const item of rawList.slice(0, 1500)) {
    if (!item || typeof item !== "object") continue;
    const title = String(item.title || item.name || "").trim();
    const rawUrl = item.url || item.file || item.href || item.link || "";
    const url = normalizeGameUrl(rawUrl, resolvedHtmlBase);
    if (!title || !url) continue;

    // Skip non-game placeholders (e.g., GN-Math id -1 comments/suggestions)
    if (item.id === -1 || /suggest|comment|discord/i.test(title) && !url.endsWith(".html")) {
      continue;
    }

    const cover = normalizeCoverUrl(item.cover || item.image || item.icon || item.thumbnail || "", resolvedCoverBase);
    const category =
      String(
        item.category ||
          item.genre ||
          (Array.isArray(item.special) && item.special[0]) ||
          (Array.isArray(item.tags) && item.tags[0]) ||
          "Arcade"
      )
        .trim()
        .slice(0, 32) || "Arcade";

    const launchMode = url.startsWith("/stores/html/")
      ? "html"
      : item.launchMode === "direct"
        ? "direct"
        : "proxy";

    imported.push({
      id: `${safeLib}-${slugify(item.id != null ? `${item.id}-${title}` : title, "game")}`,
      title: title.slice(0, 80),
      url,
      cover,
      category: category.charAt(0).toUpperCase() + category.slice(1),
      description: String(item.description || item.desc || item.author || `${title} • ${lib.name}`).slice(0, 260),
      accent: /^#[0-9a-fA-F]{3,8}$/.test(String(item.accent || "")) ? item.accent : lib.accent || "#fb923c",
      badge: url.endsWith(".html") ? "HTML5" : lib.badge || "Web",
      featured: Boolean(item.featured),
      launchMode,
      tags: Array.isArray(item.tags)
        ? item.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
        : [lib.name],
    });
  }

  let finalList = imported;
  if (mode === "merge") {
    const existing = await getLibraryGames(safeLib);
    const seenUrls = new Set(existing.map((g) => g.url));
    const uniqueNew = imported.filter((g) => !seenUrls.has(g.url));
    finalList = [...existing, ...uniqueNew];
  }

  await saveLibraryGames(safeLib, finalList);

  // Persist source/base URLs on the library if provided
  if (sourceUrl || htmlBaseUrl !== undefined || coverBaseUrl !== undefined) {
    await upsertLibrary({
      ...lib,
      sourceUrl: sourceUrl || lib.sourceUrl,
      htmlBaseUrl: resolvedHtmlBase,
      coverBaseUrl: resolvedCoverBase,
    });
  }

  return { importedCount: imported.length, totalCount: finalList.length };
}
