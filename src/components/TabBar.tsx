import React from "react";
import { motion } from "framer-motion";
import {
  Activity,
  CheckSquare,
  FolderOpen,
  LayoutGrid,
  Music2,
  Settings,
  StickyNote,
  Wrench,
} from "lucide-react";
import type { TabId } from "../types/hub";

interface TabItem {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabItem[] = [
  { id: "dashboard", label: "Home", icon: LayoutGrid },
  { id: "music", label: "Media", icon: Music2 },
  { id: "notes", label: "Notes", icon: StickyNote },
  { id: "todos", label: "Tasks", icon: CheckSquare },
  { id: "shelf", label: "Shelf", icon: FolderOpen },
  { id: "monitor", label: "System", icon: Activity },
  { id: "tools", label: "Tools", icon: Wrench },
  { id: "settings", label: "Settings", icon: Settings },
];

interface TabBarProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
}

export const TabBar: React.FC<TabBarProps> = React.memo(({ activeTab, onSelect }) => {
  return (
    <nav
      aria-label="TopDeck modules"
      className="flex items-center gap-0.5 rounded-full bg-white/[0.04] p-1 border border-white/[0.07]"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelect(tab.id)}
            title={tab.label}
            className={`relative flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 ${
              active ? "text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {active && (
              <motion.span
                layoutId="topdeck-active-pill"
                transition={{ type: "spring", stiffness: 520, damping: 38 }}
                className="absolute inset-0 rounded-full bg-white/[0.13] border border-white/[0.12]"
              />
            )}
            <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
            <span className="relative z-10 hidden sm:inline">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
});

TabBar.displayName = "TabBar";
