use serde::Serialize;
use std::sync::Mutex;
use std::time::Instant;
use sysinfo::{Networks, System};

#[derive(Debug, Clone, Serialize)]
pub struct SystemSnapshot {
    pub cpu_percent: f32,
    pub ram_used_gb: f64,
    pub ram_total_gb: f64,
    pub ram_percent: f32,
    pub net_rx_kbps: f64,
    pub net_tx_kbps: f64,
    pub battery_percent: Option<u8>,
    pub battery_charging: bool,
    pub uptime_seconds: u64,
}

pub struct MonitorState {
    pub sys: Mutex<System>,
    pub nets: Mutex<Networks>,
    pub last_net_sample: Mutex<(Instant, u64, u64)>,
}

impl MonitorState {
    pub fn new() -> Self {
        let mut sys = System::new();
        sys.refresh_cpu_usage();
        sys.refresh_memory();
        let nets = Networks::new_with_refreshed_list();
        let (rx, tx) = sum_network_bytes(&nets);
        Self {
            sys: Mutex::new(sys),
            nets: Mutex::new(nets),
            last_net_sample: Mutex::new((Instant::now(), rx, tx)),
        }
    }

    /// Collects real hardware metrics on demand (called only when the UI panel is open)
    pub fn sample(&self) -> SystemSnapshot {
        let mut sys = self.sys.lock().unwrap();
        sys.refresh_cpu_usage();
        sys.refresh_memory();

        let cpu_percent = sys.global_cpu_usage().clamp(0.0, 100.0);
        let ram_total_bytes = sys.total_memory();
        let ram_used_bytes = sys.used_memory();
        let ram_total_gb = ram_total_bytes as f64 / 1_073_741_824.0;
        let ram_used_gb = ram_used_bytes as f64 / 1_073_741_824.0;
        let ram_percent = if ram_total_bytes > 0 {
            ((ram_used_bytes as f64 / ram_total_bytes as f64) * 100.0) as f32
        } else {
            0.0
        };

        let mut nets = self.nets.lock().unwrap();
        nets.refresh();
        let (rx_now, tx_now) = sum_network_bytes(&nets);

        let mut last = self.last_net_sample.lock().unwrap();
        let elapsed = last.0.elapsed().as_secs_f64().max(0.1);
        let rx_delta = rx_now.saturating_sub(last.1);
        let tx_delta = tx_now.saturating_sub(last.2);
        *last = (Instant::now(), rx_now, tx_now);

        let (battery_percent, battery_charging) = read_battery_status();

        SystemSnapshot {
            cpu_percent,
            ram_used_gb: (ram_used_gb * 100.0).round() / 100.0,
            ram_total_gb: (ram_total_gb * 100.0).round() / 100.0,
            ram_percent: (ram_percent * 10.0).round() / 10.0,
            net_rx_kbps: ((rx_delta as f64 / 1024.0) / elapsed * 10.0).round() / 10.0,
            net_tx_kbps: ((tx_delta as f64 / 1024.0) / elapsed * 10.0).round() / 10.0,
            battery_percent,
            battery_charging,
            uptime_seconds: System::uptime(),
        }
    }
}

fn sum_network_bytes(nets: &Networks) -> (u64, u64) {
    nets.iter().fold((0u64, 0u64), |(rx, tx), (_name, data)| {
        (rx + data.total_received(), tx + data.total_transmitted())
    })
}

#[cfg(windows)]
pub fn read_battery_status() -> (Option<u8>, bool) {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    let mut status = SYSTEM_POWER_STATUS::default();
    unsafe {
        if GetSystemPowerStatus(&mut status).is_ok() {
            let pct = if status.BatteryLifePercent <= 100 {
                Some(status.BatteryLifePercent)
            } else {
                None
            };
            let charging = status.ACLineStatus == 1;
            return (pct, charging);
        }
    }
    (None, false)
}

#[cfg(not(windows))]
pub fn read_battery_status() -> (Option<u8>, bool) {
    // Non-Windows build fallback: check Linux power_supply if present
    let base = std::path::Path::new("/sys/class/power_supply/BAT0");
    if base.exists() {
        let cap = std::fs::read_to_string(base.join("capacity"))
            .ok()
            .and_then(|s| s.trim().parse::<u8>().ok());
        let charging = std::fs::read_to_string(base.join("status"))
            .map(|s| s.trim().eq_ignore_ascii_case("charging"))
            .unwrap_or(false);
        return (cap, charging);
    }
    (None, false)
}
