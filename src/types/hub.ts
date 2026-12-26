export type TabId =
  | "dashboard"
  | "music"
  | "notes"
  | "todos"
  | "shelf"
  | "monitor"
  | "tools"
  | "settings";

export interface SystemSnapshot {
  cpu_percent: number;
  ram_used_gb: number;
  ram_total_gb: number;
  ram_percent: number;
  net_rx_kbps: number;
  net_tx_kbps: number;
  battery_percent: number | null;
  battery_charging: boolean;
  uptime_seconds: number;
}

export interface QuickStatus {
  battery_percent: number | null;
  battery_charging: boolean;
  wifi_connected: boolean;
  volume_percent: number;
  muted: boolean;
  is_fullscreen_app: boolean;
}

export interface MediaInfo {
  title: string;
  artist: string;
  album: string;
  is_playing: boolean;
  volume_percent: number;
  muted: boolean;
  has_session: boolean;
  source_app: string;
}

export interface Note {
  id: number;
  title: string;
  content: string;
  pinned: boolean;
  updated_at: string;
}

export interface Todo {
  id: number;
  title: string;
  completed: boolean;
  deadline: string | null;
  priority: "high" | "medium" | "low";
  category: string;
  created_at: string;
}

export interface ShelfItem {
  id: number;
  name: string;
  path: string;
  is_dir: boolean;
  size_bytes: number;
  pinned: boolean;
  last_opened_at: string;
}

export interface ClipboardEntry {
  id: number;
  content: string;
  pinned: boolean;
  created_at: string;
}

export interface WeatherData {
  city: string;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  weatherCode: number;
  fetchedAt: number;
}

export interface HubSettings {
  hotkey: string;
  launchAtStartup: boolean;
  pauseInFullscreen: boolean;
  hoverDelayMs: number;
  clipboardConsent: boolean;
  weatherCity: string;
  panelOpacity: number;
}
