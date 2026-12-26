use crate::db::Database;
use arboard::Clipboard;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

pub struct ClipboardWatcher {
    pub enabled: Arc<AtomicBool>,
}

impl ClipboardWatcher {
    pub fn new(initial_enabled: bool) -> Self {
        Self {
            enabled: Arc::new(AtomicBool::new(initial_enabled)),
        }
    }

    pub fn set_enabled(&self, value: bool) {
        self.enabled.store(value, Ordering::Relaxed);
    }

    pub fn is_enabled(&self) -> bool {
        self.enabled.load(Ordering::Relaxed)
    }

    /// Starts a very low-overhead background polling thread that sleeps 1.5s
    /// and ONLY reads the clipboard when the user has explicitly granted permission.
    pub fn spawn_loop(&self, db: Arc<Database>) {
        let flag = Arc::clone(&self.enabled);
        std::thread::spawn(move || {
            let mut last_seen = String::new();
            let mut clipboard: Option<Clipboard> = None;

            loop {
                std::thread::sleep(Duration::from_millis(1500));
                if !flag.load(Ordering::Relaxed) {
                    continue;
                }

                if clipboard.is_none() {
                    clipboard = Clipboard::new().ok();
                }

                if let Some(cb) = clipboard.as_mut() {
                    if let Ok(text) = cb.get_text() {
                        if !text.is_empty() && text != last_seen {
                            last_seen = text.clone();
                            let _ = db.push_clipboard(&text);
                        }
                    }
                }
            }
        });
    }
}

pub fn copy_to_clipboard(text: &str) -> Result<(), String> {
    let mut cb = Clipboard::new().map_err(|e| format!("Clipboard unavailable: {e}"))?;
    cb.set_text(text.to_string())
        .map_err(|e| format!("Failed to copy text: {e}"))
}
