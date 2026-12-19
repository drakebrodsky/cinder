import { motion, AnimatePresence, Reorder } from "framer-motion";
import { Plus, X, Pin, SquareSplitHorizontal, Gamepad2, Music2 } from "lucide-react";

export default function HorizontalTabBar({
  pinnedTabs,
  unpinnedTabs,
  activeTabId,
  presence,
  onSelect,
  onClose,
  onTogglePin,
  onToggleSplit,
  onReorder,
  onAddTab,
  onNavigate,
}) {
  const allTabs = [...pinnedTabs, ...unpinnedTabs];
  const ids = allTabs.map((t) => t.id);

  return (
    <div className="shell-bar shrink-0 flex items-end gap-1 px-2 pt-1.5 min-h-[40px] border-b border-white/[0.08] overflow-x-auto scrollbar-none">
      <Reorder.Group
        as="div"
        axis="x"
        values={ids}
        onReorder={onReorder}
        className="flex items-end flex-1 min-w-0 gap-1 overflow-x-auto scrollbar-none"
      >
        <AnimatePresence mode="popLayout">
          {allTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const isInternal = !tab.url || tab.url.startsWith("cinder://");
            const showFavicon = !isInternal && !!tab.favicon;
            const label = tab.title || "Home";

            return (
              <Reorder.Item
                key={tab.id}
                value={tab.id}
                as="div"
                className="list-none shrink-0"
              >
                <motion.button
                  type="button"
                  onClick={() => onSelect(tab.id)}
                  title={label}
                  className={`group relative flex items-center gap-2 h-[34px] pl-3 pr-2 rounded-t-xl cursor-grab active:cursor-grabbing transition-colors ${
                    isActive
                      ? "bg-white/[0.1] text-white"
                      : "bg-transparent text-white/65 hover:bg-white/[0.05] hover:text-white/90"
                  }`}
                  style={{ width: tab.pinned ? "clamp(92px, 11vw, 130px)" : "clamp(130px, 16vw, 220px)" }}
                >
                  {showFavicon ? (
                    <img
                      src={tab.favicon}
                      alt=""
                      className="w-4 h-4 rounded-sm object-contain shrink-0 pointer-events-none"
                      draggable={false}
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-sm bg-white/10 text-[9px] font-bold flex items-center justify-center shrink-0 pointer-events-none">
                      {label[0]?.toUpperCase()}
                    </span>
                  )}
                  <span className="text-[12px] truncate font-medium flex-1 text-left pointer-events-none">
                    {label}
                  </span>
                  {tab.pinned && (
                    <Pin
                      size={9}
                      style={{ color: "var(--theme-accent)" }}
                      className="opacity-75 shrink-0 group-hover:hidden pointer-events-none"
                    />
                  )}
                  <span className="flex items-center gap-0.5 shrink-0">
                    {onToggleSplit && (
                      <span
                        role="button"
                        tabIndex={0}
                        title="Split view"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSplit(tab.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.stopPropagation();
                            onToggleSplit(tab.id);
                          }
                        }}
                        className="p-0.5 rounded-full hover:bg-white/15 opacity-0 group-hover:opacity-70 hover:!opacity-100 transition-opacity"
                      >
                        <SquareSplitHorizontal size={11} />
                      </span>
                    )}
                    {onTogglePin && (
                      <span
                        role="button"
                        tabIndex={0}
                        title={tab.pinned ? "Unpin" : "Pin"}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(tab.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.stopPropagation();
                            onTogglePin(tab.id);
                          }
                        }}
                        className="p-0.5 rounded-full hover:bg-white/15 opacity-0 group-hover:opacity-70 hover:!opacity-100 transition-opacity"
                      >
                        <Pin size={11} style={{ color: tab.pinned ? "var(--theme-accent)" : undefined }} />
                      </span>
                    )}
                    <span
                      role="button"
                      tabIndex={0}
                      title="Close"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose(tab.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.stopPropagation();
                          onClose(tab.id);
                        }
                      }}
                      className={`p-0.5 rounded-full hover:bg-white/15 transition-opacity ${
                        isActive ? "opacity-70 hover:opacity-100" : "opacity-0 group-hover:opacity-60"
                      }`}
                    >
                      <X size={12} />
                    </span>
                  </span>
                </motion.button>
              </Reorder.Item>
            );
          })}
        </AnimatePresence>
      </Reorder.Group>

      <div className="flex items-center gap-1 mb-1 shrink-0">
        <button
          type="button"
          onClick={() => onAddTab()}
          title="New tab"
          className="w-7 h-7 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition-colors"
        >
          <Plus size={15} />
        </button>
        {onNavigate && (
          <>
            <button
              type="button"
              onClick={() => onNavigate("cinder://games")}
              title="Games Catalog"
              className="w-7 h-7 rounded-full flex items-center justify-center text-white/65 hover:bg-white/10 hover:text-white transition-colors"
            >
              <Gamepad2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("cinder://music")}
              title="Music & Radio"
              className="w-7 h-7 rounded-full flex items-center justify-center text-white/65 hover:bg-white/10 hover:text-white transition-colors"
            >
              <Music2 size={14} />
            </button>
          </>
        )}
        {presence && (
          <span
            title={`Live users online (Peak: ${presence.peak})`}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 ml-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-white/75"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${presence.connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
            {presence.online}
          </span>
        )}
      </div>
    </div>
  );
}
