import { motion, AnimatePresence, Reorder } from "framer-motion";
import {
  PanelLeft, PanelLeftClose, Plus, X, Pin, SquareSplitHorizontal,
  Home, Gamepad2, Music2,
} from "lucide-react";
import { MiniPlayer } from "./MiniPlayer";

const EASE = [0.22, 1, 0.36, 1];

function TabItem({ tab, isActive, collapsed, onSelect, onClose, onTogglePin, onToggleSplit }) {
  const isInternal = !tab.url || tab.url.startsWith("cinder://");
  const showFavicon = !isInternal && !!tab.favicon;
  const label = tab.title || "Home";

  if (collapsed) {
    return (
      <div className="flex items-center justify-center touch-none">
        <motion.button
          layout
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.94 }}
          onClick={onSelect}
          title={label}
          className={`relative w-8 h-8 rounded-xl flex items-center justify-center text-xs font-medium transition-colors cursor-grab active:cursor-grabbing ${
            isActive ? "bg-white/10 text-white" : "hover:bg-white/5 text-white/75"
          }`}
        >
          {isActive && (
            <motion.div
              layoutId="tab-collapsed-glow"
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-xl border bg-white/[0.06]"
              style={{ borderColor: "color-mix(in srgb, var(--theme-accent) 45%, transparent)" }}
            />
          )}
          {showFavicon ? (
            <img src={tab.favicon} alt="" className="relative z-10 w-4 h-4 rounded-sm pointer-events-none" draggable={false} />
          ) : (
            <span className="text-[10px] font-medium text-white/70 pointer-events-none">{label[0]?.toUpperCase()}</span>
          )}
        </motion.button>
      </div>
    );
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -12, scale: 0.97 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: -12, height: 0 }}
      transition={{ duration: 0.2, ease: EASE }}
      whileHover={{ x: 2 }}
      onClick={onSelect}
      className={`group relative flex items-center gap-2.5 rounded-xl cursor-grab active:cursor-grabbing transition-colors px-3 py-2 touch-none ${
        isActive ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"
      }`}
    >
      {isActive && (
        <motion.div
          layoutId="tab-active-bar"
          transition={{ type: "spring", stiffness: 450, damping: 34 }}
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full"
          style={{
            backgroundColor: "var(--theme-accent)",
            boxShadow: "0 0 10px var(--theme-accent)",
          }}
        />
      )}
      <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 overflow-hidden ${isActive ? "bg-white/10" : "bg-white/5"}`}>
        {showFavicon ? (
          <img src={tab.favicon} alt="" className="w-4 h-4 rounded-sm pointer-events-none" draggable={false} />
        ) : (
          <span className="text-[11px] text-white/80 pointer-events-none">{label[0]?.toUpperCase()}</span>
        )}
      </div>
      <span className={`flex-1 truncate text-[13px] pointer-events-none ${isActive ? "text-white font-medium" : "text-white/70"}`}>{label}</span>
      {tab.pinned && <Pin size={9} style={{ color: "var(--theme-accent)" }} className="opacity-70 shrink-0 group-hover:hidden pointer-events-none" />}
      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <button onClick={(e) => { e.stopPropagation(); onToggleSplit(); }} onPointerDown={(e) => e.stopPropagation()} className="p-1 rounded-lg hover:bg-white/10 transition-colors" title="Split view">
          <SquareSplitHorizontal size={11} className="text-white/65" />
        </button>
        <button onClick={(e) => { e.stopPropagation(); onTogglePin(); }} onPointerDown={(e) => e.stopPropagation()} className="p-1 rounded-lg hover:bg-white/10 transition-colors" title={tab.pinned ? "Unpin" : "Pin"}>
          <Pin size={11} style={{ color: tab.pinned ? "var(--theme-accent)" : undefined }} className={tab.pinned ? "" : "text-white/50"} />
        </button>
        <button onClick={(e) => { e.stopPropagation(); onClose(); }} onPointerDown={(e) => e.stopPropagation()} className="p-1 rounded-lg hover:bg-red-500/20 transition-colors" title="Close">
          <X size={11} className="text-white/50" />
        </button>
      </div>
    </motion.div>
  );
}

function TabGroup({ label, tabs, activeTabId, collapsed, onSelect, onClose, onTogglePin, onToggleSplit, onReorder }) {
  if (tabs.length === 0) return null;
  const ids = tabs.map((t) => t.id);

  return (
    <div className={collapsed ? "flex flex-col items-center gap-1" : "px-2"}>
      {!collapsed && (
        <div className="px-2 py-1.5">
          <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/40">{label}</span>
        </div>
      )}
      <Reorder.Group as="div" axis="y" values={ids} onReorder={onReorder} className={collapsed ? "flex flex-col items-center gap-1" : "flex flex-col gap-0.5"}>
        <AnimatePresence mode="popLayout">
          {tabs.map((tab) => (
            <Reorder.Item
              key={tab.id}
              value={tab.id}
              as="div"
              className="list-none"
              whileDrag={{ scale: 1.03, zIndex: 40, boxShadow: "0 10px 28px rgba(0,0,0,0.45)" }}
            >
              <TabItem
                tab={tab}
                isActive={tab.id === activeTabId}
                collapsed={collapsed}
                onSelect={() => onSelect(tab.id)}
                onClose={() => onClose(tab.id)}
                onTogglePin={() => onTogglePin(tab.id)}
                onToggleSplit={() => onToggleSplit(tab.id)}
              />
            </Reorder.Item>
          ))}
        </AnimatePresence>
      </Reorder.Group>
    </div>
  );
}

export default function Sidebar({
  pinnedTabs, unpinnedTabs, activeTabId, activeUrl, presence,
  collapsed, onSelect, onClose, onTogglePin, onToggleSplit, onReorder, onAddTab, onToggleCollapse, onNavigate,
}) {
  const dockItems = [
    { id: "home", label: "Home", icon: Home, url: "cinder://newtab" },
    { id: "games", label: "Games", icon: Gamepad2, url: "cinder://games" },
    { id: "music", label: "Music", icon: Music2, url: "cinder://music" },
  ];

  return (
    <motion.aside
      animate={{ width: collapsed ? 56 : 250 }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
      className="h-full flex flex-col overflow-hidden shrink-0 shell-bar border-r"
    >
      <div className={`flex items-center shrink-0 ${collapsed ? "flex-col justify-center gap-1 py-2.5" : "justify-between px-3 pt-3 pb-2"}`}>
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              key="brand-row"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="flex items-center gap-2 min-w-0"
            >
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => onNavigate("cinder://newtab")}
                className="font-cursive text-3xl text-white/95 leading-none pl-1"
                style={{ textShadow: "0 0 18px color-mix(in srgb, var(--theme-accent) 40%, transparent)" }}
              >
                cinder
              </motion.button>
              {presence && (
                <span
                  title={`Live users online (Peak: ${presence.peak})`}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-white/70 shrink-0"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${presence.connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                  {presence.online}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg hover:bg-white/5 text-white/70"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeft size={15} /> : <PanelLeftClose size={15} />}
        </motion.button>
      </div>

      {/* Platform Quick Dock */}
      <div className={`shrink-0 ${collapsed ? "flex flex-col items-center gap-1 px-1 pb-2" : "grid grid-cols-3 gap-1.5 px-2.5 pb-2"}`}>
        {dockItems.map((item) => {
          const isCurrent = activeUrl === item.url;
          const Icon = item.icon;
          return (
            <motion.button
              key={item.id}
              whileTap={{ scale: 0.95 }}
              onClick={() => onNavigate(item.url)}
              title={item.label}
              className={
                collapsed
                  ? `w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${isCurrent ? "bg-white/12 text-white" : "hover:bg-white/5 text-white/60"}`
                  : `flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-[11px] font-medium transition-colors border ${
                      isCurrent ? "bg-white/10 text-white" : "bg-white/[0.03] hover:bg-white/[0.07] text-white/65 border-transparent"
                    }`
              }
              style={
                isCurrent
                  ? { borderColor: "color-mix(in srgb, var(--theme-accent) 45%, transparent)" }
                  : undefined
              }
            >
              <Icon size={13} style={isCurrent ? { color: "var(--theme-accent)" } : undefined} />
              {!collapsed && <span>{item.label}</span>}
            </motion.button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-none py-1 space-y-2 min-h-0">
        <TabGroup label="Pinned" tabs={pinnedTabs} activeTabId={activeTabId} collapsed={collapsed} onSelect={onSelect} onClose={onClose} onTogglePin={onTogglePin} onToggleSplit={onToggleSplit} onReorder={(ids) => onReorder([...ids, ...unpinnedTabs.map((t) => t.id)])} />
        <TabGroup label="Tabs" tabs={unpinnedTabs} activeTabId={activeTabId} collapsed={collapsed} onSelect={onSelect} onClose={onClose} onTogglePin={onTogglePin} onToggleSplit={onToggleSplit} onReorder={(ids) => onReorder([...pinnedTabs.map((t) => t.id), ...ids])} />
      </div>

      <MiniPlayer collapsed={collapsed} onOpenHub={() => onNavigate("cinder://music")} />

      <div className={`border-t shrink-0 ${collapsed ? "flex flex-col items-center gap-1.5 py-2" : "p-2"}`} style={{ borderColor: "var(--theme-border)" }}>
        {collapsed && presence && (
          <span
            title={`${presence.online} online (Peak: ${presence.peak})`}
            className="inline-flex items-center gap-1 text-[9px] font-mono text-white/60"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${presence.connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
            {presence.online}
          </span>
        )}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => onAddTab()}
          title="New tab"
          className={collapsed ? "w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 text-white/75" : "w-full flex items-center justify-center gap-2 py-2 rounded-xl glass-card text-xs text-white/85"}
        >
          <Plus size={13} style={{ color: "var(--theme-accent)" }} />
          {!collapsed && <span>New tab</span>}
        </motion.button>
      </div>
    </motion.aside>
  );
}