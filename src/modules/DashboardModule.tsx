import React, { useEffect, useState } from "react";
import {
  Battery,
  BatteryCharging,
  Bluetooth,
  Calendar,
  Cloud,
  CloudRain,
  CloudSun,
  Monitor,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wind,
} from "lucide-react";
import { hubApi } from "../lib/tauriBridge";
import { weatherLabel } from "../lib/utils";
import { fetchWeatherCached } from "../lib/weatherService";
import type { QuickStatus, TabId, WeatherData } from "../types/hub";

interface DashboardProps {
  now: Date;
  status: QuickStatus;
  city: string;
  onRefreshStatus: () => void;
  onNavigate: (tab: TabId) => void;
}

const WeatherIcon: React.FC<{ code: number }> = ({ code }) => {
  if (code === 0) return <Sun className="h-6 w-6 text-amber-300" />;
  if (code <= 2) return <CloudSun className="h-6 w-6 text-sky-300" />;
  if (code >= 51 && code <= 82) return <CloudRain className="h-6 w-6 text-sky-400" />;
  return <Cloud className="h-6 w-6 text-zinc-300" />;
};

const DashboardModule: React.FC<DashboardProps> = ({
  now,
  status,
  city,
  onRefreshStatus,
  onNavigate,
}) => {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [volume, setVolume] = useState(status.volume_percent);

  useEffect(() => {
    setVolume(status.volume_percent);
  }, [status.volume_percent]);

  useEffect(() => {
    let active = true;
    fetchWeatherCached(city).then((data) => {
      if (active) setWeather(data);
    });
    return () => {
      active = false;
    };
  }, [city]);

  const time = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const dateFull = now.toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    void hubApi.setMasterVolume(val);
  };

  const handleMute = async () => {
    await hubApi.toggleMasterMute();
    onRefreshStatus();
  };

  // Compact month grid
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7; // Mon-first
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: firstDay + daysInMonth }, (_, i) =>
    i < firstDay ? null : i - firstDay + 1
  );

  return (
    <div className="grid h-full grid-cols-12 gap-3">
      {/* Left column: Clock + Weather */}
      <div className="col-span-5 flex flex-col gap-3">
        <div className="glass-card flex flex-col justify-between rounded-2xl p-4">
          <div>
            <p className="font-mono text-4xl font-semibold tracking-tight text-white">
              {time}
            </p>
            <p className="mt-1 text-xs font-medium text-zinc-400">{dateFull}</p>
          </div>
          <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-zinc-200">
              {status.wifi_connected ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-rose-400" />
              )}
              {status.wifi_connected ? "Online" : "Offline"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-zinc-200">
              {status.battery_charging ? (
                <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Battery className="h-3.5 w-3.5 text-zinc-300" />
              )}
              {status.battery_percent !== null
                ? `${status.battery_percent}%`
                : "AC Power"}
            </span>
          </div>
        </div>

        {/* Weather card */}
        <div className="glass-card flex flex-1 flex-col justify-between rounded-2xl p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                {weather?.city || city}
              </p>
              <p className="mt-0.5 text-3xl font-semibold tracking-tight text-zinc-100">
                {weather ? `${weather.temperatureC}°` : "—"}
              </p>
              <p className="text-xs text-zinc-400">
                {weather
                  ? weatherLabel(weather.weatherCode)
                  : "Offline / loading cache"}
              </p>
            </div>
            <WeatherIcon code={weather?.weatherCode ?? 0} />
          </div>
          {weather && (
            <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[11px] text-zinc-400">
              <span>Feels {weather.feelsLikeC}°</span>
              <span>Humidity {weather.humidity}%</span>
              <span className="inline-flex items-center gap-1">
                <Wind className="h-3 w-3" />
                {weather.windKmh} km/h
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Middle column: Quick Controls & Volume */}
      <div className="col-span-4 flex flex-col gap-3">
        <div className="glass-card rounded-2xl p-3.5">
          <p className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Quick Settings
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "wifi", label: "Wi-Fi", icon: Wifi },
              { id: "bluetooth", label: "Bluetooth", icon: Bluetooth },
              { id: "display", label: "Display", icon: Monitor },
              { id: "settings", label: "System", icon: SlidersHorizontal },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void hubApi.openSystemShortcut(item.id)}
                  className="glass-card-hover flex items-center gap-2 rounded-xl px-2.5 py-2.5 text-left text-xs font-medium text-zinc-200"
                >
                  <Icon className="h-3.5 w-3.5 text-sky-400" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="glass-card flex flex-col gap-2.5 rounded-2xl p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Master Volume
            </span>
            <span className="font-mono text-xs text-zinc-300">
              {status.muted ? "Muted" : `${volume}%`}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleMute}
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/10"
              title="Toggle Mute"
            >
              {status.muted || volume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-sky-400" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="fluent-slider flex-1"
            />
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onNavigate("notes")}
            className="glass-card-hover flex flex-col items-start justify-center rounded-2xl px-3.5 text-left"
          >
            <span className="text-xs font-medium text-zinc-100">New Note</span>
            <span className="text-[10px] text-zinc-500">Instant autosave</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("todos")}
            className="glass-card-hover flex flex-col items-start justify-center rounded-2xl px-3.5 text-left"
          >
            <span className="text-xs font-medium text-zinc-100">Tasks</span>
            <span className="text-[10px] text-zinc-500">Daily overview</span>
          </button>
        </div>
      </div>

      {/* Right column: Mini Calendar */}
      <div className="col-span-3 glass-card flex flex-col rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-100">
            {now.toLocaleDateString([], { month: "short", year: "numeric" })}
          </span>
          <Calendar className="h-3.5 w-3.5 text-zinc-500" />
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-zinc-500">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1.5 grid flex-1 grid-cols-7 gap-1 text-center text-[11px]">
          {cells.map((day, idx) => (
            <span
              key={idx}
              className={`flex items-center justify-center rounded-md ${
                day === today
                  ? "bg-sky-500 font-semibold text-slate-950"
                  : day
                  ? "text-zinc-300"
                  : ""
              }`}
            >
              {day ?? ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DashboardModule;
