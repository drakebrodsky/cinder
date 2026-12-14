import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CodeXml, Activity, HardDrive, X } from "lucide-react";

const VOID_TAGS = /^<(br|hr|img|input|meta|link|source|area|base|col|embed|wbr|param|track)\b/i;

function formatHtml(raw) {
  const html = raw.slice(0, 80000);
  let out = "";
  let depth = 0;
  let i = 0;

  while (i < html.length) {
    if (html[i] === "<") {
      // HTML comment
      if (html.startsWith("<!--", i)) {
        const end = html.indexOf("-->", i + 4);
        const comment = end === -1 ? html.slice(i) : html.slice(i, end + 3);
        out += `${out && !out.endsWith("\n") ? "\n" : ""}${"  ".repeat(depth)}${comment}`;
        i = end === -1 ? html.length : end + 3;
        continue;
      }

      const end = html.indexOf(">", i);
      if (end === -1) {
        out += html.slice(i);
        break;
      }
      const tag = html.slice(i, end + 1);
      const isClose = /^<\//.test(tag);
      const isDecl = /^<!/.test(tag);
      const isSelf = isDecl || /\/>$/.test(tag) || VOID_TAGS.test(tag);

      if (isClose) depth = Math.max(0, depth - 1);
      out += `${out && !out.endsWith("\n") ? "\n" : ""}${"  ".repeat(depth)}${tag}`;
      if (!isClose && !isSelf) depth += 1;
      i = end + 1;

      // Keep <script> and <style> raw bodies intact so `<` or `>` inside JS/CSS doesn't break formatting
      const rawTagMatch = !isClose && !isSelf ? tag.match(/^<(script|style)\b/i) : null;
      if (rawTagMatch) {
        const closeRe = new RegExp(`</${rawTagMatch[1]}\\s*>`, "i");
        const rest = html.slice(i);
        const match = closeRe.exec(rest);
        if (match) {
          const body = rest.slice(0, match.index).trim();
          if (body) out += `\n${"  ".repeat(depth)}${body.slice(0, 4000)}${body.length > 4000 ? "\n  /* ...trimmed */" : ""}`;
          depth = Math.max(0, depth - 1);
          out += `\n${"  ".repeat(depth)}${match[0]}`;
          i += match.index + match[0].length;
        }
      }
    } else {
      const next = html.indexOf("<", i);
      const text = (next === -1 ? html.slice(i) : html.slice(i, next)).replace(/\s+/g, " ").trim();
      if (text) out += `\n${"  ".repeat(depth)}${text}`;
      i = next === -1 ? html.length : next;
    }
  }
  return out.trim();
}

function readActiveFrameSource(frame) {
  try {
    if (!frame) return { source: "", note: "No active page frame found." };
    const doc = frame.contentDocument;
    if (!doc?.documentElement) {
      return { source: "", note: "Cross-origin frame — source cannot be read." };
    }
    const raw = doc.documentElement.outerHTML || "";
    return {
      source: formatHtml(raw),
      note: raw.length > 80000 ? "Source trimmed to 80 KB for display." : "Read-only active page source.",
    };
  } catch {
    return { source: "", note: "Unable to read this frame." };
  }
}

function getSpeedStats(frame) {
  let perf = window.performance;
  let scopeNote = "Cinder shell timing.";
  try {
    if (frame?.contentWindow?.performance) {
      perf = frame.contentWindow.performance;
      scopeNote = "Active proxied page timing.";
    }
  } catch {}

  const nav = perf.getEntriesByType("navigation")[0];
  const paints = perf.getEntriesByType("paint");
  const resources = perf.getEntriesByType("resource");
  const fcp = paints.find((p) => p.name === "first-contentful-paint");
  return {
    rows: [
      ["DOM ready", nav && nav.domContentLoadedEventEnd > 0 ? `${Math.round(nav.domContentLoadedEventEnd)} ms` : "—"],
      ["Load", nav && nav.loadEventEnd > 0 ? `${Math.round(nav.loadEventEnd)} ms` : "—"],
      ["TTFB", nav && nav.responseStart > 0 ? `${Math.round(nav.responseStart)} ms` : "—"],
      ["FCP", fcp ? `${Math.round(fcp.startTime)} ms` : "—"],
      ["Resources", String(resources.length)],
      ["Transfer", nav ? `${Math.round((nav.transferSize || 0) / 1024)} KB` : "—"],
    ],
    note: scopeNote,
  };
}

