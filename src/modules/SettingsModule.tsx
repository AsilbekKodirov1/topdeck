import React from "react";
import { ShieldCheck } from "lucide-react";
import type { HubSettings } from "../types/hub";

interface SettingsModuleProps {
  settings: HubSettings;
  onUpdateSettings: (patch: Partial<HubSettings>) => Promise<void>;
}

const ToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-white/[0.06] last:border-b-0">
    <div>
      <p className="text-xs font-medium text-zinc-100">{title}</p>
      <p className="text-[11px] text-zinc-500">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
        checked ? "bg-sky-500" : "bg-white/15"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </button>
  </div>
);

const SettingsModule: React.FC<SettingsModuleProps> = ({
  settings,
  onUpdateSettings,
}) => {
  return (
    <div className="slim-scroll h-full space-y-3 overflow-y-auto pr-1">
      <div className="glass-card rounded-2xl px-4 py-1.5">
        <ToggleRow
          title="Launch at Windows startup"
          description="Starts quietly collapsed at the top edge of your screen."
          checked={settings.launchAtStartup}
          onChange={(v) => void onUpdateSettings({ launchAtStartup: v })}
        />
        <ToggleRow
          title="Pause in fullscreen apps"
          description="Prevents accidental hover expansion over games and videos."
          checked={settings.pauseInFullscreen}
          onChange={(v) => void onUpdateSettings({ pauseInFullscreen: v })}
        />
        <ToggleRow
          title="Enable clipboard history (opt-in)"
          description="Only reads copied text when enabled. Saved locally in SQLite."
          checked={settings.clipboardConsent}
          onChange={(v) => void onUpdateSettings({ clipboardConsent: v })}
        />
      </div>

      <div className="glass-card grid grid-cols-2 gap-3 rounded-2xl p-4">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-zinc-400">
            Toggle Hotkey
          </span>
          <input
            type="text"
            value={settings.hotkey}
            onChange={(e) =>
              void onUpdateSettings({ hotkey: e.target.value })
            }
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-sky-400/60"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-zinc-400">
            Weather City (30m cache)
          </span>
          <input
            type="text"
            value={settings.weatherCity}
            onChange={(e) =>
              void onUpdateSettings({ weatherCity: e.target.value })
            }
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-sky-400/60"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-[11px] text-zinc-400">
            <span>Hover Delay</span>
            <span className="font-mono">{settings.hoverDelayMs} ms</span>
          </div>
          <input
            type="range"
            min={0}
            max={400}
            step={10}
            value={settings.hoverDelayMs}
            onChange={(e) =>
              void onUpdateSettings({ hoverDelayMs: Number(e.target.value) })
            }
            className="fluent-slider"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-[11px] text-zinc-400">
            <span>Panel Opacity</span>
            <span className="font-mono">{settings.panelOpacity}%</span>
          </div>
          <input
            type="range"
            min={78}
            max={100}
            step={1}
            value={settings.panelOpacity}
            onChange={(e) =>
              void onUpdateSettings({ panelOpacity: Number(e.target.value) })
            }
            className="fluent-slider"
          />
        </label>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-2.5 text-[11px] text-emerald-200/90">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          Offline-first · Zero accounts · Zero telemetry · Tuned for Intel Core
          i5-1235U / 8 GB RAM
        </span>
      </div>
    </div>
  );
};

export default SettingsModule;
