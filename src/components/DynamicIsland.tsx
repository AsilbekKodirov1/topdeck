import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Battery,
  BatteryCharging,
  ChevronUp,
  Pin,
  PinOff,
  Wifi,
  WifiOff,
} from "lucide-react";
import { hubApi, isTauriRuntime } from "../lib/tauriBridge";
import type { HubSettings, QuickStatus, TabId } from "../types/hub";
import { ErrorBoundary } from "./ErrorBoundary";
import { TabBar } from "./TabBar";

// Lazy-load every module so the collapsed pill keeps idle RAM minimal
const DashboardModule = lazy(() => import("../modules/DashboardModule"));
const MusicModule = lazy(() => import("../modules/MusicModule"));
const NotesModule = lazy(() => import("../modules/NotesModule"));
const TodosModule = lazy(() => import("../modules/TodosModule"));
const FileShelfModule = lazy(() => import("../modules/FileShelfModule"));
const SystemMonitorModule = lazy(() => import("../modules/SystemMonitorModule"));
const ToolsModule = lazy(() => import("../modules/ToolsModule"));
const SettingsModule = lazy(() => import("../modules/SettingsModule"));

interface DynamicIslandProps {
  settings: HubSettings;
  onUpdateSettings: (patch: Partial<HubSettings>) => Promise<void>;
}

const ModuleLoader = () => (
  <div className="flex h-full items-center justify-center">
    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-sky-400" />
  </div>
);