function getMemoryStats() {
  const mem = performance.memory;
  if (!mem) return { rows: [["Heap", "Unavailable"]], note: "Requires a Chromium-based browser." };
  const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
  return {
    rows: [
      ["Used heap", mb(mem.usedJSHeapSize)],
      ["Total heap", mb(mem.totalJSHeapSize)],
      ["Heap limit", mb(mem.jsHeapSizeLimit)],
      ["Usage", `${Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100)}%`],
    ],
    note: "Approximate JS heap for this window.",
  };
}

export default function InspectDrawer({ open, onClose, url, title, getActiveFrame }) {
  const [tab, setTab] = useState("source");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [speed, setSpeed] = useState({ rows: [], note: "" });
  const [memory, setMemory] = useState({ rows: [], note: "" });

  const isWeb = !!url && (url.startsWith("http://") || url.startsWith("https://"));

  useEffect(() => {
    if (!open) return;
    setTab("source");
    const frame = getActiveFrame?.() || null;
    if (!isWeb) {
      setSource("");
      setNote("Open a web page to inspect its source.");
    } else {
      const res = readActiveFrameSource(frame);
      setSource(res.source);
      setNote(res.note);
    }
    setSpeed(getSpeedStats(isWeb ? frame : null));
    setMemory(getMemoryStats());
  }, [open, url, isWeb, getActiveFrame]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[200] flex justify-end bg-black/50"
        >
          <motion.aside
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-[400px] flex flex-col bg-[#0a0a0a]/95 border-l border-white/10 backdrop-blur-xl shadow-2xl"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/[0.08]">
              <CodeXml size={15} className="text-white/80" />
              <div className="flex-1 min-w-0">
                <p className="font-cursive text-2xl leading-none text-white">inspect</p>
                <p className="text-[10px] text-white/45 truncate mt-0.5">{title || url || "Page"}</p>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white/70">
                <X size={14} />
              </button>
            </div>

            <div className="flex gap-1 px-3 py-2 border-b border-white/[0.06]">
              {[
                { id: "source", label: "Source", icon: CodeXml },
                { id: "speed", label: "Speed", icon: Activity },
                { id: "memory", label: "Memory", icon: HardDrive },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id);
                    const frame = getActiveFrame?.() || null;
                    if (t.id === "speed") setSpeed(getSpeedStats(isWeb ? frame : null));
                    if (t.id === "memory") setMemory(getMemoryStats());
                    if (t.id === "source" && isWeb) {
                      const res = readActiveFrameSource(frame);
                      setSource(res.source);
                      setNote(res.note);
                    }
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    tab === t.id ? "bg-white/10 text-white" : "text-white/50 hover:text-white/80"
                  }`}
                >
                  <t.icon size={12} /> {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 hub-scroll space-y-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/40 mb-1">Address</p>
                <p className="text-[11px] font-mono text-white/85 break-all">{url || "—"}</p>
              </div>

              {tab === "source" && (
                <>
                  {note && <p className="text-[11px] text-white/45">{note}</p>}
                  {source && (
                    <pre className="text-[10px] leading-relaxed p-3 rounded-xl font-mono whitespace-pre-wrap break-all bg-black/90 border border-white/[0.08] text-white/80">
                      {source}
                    </pre>
                  )}
                </>
              )}

              {tab === "speed" && (
                <div className="rounded-xl p-3 space-y-2 bg-black/90 border border-white/[0.08]">
                  {speed.rows.map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[12px]">
                      <span className="text-white/45">{k}</span>
                      <span className="font-mono text-white/90">{v}</span>
                    </div>
                  ))}
                  {speed.note && <p className="text-[11px] text-white/40 pt-1">{speed.note}</p>}
                </div>
              )}

              {tab === "memory" && (
                <div className="rounded-xl p-3 space-y-2 bg-black/90 border border-white/[0.08]">
                  {memory.rows.map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[12px]">
                      <span className="text-white/45">{k}</span>
                      <span className="font-mono text-white/90">{v}</span>
                    </div>
                  ))}
                  {memory.note && <p className="text-[11px] text-white/40 pt-1">{memory.note}</p>}
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
