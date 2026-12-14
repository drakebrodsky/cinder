import { useState } from "react";
import { Puzzle, Plus, Trash2, Sparkles } from "lucide-react";
import { decodeProxyUrl } from "../proxy";

const STORAGE_KEY = "cinder-userscripts";

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getUserscripts() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function matchesUrlPattern(pattern, targetUrl) {
  const p = String(pattern || "*").trim();
  if (!p || p === "*") return true;
  if (!targetUrl) return false;
  if (p.includes("*")) {
    const escaped = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    try {
      return new RegExp(escaped, "i").test(targetUrl);
    } catch {
      return false;
    }
  }
  return targetUrl.toLowerCase().includes(p.toLowerCase());
}

export function injectUserscriptsIntoFrame(iframe, resolvedUrl = "") {
  if (!iframe) return;
  try {
    const doc = iframe.contentDocument;
    if (!doc) return;

    let liveUrl = resolvedUrl;
    if (!liveUrl && iframe.contentWindow?.location) {
      liveUrl = decodeProxyUrl(
        iframe.contentWindow.location.pathname +
          iframe.contentWindow.location.search +
          iframe.contentWindow.location.hash
      );
    }
    if (!liveUrl) {
      liveUrl = decodeProxyUrl(iframe.src) || iframe.src;
    }

    const scripts = getUserscripts().filter((s) => s.enabled);
    for (const s of scripts) {
      if (!matchesUrlPattern(s.match, liveUrl)) continue;
      const marker = `cinder-us-${s.id}`;
      if (doc.querySelector(`[data-cinder-userscript="${marker}"]`)) continue;

      if (s.css) {
        const style = doc.createElement("style");
        style.setAttribute("data-cinder-userscript", marker);
        style.textContent = s.css;
        (doc.head || doc.documentElement).appendChild(style);
      }
      if (s.js) {
        const script = doc.createElement("script");
        script.setAttribute("data-cinder-userscript", marker);
        script.textContent = `(() => { try {\n${s.js}\n} catch (e) { console.error("[Cinder userscript]", e); } })();`;
        (doc.body || doc.documentElement).appendChild(script);
      }
    }
  } catch {}
}

const PRESETS = [
  {
    name: "Force Dark Mode",
    match: "*",
    css: "html { filter: invert(0.92) hue-rotate(180deg) !important; background: #111 !important; } img, video, picture { filter: invert(1) hue-rotate(180deg) !important; }",
    js: "",
  },
  {
    name: "Minimal Scrollbars",
    match: "*",
    css: "::-webkit-scrollbar { width: 6px; height: 6px; } ::-webkit-scrollbar-thumb { background: rgba(128,128,128,0.4); border-radius: 99px; }",
    js: "",
  },
];

export default function ExtensionsPage() {
  const [scripts, setScripts] = useState(getUserscripts);
  const [name, setName] = useState("");
  const [match, setMatch] = useState("*");
  const [css, setCss] = useState("");
  const [js, setJs] = useState("");

  const save = (next) => {
    setScripts(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const addScript = (e) => {
    e.preventDefault();
    if (!name.trim() || (!css.trim() && !js.trim())) return;
    save([
      ...scripts,
      { id: makeId(), name: name.trim(), match: match.trim() || "*", css, js, enabled: true },
    ]);
    setName("");
    setMatch("*");
    setCss("");
    setJs("");
  };

  const addPreset = (preset) => {
    save([...scripts, { id: makeId(), ...preset, enabled: true }]);
  };

  return (
    <div className="absolute inset-0 overflow-y-auto hub-scroll p-6 sm:p-10">
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        <div>
          <h1 className="font-cursive text-5xl text-white leading-none">Userscripts &amp; Extensions</h1>
          <p className="text-xs text-white/50 mt-2">
            Inject custom CSS styles and JavaScript snippets into proxied pages on load.
          </p>
        </div>

        <section className="glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            <Sparkles size={14} style={{ color: "var(--theme-accent)" }} />
            <span>Quick Presets</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                onClick={() => addPreset(p)}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs text-white/85 flex items-center gap-1.5"
              >
                <Plus size={12} style={{ color: "var(--theme-accent)" }} /> {p.name}
              </button>
            ))}
          </div>
        </section>

        <form onSubmit={addScript} className="glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            <Puzzle size={14} style={{ color: "var(--theme-accent)" }} />
            <span>New Userscript</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Script name (e.g., Custom Theme)"
              required
              className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white outline-none"
            />
            <input
              value={match}
              onChange={(e) => setMatch(e.target.value)}
              placeholder="URL filter (*, github.com, *.example.com/*)"
              className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white font-mono outline-none"
            />
          </div>
          <textarea
            value={css}
            onChange={(e) => setCss(e.target.value)}
            placeholder="Custom CSS (optional)..."
            rows={2}
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white font-mono outline-none"
          />
          <textarea
            value={js}
            onChange={(e) => setJs(e.target.value)}
            placeholder="Custom JavaScript (optional)..."
            rows={3}
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white font-mono outline-none"
          />
          <button
            type="submit"
            style={{ backgroundColor: "var(--theme-accent)" }}
            className="px-4 py-2 rounded-xl text-black text-xs font-semibold hover:opacity-90"
          >
            Install Script
          </button>
        </form>

        <div className="space-y-2">
          {scripts.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3 rounded-xl glass-card">
              <input
                type="checkbox"
                checked={s.enabled}
                onChange={() =>
                  save(scripts.map((item) => (item.id === s.id ? { ...item, enabled: !item.enabled } : item)))
                }
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-white/90">{s.name}</div>
                <div className="text-[10px] font-mono text-white/45 truncate">Match: {s.match}</div>
              </div>
              <button
                onClick={() => save(scripts.filter((item) => item.id !== s.id))}
                className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/45 hover:text-red-300"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
