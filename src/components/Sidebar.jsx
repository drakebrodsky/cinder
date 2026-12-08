import { motion, AnimatePresence, Reorder } from "framer-motion";
import {
  PanelLeft,
  PanelLeftClose,
  Plus,
  X,
  Pin,
  SquareSplitHorizontal,
} from "lucide-react";

function TabItem({ tab, isActive, collapsed, onSelect, onClose, onTogglePin, onToggleSplit }) {
  const isInternal = !tab.url || tab.url.startsWith("cinder://");
  const showFavicon = !isInternal && !!tab.favicon;
  const label = tab.title || "Home";

  if (collapsed) {
    return (
      <div className="flex items-center justify-center touch-none">
        <motion.button
          layout
          onClick={onSelect}
          title={label}
          className={`relative w-8 h-8 rounded-xl flex items-center justify-center text-xs font-medium transition-colors cursor-grab active:cursor-grabbing ${
            isActive ? "bg-white/10 text-white" : "hover:bg-white/5 text-white/75"
          }`}
        >
          {isActive && (
            <motion.div
              layoutId="tab-collapsed-glow"
              className="absolute inset-0 rounded-xl border border-white/20 bg-white/[0.06]"
            />
          )}
          {showFavicon ? (
            <img src={tab.favicon} alt="" className="relative z-10 w-4 h-4 rounded-sm pointer-events-none" draggable={false} />
          ) : (
            <span className="text-[10px] font-medium text-white/60 pointer-events-none">
              {label[0]?.toUpperCase()}
            </span>
          )}
        </motion.button>
      </div>
    );
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8, height: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onSelect}
      className={`group relative flex items-center gap-2.5 rounded-xl cursor-grab active:cursor-grabbing transition-colors px-3 py-2 touch-none ${
        isActive ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"
      }`}
    >
      {isActive && (
        <motion.div
          layoutId="tab-active-bar"
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-white/50"
        />
      )}

      <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 overflow-hidden ${isActive ? "bg-white/10" : "bg-white/5"}`}>
        {showFavicon ? (
          <img src={tab.favicon} alt="" className="w-4 h-4 rounded-sm pointer-events-none" draggable={false} />
        ) : (
          <span className="text-[11px] text-white/80 pointer-events-none">
            {label[0]?.toUpperCase()}
          </span>
        )}
      </div>

      <span className={`flex-1 truncate text-[13px] pointer-events-none ${isActive ? "text-white font-medium" : "text-white/70"}`}>
        {label}
      </span>

      {tab.pinned && <Pin size={9} className="text-white/35 shrink-0 group-hover:hidden pointer-events-none" />}

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => { e.stopPropagation(); onToggleSplit(); }}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded-lg hover:bg-white/10 transition-colors"
          title="Split view"
        >
          <SquareSplitHorizontal size={11} className="text-white/65" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onTogglePin(); }}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded-lg hover:bg-white/10 transition-colors"
          title={tab.pinned ? "Unpin" : "Pin"}
        >
          <Pin size={11} className={tab.pinned ? "text-white" : "text-white/50"} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded-lg hover:bg-red-500/20 transition-colors"
          title="Close"
        >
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
      <Reorder.Group
        as="div"
        axis="y"
        values={ids}
        onReorder={onReorder}
        className={collapsed ? "flex flex-col items-center gap-1" : "flex flex-col gap-0.5"}
      >
        <AnimatePresence mode="popLayout">
          {tabs.map((tab) => (
            <Reorder.Item key={tab.id} value={tab.id} as="div" className="list-none">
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
  pinnedTabs,
  unpinnedTabs,
  activeTabId,
  collapsed,
  onSelect,
  onClose,
  onTogglePin,
  onToggleSplit,
  onReorder,
  onAddTab,
  onToggleCollapse,
  onNavigate,
}) {
  return (
    <motion.aside
      animate={{ width: collapsed ? 56 : 250 }}
      transition={{ type: "spring", duration: 0.35, bounce: 0.1 }}
      className="h-full flex flex-col overflow-hidden shrink-0 shell-bar border-r border-white/[0.08]"
    >
      <div className={`flex items-center shrink-0 ${collapsed ? "flex-col justify-center gap-1 py-2.5" : "justify-between px-3 pt-3 pb-2"}`}>
        {!collapsed && (
          <button onClick={() => onNavigate("cinder://newtab")} className="font-cursive text-3xl text-white/95 leading-none pl-1">
            cinder
          </button>
        )}
        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg hover:bg-white/5 text-white/70 transition-colors"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeft size={15} /> : <PanelLeftClose size={15} />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-none py-1 space-y-2 min-h-0">
        <TabGroup
          label="Pinned"
          tabs={pinnedTabs}
          activeTabId={activeTabId}
          collapsed={collapsed}
          onSelect={onSelect}
          onClose={onClose}
          onTogglePin={onTogglePin}
          onToggleSplit={onToggleSplit}
          onReorder={(ids) => onReorder([...ids, ...unpinnedTabs.map((t) => t.id)])}
        />
        <TabGroup
          label="Tabs"
          tabs={unpinnedTabs}
          activeTabId={activeTabId}
          collapsed={collapsed}
          onSelect={onSelect}
          onClose={onClose}
          onTogglePin={onTogglePin}
          onToggleSplit={onToggleSplit}
          onReorder={(ids) => onReorder([...pinnedTabs.map((t) => t.id), ...ids])}
        />
      </div>

      <div className={`border-t border-white/[0.08] shrink-0 ${collapsed ? "flex justify-center py-2" : "p-2"}`}>
        <button
          onClick={() => onAddTab()}
          title="New tab"
          className={
            collapsed
              ? "w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 text-white/75 transition-colors"
              : "w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-white/80 transition-colors"
          }
        >
          <Plus size={13} />
          {!collapsed && <span>New tab</span>}
        </button>
      </div>
    </motion.aside>
  );
}