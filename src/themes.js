export const THEMES = [
  {
    id: "obsidian",
    name: "Obsidian",
    desc: "Deep neutral void with crisp silver highlights",
    bg: "#050507",
    gradient: "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(255,255,255,0.06), transparent)",
    surface: "rgba(255, 255, 255, 0.04)",
    border: "rgba(255, 255, 255, 0.10)",
    accent: "#e4e4e7",
    grid: "rgba(255, 255, 255, 0.045)",
  },
  {
    id: "rose-pine",
    name: "Rosé Pine",
    desc: "Soho vibes with muted rose, iris, and love",
    bg: "#191724",
    gradient: "radial-gradient(ellipse 85% 55% at 50% -10%, rgba(235, 188, 186, 0.14), transparent 65%), radial-gradient(circle at 85% 90%, rgba(196, 167, 231, 0.10), transparent 50%)",
    surface: "rgba(38, 35, 58, 0.55)",
    border: "rgba(235, 188, 186, 0.18)",
    accent: "#ebbcba",
    grid: "rgba(235, 188, 186, 0.05)",
  },
  {
    id: "abyss",
    name: "Midnight Abyss",
    desc: "Deep ocean slate with electric cyan glow",
    bg: "#040914",
    gradient: "radial-gradient(ellipse 80% 55% at 50% -10%, rgba(56, 189, 248, 0.14), transparent 65%), radial-gradient(circle at 15% 85%, rgba(99, 102, 241, 0.10), transparent 50%)",
    surface: "rgba(15, 23, 42, 0.55)",
    border: "rgba(56, 189, 248, 0.18)",
    accent: "#38bdf8",
    grid: "rgba(56, 189, 248, 0.05)",
  },
  {
    id: "ember",
    name: "Cinder Ember",
    desc: "Charcoal ash warmed by molten amber",
    bg: "#0c0806",
    gradient: "radial-gradient(ellipse 80% 55% at 50% -10%, rgba(249, 115, 22, 0.15), transparent 65%), radial-gradient(circle at 80% 90%, rgba(234, 88, 12, 0.09), transparent 50%)",
    surface: "rgba(28, 19, 15, 0.58)",
    border: "rgba(251, 146, 60, 0.20)",
    accent: "#fb923c",
    grid: "rgba(251, 146, 60, 0.045)",
  },
  {
    id: "violet",
    name: "Nebula Violet",
    desc: "Cosmic ultraviolet and soft lavender glass",
    bg: "#090512",
    gradient: "radial-gradient(ellipse 80% 55% at 50% -10%, rgba(168, 85, 247, 0.16), transparent 65%), radial-gradient(circle at 20% 85%, rgba(236, 72, 153, 0.09), transparent 50%)",
    surface: "rgba(24, 15, 41, 0.55)",
    border: "rgba(192, 132, 252, 0.20)",
    accent: "#c084fc",
    grid: "rgba(192, 132, 252, 0.05)",
  },
  {
    id: "emerald",
    name: "Verdant",
    desc: "Dark pine shadow with mint phosphor accents",
    bg: "#040d0a",
    gradient: "radial-gradient(ellipse 80% 55% at 50% -10%, rgba(52, 211, 153, 0.13), transparent 65%)",
    surface: "rgba(10, 28, 22, 0.58)",
    border: "rgba(52, 211, 153, 0.18)",
    accent: "#34d399",
    grid: "rgba(52, 211, 153, 0.045)",
  },
  {
    id: "nord",
    name: "Nordic Frost",
    desc: "Arctic polar night with frost blue tint",
    bg: "#161920",
    gradient: "radial-gradient(ellipse 80% 55% at 50% -10%, rgba(136, 192, 208, 0.14), transparent 65%)",
    surface: "rgba(46, 52, 64, 0.52)",
    border: "rgba(136, 192, 208, 0.20)",
    accent: "#88c0d0",
    grid: "rgba(136, 192, 208, 0.045)",
  },
  {
    id: "oled",
    name: "Pure OLED",
    desc: "Zero-emission #000000 black with subtle borders",
    bg: "#000000",
    gradient: "none",
    surface: "rgba(255, 255, 255, 0.035)",
    border: "rgba(255, 255, 255, 0.09)",
    accent: "#ffffff",
    grid: "rgba(255, 255, 255, 0.035)",
  },
];

const BLUR_LEVELS = {
  minimal: "8px",
  balanced: "20px",
  heavy: "36px",
};

export function getActiveTheme() {
  const id = localStorage.getItem("cinder-theme") || "ember";
  const base = THEMES.find((t) => t.id === id) || THEMES[0];
  const customAccent = localStorage.getItem("cinder-accent");
  const customBg = localStorage.getItem("cinder-bg");
  const wallpaper = localStorage.getItem("cinder-wallpaper") || "";
  const wallpaperDim = Number(localStorage.getItem("cinder-wallpaper-dim") ?? 55);
  const showGrid = localStorage.getItem("cinder-grid") !== "false";
  const edgeGlow = localStorage.getItem("cinder-edge-glow") !== "false";
  const ambientAurora = localStorage.getItem("cinder-aurora") !== "false";
  const blur = localStorage.getItem("cinder-blur") || "balanced";

  return {
    ...base,
    accent: customAccent || base.accent,
    bg: customBg || base.bg,
    wallpaper,
    wallpaperDim,
    showGrid,
    edgeGlow,
    ambientAurora,
    blur,
  };
}

export function applyThemeToDom() {
  const t = getActiveTheme();
  const root = document.documentElement;
  root.style.setProperty("--theme-bg", t.bg);
  root.style.setProperty("--theme-gradient", t.gradient);
  root.style.setProperty("--theme-surface", t.surface);
  root.style.setProperty("--theme-border", t.border);
  root.style.setProperty("--theme-accent", t.accent);
  root.style.setProperty("--theme-grid", t.showGrid ? t.grid : "transparent");
  root.style.setProperty("--theme-blur", BLUR_LEVELS[t.blur] || BLUR_LEVELS.balanced);
  return t;
}