export const DynamicIsland: React.FC<DynamicIslandProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [now, setNow] = useState(() => new Date());
  const [status, setStatus] = useState<QuickStatus>({
    battery_percent: null,
    battery_charging: false,
    wifi_connected: true,
    volume_percent: 60,
    muted: false,
    is_fullscreen_app: false,
  });

  const hoverTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const clearTimers = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  };

  // Clock ticks cleanly only once per second while expanded, once per 15s while collapsed
  useEffect(() => {
    const ms = expanded ? 1000 : 15000;
    const id = window.setInterval(() => setNow(new Date()), ms);
    setNow(new Date());
    return () => window.clearInterval(id);
  }, [expanded]);

  // Quick status check (lightweight: battery, wifi, fullscreen guard)
  const refreshStatus = useCallback(async () => {
    try {
      const qs = await hubApi.getQuickStatus();
      setStatus(qs);
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    const id = window.setInterval(refreshStatus, expanded ? 4000 : 12000);
    return () => window.clearInterval(id);
  }, [expanded, refreshStatus]);

  // Escape key closes expanded panel; click outside closes unpinned panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && expanded) {
        setPinned(false);
        setExpanded(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        expanded &&
        !pinned &&
        panelRef.current &&
        !panelRef.current.contains(e.target as Node)
      ) {
        setExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [expanded, pinned]);

  // Listen for tray menu & global hotkey events in Tauri runtime
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlistenToggle: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;

    (async () => {
      const { listen } = await import("@tauri-apps/api/event");
      unlistenToggle = await listen("hub-toggle", () => {
        setExpanded((prev) => !prev);
      });
      unlistenSettings = await listen("hub-open-settings", () => {
        setActiveTab("settings");
        setExpanded(true);
      });
    })();

    return () => {
      unlistenToggle?.();
      unlistenSettings?.();
    };
  }, []);

  // Register customizable global shortcut in Tauri runtime
  useEffect(() => {
    if (!isTauriRuntime() || !settings.hotkey) return;
    let activeHotkey = settings.hotkey;
    let mounted = true;

    (async () => {
      try {
        const gs = await import("@tauri-apps/plugin-global-shortcut");
        if (await gs.isRegistered(activeHotkey)) {
          await gs.unregister(activeHotkey);
        }
        if (!mounted) return;
        await gs.register(activeHotkey, (ev) => {
          if (ev.state === "Pressed") {
            setExpanded((prev) => !prev);
          }
        });
      } catch {
        // invalid or occupied hotkey — safely ignore
      }
    })();

    return () => {
      mounted = false;
      (async () => {
        try {
          const gs = await import("@tauri-apps/plugin-global-shortcut");
          if (await gs.isRegistered(activeHotkey)) {
            await gs.unregister(activeHotkey);
          }
        } catch {
          // ignore
        }
      })();
    };
  }, [settings.hotkey]);

  const handleMouseEnter = () => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (expanded) return;
    if (settings.pauseInFullscreen && status.is_fullscreen_app) return;
    hoverTimerRef.current = window.setTimeout(() => {
      setExpanded(true);
    }, settings.hoverDelayMs);
  };

  const handleMouseLeave = () => {
    clearTimers();
    if (pinned || !expanded) return;
    leaveTimerRef.current = window.setTimeout(() => {
      setExpanded(false);
    }, 240);
  };

  const timeString = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const dateShort = now.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const opacityStyle = {
    opacity: Math.max(0.75, Math.min(1, settings.panelOpacity / 100)),
  };

  const renderModule = () => {
    switch (activeTab) {
      case "dashboard":
        return (
          <DashboardModule
            now={now}
            status={status}
            city={settings.weatherCity}
            onRefreshStatus={refreshStatus}
            onNavigate={setActiveTab}
          />
        );
      case "music":
        return <MusicModule active={expanded && activeTab === "music"} />;
      case "notes":
        return <NotesModule />;
      case "todos":
        return <TodosModule />;
      case "shelf":
        return <FileShelfModule />;
      case "monitor":
        return <SystemMonitorModule active={expanded && activeTab === "monitor"} />;
      case "tools":
        return (
          <ToolsModule
            clipboardConsent={settings.clipboardConsent}
            onOpenSettings={() => setActiveTab("settings")}
          />
        );
      case "settings":
        return (
          <SettingsModule
            settings={settings}
            onUpdateSettings={onUpdateSettings}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="pointer-events-none flex h-full w-full flex-col items-center justify-start pt-0">
      {/* Invisible thin top-edge trigger zone for effortless hover */}
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="pointer-events-auto flex flex-col items-center"
      >
        <motion.div
          ref={panelRef}
          layout
          style={opacityStyle}
          transition={{
            type: "spring",
            stiffness: 430,
            damping: 36,
            mass: 0.72,
          }}
          className={`glass-island relative overflow-hidden ${
            expanded
              ? "mt-1.5 w-[748px] max-w-[96vw] rounded-[22px]"
              : "mt-0 h-[32px] min-w-[208px] cursor-pointer rounded-b-[16px] rounded-t-none border-t-0"
          }`}
          onClick={() => {
            if (!expanded) setExpanded(true);
          }}
        >
          {/* Subtle top specular hairline */}
          <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

          <AnimatePresence mode="wait" initial={false}>
            {!expanded ? (
              <motion.div
                key="pill"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                className="flex h-[32px] items-center justify-between gap-4 px-4"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      status.is_fullscreen_app
                        ? "bg-amber-400"
                        : "bg-sky-400"
                    }`}
                  />
                  <span className="font-mono text-[12px] font-semibold tracking-tight text-zinc-100">
                    {timeString}
                  </span>
                </div>

                <span className="text-[11px] font-medium text-zinc-400">
                  {dateShort}
                </span>

                <div className="flex items-center gap-2 text-zinc-400">
                  {status.wifi_connected ? (
                    <Wifi className="h-3.5 w-3.5 text-zinc-300" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 text-rose-400" />
                  )}
                  {status.battery_percent !== null && (
                    <span className="flex items-center gap-1 text-[10px] font-medium text-zinc-300">
                      {status.battery_charging ? (
                        <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Battery className="h-3.5 w-3.5 text-zinc-300" />
                      )}
                      {status.battery_percent}%
                    </span>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="workspace"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                className="flex flex-col"
              >
                {/* Header bar */}
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 pl-1">
                    <span className="h-2 w-2 rounded-full bg-sky-400" />
                    <span className="text-xs font-semibold tracking-tight text-zinc-100">
                      TopDeck
                    </span>
                  </div>

                  <TabBar activeTab={activeTab} onSelect={setActiveTab} />

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPinned((p) => !p)}
                      title={pinned ? "Unpin panel" : "Pin panel open"}
                      className={`rounded-lg p-1.5 transition-colors ${
                        pinned
                          ? "bg-sky-500/20 text-sky-300"
                          : "text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
                      }`}
                    >
                      {pinned ? (
                        <PinOff className="h-3.5 w-3.5" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPinned(false);
                        setExpanded(false);
                      }}
                      title="Collapse (Esc)"
                      className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Active lazy module body */}
                <div className="h-[340px] overflow-hidden p-3.5">
                  <ErrorBoundary>
                    <Suspense fallback={<ModuleLoader />}>
                      {renderModule()}
                    </Suspense>
                  </ErrorBoundary>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};
