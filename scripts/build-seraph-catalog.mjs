import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const GAMES_DIR = "C:/Users/FaZeG/Documents/seraph-tmp/games";
const THUMBNAILS_DIR = "C:/Users/FaZeG/Documents/seraph-tmp/images/thumbnails";
const BASE_URL = "https://games.drakebrodsky.dev";
const OUTPUT_FILE = path.join(REPO_ROOT, "public", "data", "games.json");

const COLLECTION_CANDIDATES = [
  path.join(REPO_ROOT, "collection.json"),
  path.join(REPO_ROOT, "public", "data", "collection.json"),
  path.join(REPO_ROOT, "stores", "collection.json"),
  "C:/Users/FaZeG/Documents/seraph-tmp/collection.json",
];

function stripZeroWidth(str) {
  return String(str || "").replace(/\u200b/g, "").trim();
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

function slugToTitleCase(slug) {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])([A-Z0-9])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

async function loadCollectionMap() {
  const map = new Map();
  for (const candidate of COLLECTION_CANDIDATES) {
    try {
      const raw = await fs.readFile(candidate, "utf8");
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed.games || parsed.items || parsed.collection || [];
      if (!Array.isArray(list)) continue;

      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const rawUrl = String(item.url || item.href || item.path || "");
        const match = rawUrl.match(/\/seraph-games\/([^/]+)\/?/i);
        if (!match) continue;
        const slug = match[1].toLowerCase();
        const label = stripZeroWidth(item.label || item.title || item.name || "");
        const rawCats = Array.isArray(item.categories)
          ? item.categories
          : item.category
            ? [item.category]
            : [];
        const categories = rawCats
          .map((c) => stripZeroWidth(c))
          .filter(Boolean);
        map.set(slug, { label, categories });
      }
      if (map.size > 0) {
        console.log(`Loaded ${map.size} entries from ${candidate}`);
        return map;
      }
    } catch {
      // Candidate doesn't exist or isn't valid JSON; continue
    }
  }
  return map;
}

function extractTitleFromHtml(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return "";
  let title = decodeHtmlEntities(stripZeroWidth(m[1]).replace(/\s+/g, " "));
  title = title.replace(/\s*[|\-–—]\s*seraph.*$/i, "").trim();
  if (!title || /^seraph$/i.test(title) || /^index$/i.test(title) || /^game$/i.test(title)) {
    return "";
  }
  return title;
}

function inferCategories(slug, label, html) {
  const cats = new Set();
  const text = `${slug} ${label}`.toLowerCase();

  // Platform / engine signals from Seraph game index.html
  const ejsMatch = html.match(/EJS_core\s*=\s*["']([^"']+)["']/i);
  if (ejsMatch) {
    cats.add("Retro");
  }
  if (/ruffle|\.swf\b/i.test(html)) {
    cats.add("Flash");
  }
  if (/UnityLoader|createUnityInstance|WebGL/i.test(html)) {
    cats.add("3D");
  }

  // Genre signals from title & slug
  if (/(shooter|gun|sniper|doom|quake|zomb|war|battle|fight|combat|brawl|strike|tank|superhot|krunker|1v1|rooftop|fps|contra|turok|ninja)/i.test(text)) {
    cats.add("Action");
  }
  if (/(mario|sonic|vex|celeste|kirby|metroid|castlevania|donkey|yoshi|wario|megaman|dadish|ovo|meatboy|fancy|jump|run|climb|cave|cactus|papa|fireboy|redball|bobtherobber)/i.test(text)) {
    cats.add("Platformer");
  }
  if (/(soccer|basket|boxing|tennis|golf|volley|football|baseball|hockey|skate|snow|bike|moto|racing|race|drift|kart|car|drive|tunnel|slope|subway|temple|sprinter|surf|park)/i.test(text)) {
    cats.add("Sports & Racing");
  }
  if (/(2048|chess|sudoku|wordle|bloxors|solitaire|puzzle|connect|minesweeper|cuttherope|portal|tetris|quiz|alchemy|thereisnogame|onlylevel|waterworks|chisel|icebreaker|factory|cellmachine)/i.test(text)) {
    cats.add("Puzzle");
  }
  if (/(clicker|idle|miner|tycoon|craft|sandbox|sims|townscaper|cookie|capitalist|pizzeria|burger|hotel|shop|empire|sortthecourt|fishing|bitlife|animalcrossing|harvest)/i.test(text)) {
    cats.add("Idle & Sim");
  }
  if (/(strategy|tower|btd|bloons|defense|defend|advancewars|tactics|chess|territorial|stateio|kingdom|ageofwar|stickwar|pandemic|pokemon|chrono|earthbound|finalfantasy|rpg|zelda|aceattorney)/i.test(text)) {
    cats.add("Strategy & RPG");
  }
  if (/(io\b|random|2player|1on1|1v1|amongus|bros|multi|tubejumpers|thumbfighter|getaway)/i.test(text)) {
    cats.add("Multiplayer");
  }

  if (cats.size === 0) {
    cats.add("Arcade");
  }
  return Array.from(cats);
}

async function buildCatalog() {
  const collectionMap = await loadCollectionMap();

  // Index thumbnails by lowercase stem (ignoring extension)
  const thumbMap = new Map();
  const thumbEntries = await fs.readdir(THUMBNAILS_DIR, { withFileTypes: true });
  for (const entry of thumbEntries) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const ext = path.extname(entry.name);
    const stem = path.basename(entry.name, ext).toLowerCase();
    if (!thumbMap.has(stem)) {
      thumbMap.set(stem, entry.name);
    }
  }

  const gameEntries = await fs.readdir(GAMES_DIR, { withFileTypes: true });
  const catalog = [];
  let matchedThumbs = 0;

  for (const entry of gameEntries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const slug = entry.name;
    const indexPath = path.join(GAMES_DIR, slug, "index.html");

    let html = "";
    try {
      html = await fs.readFile(indexPath, "utf8");
    } catch {
      // Skip subdirectories without index.html
      continue;
    }

    const thumbFilename = thumbMap.get(slug.toLowerCase()) || "";
    if (thumbFilename) matchedThumbs++;

    const imageUrl = thumbFilename
      ? `${BASE_URL}/images/thumbnails/${encodeURIComponent(thumbFilename)}`
      : "";
    const url = `${BASE_URL}/games/${encodeURIComponent(slug)}/index.html`;

    const col = collectionMap.get(slug.toLowerCase());
    const label =
      (col?.label && stripZeroWidth(col.label)) ||
      extractTitleFromHtml(html) ||
      slugToTitleCase(slug);

    const categories =
      col?.categories && col.categories.length > 0
        ? col.categories
        : inferCategories(slug, label, html);

    catalog.push({
      id: slug,
      label,
      url,
      imageUrl,
      categories,
    });
  }

  catalog.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));

  await fs.mkdir(path.dirname(OUTPUT_FILE), { recursive: true });
  await fs.writeFile(OUTPUT_FILE, JSON.stringify(catalog, null, 2) + "\n", "utf8");

  const uniqueCategories = new Set(catalog.flatMap((g) => g.categories));
  console.log(`Generated ${OUTPUT_FILE}`);
  console.log(`Total games: ${catalog.length}`);
  console.log(`Matched thumbnails: ${matchedThumbs} / ${catalog.length}`);
  console.log(`Categories (${uniqueCategories.size}): ${Array.from(uniqueCategories).sort().join(", ")}`);
}

buildCatalog().catch((err) => {
  console.error("Failed to build Seraph catalog:", err);
  process.exit(1);
});
