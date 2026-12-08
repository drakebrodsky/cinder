import { useState, useEffect } from "react";

function getNavMs() {
  try {
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav && typeof nav.responseStart === "number") return Math.max(1, Math.round(nav.responseStart));
  } catch {}
  return null;
}

export default function DebugHud({ enabled }) {
  const [fps, setFps] = useState(0);
  const [navMs, setNavMs] = useState(getNavMs);
  const [heap, setHeap] = useState("—");

  useEffect(() => {
    if (!enabled) return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;

    const tick = (now) => {
      frames += 1;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
        if (performance.memory?.usedJSHeapSize) {
          setHeap(`${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB`);
        }
        setNavMs(getNavMs());
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div className="fixed right-3 bottom-3 z-[90] px-2.5 py-1.5 rounded-lg bg-black/80 border border-white/10 text-white/75 text-[10px] font-mono leading-relaxed pointer-events-none backdrop-blur-md">
      <div>FPS {fps || "—"}</div>
      <div>NAV {navMs != null ? `${navMs} ms` : "—"}</div>
      <div>HEAP {heap}</div>
    </div>
  );
}