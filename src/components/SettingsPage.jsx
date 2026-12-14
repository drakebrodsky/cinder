import { useState } from "react";
import { motion } from "framer-motion";
import { Palette, Sliders, Image as ImageIcon, RotateCcw, Check, Network } from "lucide-react";
import { THEMES, getActiveTheme, applyThemeToDom } from "../themes";
import { getDefaultWispUrl, normalizeWispUrl, applyProxyTransport } from "../proxy";

const EASE = [0.22, 1, 0.36, 1];

function emitUpdate() {
  applyThemeToDom();
  window.dispatchEvent(new CustomEvent("cinder-settings-updated"));
}

function Toggle({ label, desc, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
      <div>
        <div className="text-sm font-medium text-white/90">{label}</div>
        {desc && <div className="text-xs text-white/45 mt-0.5">{desc}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${checked ? "" : "bg-white/15"}`}
        style={{ backgroundColor: checked ? "var(--theme-accent)" : undefined }}
      >
        <motion.span
          animate={{ x: checked ? 20 : 2 }}
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className="block w-3.5 h-3.5 rounded-full bg-black"
        />
      </button>
    </label>
  );
}

export default function SettingsPage() {
  const [theme, setTheme] = useState(getActiveTheme);
  const [engine, setEngine] = useState(() => localStorage.getItem("searchEngine") || "ddg");
  const [https, setHttps] = useState(() => localStorage.getItem("preferHttps") === "true");
  const [trackers, setTrackers] = useState(() => localStorage.getItem("stripTrackers") === "true");
  const [horiz, setHoriz] = useState(() => localStorage.getItem("horizontalTabs") === "true");
  const [hud, setHud] = useState(() => localStorage.getItem("debugHud") === "true");
  const [restore, setRestore] = useState(() => localStorage.getItem("cinder-restore-session") !== "false");
  const [wispUrl, setWispUrl] = useState(() => localStorage.getItem("cinder-wisp-url") || "");
  const [transport, setTransport] = useState(() => localStorage.getItem("cinder-transport") || "epoxy");
  const [proxyStatus, setProxyStatus] = useState({ text: "", error: false });

  const selectPreset = (id) => {
    localStorage.setItem("cinder-theme", id);
    localStorage.removeItem("cinder-accent");
    localStorage.removeItem("cinder-bg");
    emitUpdate();
    setTheme(getActiveTheme());
  };

  const updateKey = (key, val) => {
    if (val === "" || val === null) localStorage.removeItem(key);
    else localStorage.setItem(key, String(val));
    emitUpdate();
    setTheme(getActiveTheme());
  };

  const saveNetwork = async () => {
    const trimmed = wispUrl.trim();
    if (trimmed) {
      try {
        const normalized = normalizeWispUrl(trimmed);
        localStorage.setItem("cinder-wisp-url", normalized);
        setWispUrl(normalized);
      } catch (err) {
        setProxyStatus({ text: err?.message || "Invalid Wisp URL", error: true });
        return;
      }
    } else {
      localStorage.removeItem("cinder-wisp-url");
    }
    localStorage.setItem("cinder-transport", transport);
    const res = await applyProxyTransport();
    setProxyStatus(
      res.ok
        ? { text: "Transport updated", error: false }
        : { text: res.error || "Saved (reload to apply)", error: true }
    );
    setTimeout(() => setProxyStatus({ text: "", error: false }), 3000);
  };

  const resetAppearance = () => {
    [
      "cinder-theme", "cinder-accent", "cinder-bg", "cinder-wallpaper",
      "cinder-wallpaper-dim", "cinder-grid", "cinder-edge-glow", "cinder-aurora", "cinder-blur",
    ].forEach((k) => localStorage.removeItem(k));
    emitUpdate();
    setTheme(getActiveTheme());
  };

  return (
    <div className="absolute inset-0 overflow-y-auto hub-scroll p-6 sm:p-10">
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="flex items-end justify-between"
        >
          <div>
            <h1 className="font-cursive text-5xl text-white leading-none">Appearance &amp; Settings</h1>
            <p className="text-xs text-white/50 mt-2">Customize Cinder's glassmorphic palette, wallpaper, and proxy transport.</p>
          </div>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={resetAppearance}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-white/70 hover:text-white glass-card"
          >
            <RotateCcw size={12} /> Reset Theme
          </motion.button>
        </motion.div>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05, ease: EASE }}
          className="glass-card rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            <Palette size={14} style={{ color: theme.accent }} />
            <span>Theme Presets</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {THEMES.map((preset) => {
              const active = theme.id === preset.id && !localStorage.getItem("cinder-bg");
              return (
                <motion.button
                  key={preset.id}
                  whileHover={{ y: -3, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => selectPreset(preset.id)}
                  className="group relative flex flex-col text-left rounded-xl p-2.5 transition-colors"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: active ? `1.5px solid ${preset.accent}` : "1px solid rgba(255,255,255,0.09)",
                  }}
                >
                  <div
                    className="w-full h-12 rounded-lg mb-2 relative overflow-hidden flex items-end p-2"
                    style={{ backgroundColor: preset.bg, backgroundImage: preset.gradient }}
                  >
                    <span className="w-4 h-4 rounded-full border border-white/20 shadow" style={{ backgroundColor: preset.accent }} />
                    {active && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 500, damping: 25 }}
                        className="ml-auto w-5 h-5 rounded-full flex items-center justify-center text-black"
                        style={{ backgroundColor: preset.accent }}
                      >
                        <Check size={11} strokeWidth={3} />
                      </motion.span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-white/90">{preset.name}</div>
                  <div className="text-[10px] text-white/45 line-clamp-1 mt-0.5">{preset.desc}</div>
                </motion.button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.07]">
            <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] cursor-pointer">
              <span className="text-xs text-white/75">Accent Color</span>
              <input type="color" value={theme.accent} onChange={(e) => updateKey("cinder-accent", e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent border-0" />
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] cursor-pointer">
              <span className="text-xs text-white/75">Base Color</span>
              <input type="color" value={theme.bg} onChange={(e) => updateKey("cinder-bg", e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent border-0" />
            </label>
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08]">
              <span className="text-xs text-white/75">Glass Blur</span>
              <select value={theme.blur} onChange={(e) => updateKey("cinder-blur", e.target.value)} className="bg-transparent text-xs text-white font-medium outline-none cursor-pointer">
                <option value="minimal" className="bg-zinc-950">Minimal</option>
                <option value="balanced" className="bg-zinc-950">Balanced</option>
                <option value="heavy" className="bg-zinc-950">Heavy</option>
              </select>
            </div>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1, ease: EASE }}
          className="glass-card rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            <ImageIcon size={14} style={{ color: theme.accent }} />
            <span>Wallpaper &amp; Motion</span>
          </div>

          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                value={theme.wallpaper}
                onChange={(e) => updateKey("cinder-wallpaper", e.target.value)}
                placeholder="Paste custom wallpaper image URL (https://...)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-white/35 outline-none focus:border-white/25"
              />
              {theme.wallpaper && (
                <button onClick={() => updateKey("cinder-wallpaper", "")} className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white/80">
                  Clear
                </button>
              )}
            </div>
            {theme.wallpaper && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-white/60">Wallpaper Dimming</span>
                <input type="range" min={15} max={85} value={theme.wallpaperDim} onChange={(e) => updateKey("cinder-wallpaper-dim", e.target.value)} className="flex-1 accent-white" />
                <span className="text-xs font-mono text-white/70 w-9 text-right">{theme.wallpaperDim}%</span>
              </div>
            )}
          </div>

          <div className="divide-y divide-white/[0.06]">
            <Toggle label="Ambient Aurora Glow" desc="Slow-drifting theme-tinted glow orbs behind the glass UI" checked={theme.ambientAurora} onChange={(v) => updateKey("cinder-aurora", v)} />
            <Toggle label="Start Hub Architectural Grid" desc="Subtle 50px geometric grid overlay on new tabs" checked={theme.showGrid} onChange={(v) => updateKey("cinder-grid", v)} />
            <Toggle label="Search Bar Conic Edge Sweep" desc="Periodic accent light sweep around the Start Hub search pill" checked={theme.edgeGlow} onChange={(v) => updateKey("cinder-edge-glow", v)} />
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.14, ease: EASE }}
          className="glass-card rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              <Network size={14} style={{ color: theme.accent }} />
              <span>Proxy &amp; Wisp Transport</span>
            </div>
            {proxyStatus.text && (
              <span
                className={`text-[11px] font-mono ${proxyStatus.error ? "text-red-400" : ""}`}
                style={proxyStatus.error ? undefined : { color: theme.accent }}
              >
                {proxyStatus.text}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              value={wispUrl}
              onChange={(e) => setWispUrl(e.target.value)}
              placeholder={`Default (${getDefaultWispUrl()})`}
              className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-mono text-white placeholder:text-white/35 outline-none focus:border-white/25"
            />
            <select
              value={transport}
              onChange={(e) => setTransport(e.target.value)}
              className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
            >
              <option value="epoxy">Epoxy (TLS)</option>
              <option value="libcurl">Libcurl (WASM)</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button
              onClick={saveNetwork}
              style={{ backgroundColor: theme.accent }}
              className="px-4 py-1.5 rounded-xl text-black text-xs font-semibold hover:opacity-90"
            >
              Apply Transport
            </button>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.18, ease: EASE }}
          className="glass-card rounded-2xl p-5 space-y-2"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
            <Sliders size={14} style={{ color: theme.accent }} />
            <span>Layout &amp; Privacy</span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <div>
              <div className="text-sm font-medium text-white/90">Default Search Engine</div>
              <div className="text-xs text-white/45">Used when typing queries into the omnibar</div>
            </div>
            <select
              value={engine}
              onChange={(e) => { setEngine(e.target.value); localStorage.setItem("searchEngine", e.target.value); emitUpdate(); }}
              className="bg-black/60 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
            >
              <option value="ddg">DuckDuckGo</option>
              <option value="google">Google</option>
              <option value="brave">Brave</option>
              <option value="bing">Bing</option>
              <option value="startpage">Startpage</option>
            </select>
          </div>

          <div className="divide-y divide-white/[0.06]">
            <Toggle
              label="Restore Previous Session"
              desc="Reopen your tabs and split-screen layout on reload"
              checked={restore}
              onChange={(v) => {
                setRestore(v);
                localStorage.setItem("cinder-restore-session", String(v));
                emitUpdate();
              }}
            />
            <Toggle label="Horizontal Tab Bar" desc="Switch from the vertical sidebar to top Chrome-style tabs" checked={horiz} onChange={(v) => { setHoriz(v); localStorage.setItem("horizontalTabs", String(v)); emitUpdate(); }} />
            <Toggle label="Performance Debug HUD" desc="Show live FPS, navigation latency, and JS heap memory" checked={hud} onChange={(v) => { setHud(v); localStorage.setItem("debugHud", String(v)); emitUpdate(); }} />
            <Toggle label="Upgrade HTTP to HTTPS" desc="Automatically rewrite insecure http:// URLs to https://" checked={https} onChange={(v) => { setHttps(v); localStorage.setItem("preferHttps", String(v)); emitUpdate(); }} />
            <Toggle label="Strip Tracking Parameters" desc="Remove utm_*, fbclid, gclid, and igshid tags from URLs" checked={trackers} onChange={(v) => { setTrackers(v); localStorage.setItem("stripTrackers", String(v)); emitUpdate(); }} />
          </div>
        </motion.section>
      </div>
    </div>
  );
}