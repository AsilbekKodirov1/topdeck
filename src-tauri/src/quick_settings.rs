use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct QuickStatus {
    pub battery_percent: Option<u8>,
    pub battery_charging: bool,
    pub wifi_connected: bool,
    pub volume_percent: u8,
    pub muted: bool,
    pub is_fullscreen_app: bool,
}

pub fn get_quick_status() -> QuickStatus {
    let (battery_percent, battery_charging) = crate::system_monitor::read_battery_status();
    let (volume_percent, muted) = crate::media_win::get_volume_and_mute();
    QuickStatus {
        battery_percent,
        battery_charging,
        wifi_connected: check_network_connected(),
        volume_percent,
        muted,
        is_fullscreen_app: is_fullscreen_active(),
    }
}

/// Checks if a fullscreen game, presentation, or video player is currently active
/// so the top-edge panel avoids accidental activation.
#[cfg(windows)]
pub fn is_fullscreen_active() -> bool {
    use windows::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE,
        QUNS_RUNNING_D3D_FULL_SCREEN,
    };
    unsafe {
        if let Ok(state) = SHQueryUserNotificationState() {
            return state == QUNS_RUNNING_D3D_FULL_SCREEN
                || state == QUNS_BUSY
                || state == QUNS_PRESENTATION_MODE;
        }
    }
    false
}

#[cfg(not(windows))]
pub fn is_fullscreen_active() -> bool {
    false
}

/// Lightweight check for active network connectivity without sending external traffic
fn check_network_connected() -> bool {
    std::net::UdpSocket::bind("0.0.0.0:0")
        .and_then(|sock| sock.connect("1.1.1.1:80"))
        .is_ok()
}

/// Opens native Windows 11 Settings pages or system utilities
pub fn open_system_uri(target: &str) -> Result<(), String> {
    let uri = match target {
        "wifi" => "ms-settings:network-wifi",
        "bluetooth" => "ms-settings:bluetooth",
        "sound" => "ms-settings:sound",
        "display" => "ms-settings:display",
        "battery" => "ms-settings:powersleep",
        "settings" => "ms-settings:",
        "taskmgr" => "taskmgr.exe",
        _ => return Err("Unknown system action".to_string()),
    };
    open::that(uri).map_err(|e| format!("Failed to open {uri}: {e}"))
}
