import React from "react";
import { ArrowDown, ArrowUp, Battery, Cpu, HardDrive } from "lucide-react";
import { useSystemStats } from "../hooks/useSystemStats";
import { hubApi } from "../lib/tauriBridge";
import { formatUptime } from "../lib/utils";

interface SparklineProps {
  data: number[];
  stroke: string;
}

const Sparkline: React.FC<SparklineProps> = ({ data, stroke }) => {
  if (data.length < 2) {
    return <div className="h-10 w-full rounded bg-white/[0.03]" />;
  }
  const w = 220;
  const h = 40;
  const step = w / Math.max(data.length - 1, 1);
  const points = data
    .map((val, i) => {
      const x = i * step;
      const y = h - (Math.min(100, Math.max(0, val)) / 100) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-10 w-full overflow-visible"
      preserveAspectRatio="none"
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

interface SystemMonitorProps {
  active: boolean;
}

const SystemMonitorModule: React.FC<SystemMonitorProps> = ({ active }) => {
  const { snapshot, historyCpu, historyRam, error } = useSystemStats(active, 1500);

  if (error) {
    return (
      <div className="glass-card flex h-full flex-col items-center justify-center gap-2 rounded-2xl p-6 text-center">
        <Cpu className="h-7 w-7 text-sky-400/70" />
        <p className="text-sm font-medium text-zinc-200">
          Real Hardware Metrics Only
        </p>
        <p className="max-w-sm text-xs text-zinc-400">{error}</p>
        <p className="mt-1 text-[11px] text-zinc-500">
          Build and launch the Tauri 2 Windows app to stream live CPU, RAM,
          battery, and network counters via Rust.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="grid flex-1 grid-cols-2 gap-3">
        {/* CPU */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Cpu className="h-4 w-4 text-sky-400" />
              CPU Usage
            </span>
            <span className="font-mono text-xl font-semibold text-white">
              {snapshot ? `${snapshot.cpu_percent.toFixed(1)}%` : "—"}
            </span>
          </div>
          <Sparkline data={historyCpu} stroke="#38bdf8" />
        </div>

        {/* RAM */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <HardDrive className="h-4 w-4 text-teal-400" />
              Memory
            </span>
            <span className="font-mono text-xl font-semibold text-white">
              {snapshot ? `${snapshot.ram_percent.toFixed(1)}%` : "—"}
            </span>
          </div>
          <div>
            <Sparkline data={historyRam} stroke="#2dd4bf" />
            {snapshot && (
              <p className="mt-1 font-mono text-[10px] text-zinc-400">
                {snapshot.ram_used_gb.toFixed(2)} GB /{" "}
                {snapshot.ram_total_gb.toFixed(2)} GB
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom strip: Battery, Network, Task Manager */}
      <div className="grid grid-cols-3 gap-3">
        <div className="glass-card flex items-center justify-between rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2">
            <Battery className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                Battery
              </p>
              <p className="font-mono text-sm font-semibold text-zinc-100">
                {snapshot?.battery_percent !== null &&
                snapshot?.battery_percent !== undefined
                  ? `${snapshot.battery_percent}%`
                  : "AC"}
              </p>
            </div>
          </div>
          {snapshot?.battery_charging && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
              Charging
            </span>
          )}
        </div>

        <div className="glass-card flex items-center justify-between rounded-2xl px-4 py-3">
          <div className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1 font-mono text-[11px] text-zinc-200">
              <ArrowDown className="h-3 w-3 text-sky-400" />
              {snapshot ? `${snapshot.net_rx_kbps.toFixed(1)} KB/s` : "—"}
            </span>
            <span className="flex items-center gap-1 font-mono text-[11px] text-zinc-400">
              <ArrowUp className="h-3 w-3 text-amber-400" />
              {snapshot ? `${snapshot.net_tx_kbps.toFixed(1)} KB/s` : "—"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void hubApi.openSystemShortcut("taskmgr")}
          className="glass-card-hover flex flex-col items-start justify-center rounded-2xl px-4 py-3 text-left"
        >
          <span className="text-xs font-medium text-zinc-100">
            Task Manager
          </span>
          <span className="text-[10px] text-zinc-500">
            {snapshot ? `Up ${formatUptime(snapshot.uptime_seconds)}` : "Open"}
          </span>
        </button>
      </div>
    </div>
  );
};

export default SystemMonitorModule;
