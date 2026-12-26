use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct MediaInfo {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub volume_percent: u8,
    pub muted: bool,
    pub has_session: bool,
    pub source_app: String,
}

impl Default for MediaInfo {
    fn default() -> Self {
        Self {
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            is_playing: false,
            volume_percent: 50,
            muted: false,
            has_session: false,
            source_app: String::new(),
        }
    }
}

#[cfg(windows)]
mod win_impl {
    use super::MediaInfo;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager as SessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as PlaybackStatus,
    };
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::Media::Audio::{
        eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    fn with_endpoint_volume<T, F>(f: F) -> Result<T, String>
    where
        F: FnOnce(&IAudioEndpointVolume) -> Result<T, String>,
    {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| format!("IMMDeviceEnumerator failed: {e}"))?;
            let device = enumerator
                .GetDefaultAudioEndpoint(eRender, eConsole)
                .map_err(|e| format!("GetDefaultAudioEndpoint failed: {e}"))?;
            let endpoint: IAudioEndpointVolume = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| format!("Activate IAudioEndpointVolume failed: {e}"))?;
            f(&endpoint)
        }
    }

    pub fn get_volume_and_mute() -> (u8, bool) {
        with_endpoint_volume(|ep| unsafe {
            let scalar = ep
                .GetMasterVolumeLevelScalar()
                .map_err(|e| e.to_string())?;
            let muted = ep.GetMute().map_err(|e| e.to_string())?.as_bool();
            Ok(((scalar * 100.0).round().clamp(0.0, 100.0) as u8, muted))
        })
        .unwrap_or((50, false))
    }

    pub fn set_volume(percent: u8) -> Result<(), String> {
        let level = (percent.min(100) as f32) / 100.0;
        with_endpoint_volume(|ep| unsafe {
            ep.SetMasterVolumeLevelScalar(level, std::ptr::null())
                .map_err(|e| format!("SetMasterVolumeLevelScalar failed: {e}"))
        })
    }

    pub fn toggle_mute() -> Result<bool, String> {
        with_endpoint_volume(|ep| unsafe {
            let current = ep.GetMute().map_err(|e| e.to_string())?.as_bool();
            let next = !current;
            ep.SetMute(next, std::ptr::null())
                .map_err(|e| e.to_string())?;
            Ok(next)
        })
    }

    pub fn get_media_info() -> MediaInfo {
        let (volume_percent, muted) = get_volume_and_mute();
        let manager = match SessionManager::RequestAsync().and_then(|op| op.get()) {
            Ok(m) => m,
            Err(_) => {
                return MediaInfo {
                    volume_percent,
                    muted,
                    ..Default::default()
                }
            }
        };

        let session = match manager.GetCurrentSession() {
            Ok(s) => s,
            Err(_) => {
                return MediaInfo {
                    volume_percent,
                    muted,
                    ..Default::default()
                }
            }
        };

        let props = session
            .TryGetMediaPropertiesAsync()
            .and_then(|op| op.get())
            .ok();
        let playback = session.GetPlaybackInfo().ok();
        let is_playing = playback
            .and_then(|p| p.PlaybackStatus().ok())
            .map(|st| st == PlaybackStatus::Playing)
            .unwrap_or(false);
        let source_app = session
            .SourceAppUserModelId()
            .map(|h| h.to_string())
            .unwrap_or_default();

        MediaInfo {
            title: props
                .as_ref()
                .and_then(|p| p.Title().ok())
                .map(|s| s.to_string())
                .unwrap_or_default(),
            artist: props
                .as_ref()
                .and_then(|p| p.Artist().ok())
                .map(|s| s.to_string())
                .unwrap_or_default(),
            album: props
                .as_ref()
                .and_then(|p| p.AlbumTitle().ok())
                .map(|s| s.to_string())
                .unwrap_or_default(),
            is_playing,
            volume_percent,
            muted,
            has_session: true,
            source_app,
        }
    }

    pub fn media_action(action: &str) -> Result<(), String> {
        let manager = SessionManager::RequestAsync()
            .and_then(|op| op.get())
            .map_err(|e| format!("SMTC manager unavailable: {e}"))?;
        let session = manager
            .GetCurrentSession()
            .map_err(|_| "No active Windows media session found".to_string())?;
        match action {
            "toggle" => {
                session
                    .TryTogglePlayPauseAsync()
                    .and_then(|op| op.get())
                    .map(|_| ())
                    .map_err(|e| format!("Play/Pause failed: {e}"))
            }
            "next" => session
                .TrySkipNextAsync()
                .and_then(|op| op.get())
                .map(|_| ())
                .map_err(|e| format!("Next track failed: {e}")),
            "prev" => session
                .TrySkipPreviousAsync()
                .and_then(|op| op.get())
                .map(|_| ())
                .map_err(|e| format!("Previous track failed: {e}")),
            other => Err(format!("Unsupported media action: {other}")),
        }
    }
}

#[cfg(windows)]
pub use win_impl::{get_media_info, get_volume_and_mute, media_action, set_volume, toggle_mute};

#[cfg(not(windows))]
pub fn get_volume_and_mute() -> (u8, bool) {
    (50, false)
}

#[cfg(not(windows))]
pub fn set_volume(_percent: u8) -> Result<(), String> {
    Ok(())
}

#[cfg(not(windows))]
pub fn toggle_mute() -> Result<bool, String> {
    Ok(false)
}

#[cfg(not(windows))]
pub fn get_media_info() -> MediaInfo {
    MediaInfo::default()
}

#[cfg(not(windows))]
pub fn media_action(_action: &str) -> Result<(), String> {
    Err("Windows SMTC media controls are active only on Windows 11.".to_string())
}
