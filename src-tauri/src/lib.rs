mod clipboard_service;
mod db;
mod file_shelf;
mod media_win;
mod quick_settings;
mod system_monitor;

use clipboard_service::ClipboardWatcher;
use db::{ClipboardEntry, Database, Note, ShelfItem, Todo};
use media_win::MediaInfo;
use quick_settings::QuickStatus;
use std::sync::Arc;
use system_monitor::{MonitorState, SystemSnapshot};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow,
};
use tauri_plugin_autostart::MacosLauncher;

struct AppState {
    db: Arc<Database>,
    monitor: Arc<MonitorState>,
    clipboard: Arc<ClipboardWatcher>,
}

// ── Window Positioning ─────────────────────────────────────────────────────
#[tauri::command]
fn position_top_center(window: WebviewWindow, width: u32, height: u32) -> Result<(), String> {
    if let Ok(Some(monitor)) = window.current_monitor() {
        let mon_size = monitor.size();
        let mon_pos = monitor.position();
        let scale = monitor.scale_factor();
        let phys_w = (width as f64 * scale) as u32;
        let phys_h = (height as f64 * scale) as u32;
        let x = mon_pos.x + ((mon_size.width as i32 - phys_w as i32) / 2);
        let y = mon_pos.y;
        window
            .set_size(PhysicalSize::new(phys_w, phys_h))
            .map_err(|e| e.to_string())?;
        window
            .set_position(PhysicalPosition::new(x, y))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn set_click_through(window: WebviewWindow, ignore: bool) -> Result<(), String> {
    window
        .set_ignore_cursor_events(ignore)
        .map_err(|e| e.to_string())
}

// ── System & Quick Settings ────────────────────────────────────────────────
#[tauri::command]
fn get_system_snapshot(state: State<'_, AppState>) -> SystemSnapshot {
    state.monitor.sample()
}

#[tauri::command]
fn get_quick_status() -> QuickStatus {
    quick_settings::get_quick_status()
}

#[tauri::command]
fn open_system_shortcut(target: String) -> Result<(), String> {
    quick_settings::open_system_uri(&target)
}

// ── Media & Volume ─────────────────────────────────────────────────────────
#[tauri::command]
fn get_media_state() -> MediaInfo {
    media_win::get_media_info()
}

#[tauri::command]
fn control_media(action: String) -> Result<(), String> {
    media_win::media_action(&action)
}

#[tauri::command]
fn set_master_volume(percent: u8) -> Result<(), String> {
    media_win::set_volume(percent)
}

#[tauri::command]
fn toggle_master_mute() -> Result<bool, String> {
    media_win::toggle_mute()
}

// ── Notes ──────────────────────────────────────────────────────────────────
#[tauri::command]
fn list_notes(state: State<'_, AppState>) -> Result<Vec<Note>, String> {
    state.db.list_notes().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_note(
    state: State<'_, AppState>,
    id: Option<i64>,
    title: String,
    content: String,
    pinned: bool,
) -> Result<Note, String> {
    state
        .db
        .upsert_note(id, &title, &content, pinned)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_note(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.db.delete_note(id).map_err(|e| e.to_string())
}

// ── Todos ──────────────────────────────────────────────────────────────────
#[tauri::command]
fn list_todos(state: State<'_, AppState>) -> Result<Vec<Todo>, String> {
    state.db.list_todos().map_err(|e| e.to_string())
}

#[tauri::command]
fn add_todo(
    state: State<'_, AppState>,
    title: String,
    deadline: Option<String>,
    priority: String,
    category: String,
) -> Result<Todo, String> {
    state
        .db
        .add_todo(&title, deadline.as_deref(), &priority, &category)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn toggle_todo(state: State<'_, AppState>, id: i64, completed: bool) -> Result<(), String> {
    state
        .db
        .toggle_todo(id, completed)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_todo(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.db.delete_todo(id).map_err(|e| e.to_string())
}

// ── File Shelf ─────────────────────────────────────────────────────────────
#[tauri::command]
fn list_shelf_items(state: State<'_, AppState>) -> Result<Vec<ShelfItem>, String> {
    state.db.list_shelf_items().map_err(|e| e.to_string())
}

#[tauri::command]
fn add_shelf_item(
    state: State<'_, AppState>,
    path: String,
    pinned: bool,
) -> Result<ShelfItem, String> {
    file_shelf::add_path_to_shelf(&state.db, &path, pinned)
}

#[tauri::command]
fn open_shelf_item(state: State<'_, AppState>, id: i64, path: String) -> Result<(), String> {
    file_shelf::open_path(&state.db, id, &path)
}

#[tauri::command]
fn toggle_shelf_pin(state: State<'_, AppState>, id: i64, pinned: bool) -> Result<(), String> {
    state
        .db
        .set_shelf_pinned(id, pinned)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn remove_shelf_item(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.db.delete_shelf_item(id).map_err(|e| e.to_string())
}

// ── Opt-In Clipboard History ───────────────────────────────────────────────
#[tauri::command]
fn list_clipboard_history(state: State<'_, AppState>) -> Result<Vec<ClipboardEntry>, String> {
    state.db.list_clipboard(60).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_clipboard_consent(state: State<'_, AppState>, enabled: bool) -> Result<(), String> {
    state.clipboard.set_enabled(enabled);
    state
        .db
        .set_setting("clipboard_enabled", if enabled { "true" } else { "false" })
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn copy_clipboard_text(text: String) -> Result<(), String> {
    clipboard_service::copy_to_clipboard(&text)
}

#[tauri::command]
fn toggle_clipboard_pin(state: State<'_, AppState>, id: i64, pinned: bool) -> Result<(), String> {
    state
        .db
        .toggle_clipboard_pin(id, pinned)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_clipboard_entry(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state
        .db
        .delete_clipboard_entry(id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn clear_clipboard_history(state: State<'_, AppState>) -> Result<(), String> {
    state.db.clear_clipboard().map_err(|e| e.to_string())
}

// ── Settings ───────────────────────────────────────────────────────────────
#[tauri::command]
fn get_setting(state: State<'_, AppState>, key: String) -> Result<Option<String>, String> {
    state.db.get_setting(&key).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_setting(state: State<'_, AppState>, key: String, value: String) -> Result<(), String> {
    state.db.set_setting(&key, &value).map_err(|e| e.to_string())
}

// ── App Entry ──────────────────────────────────────────────────────────────
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to resolve app data directory");
            let db_path = data_dir.join("topdeck.sqlite3");
            let db = Arc::new(Database::open(&db_path).expect("Failed to open SQLite database"));

            let clipboard_opt_in = db
                .get_setting("clipboard_enabled")
                .ok()
                .flatten()
                .map(|v| v == "true")
                .unwrap_or(false);

            let clipboard = Arc::new(ClipboardWatcher::new(clipboard_opt_in));
            clipboard.spawn_loop(Arc::clone(&db));

            let monitor = Arc::new(MonitorState::new());

            app.manage(AppState {
                db,
                monitor,
                clipboard,
            });

            // Center window at top edge of primary monitor
            if let Some(window) = app.get_webview_window("main") {
                let _ = position_top_center(window.clone(), 780, 420);
            }

            // Minimal system tray menu
            let toggle_item = MenuItem::with_id(app, "toggle", "Toggle TopDeck", true, None::<&str>)?;
            let settings_item = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit TopDeck", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&toggle_item, &settings_item, &quit_item])?;

            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("TopDeck — Desktop Hub")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle" => {
                        let _ = app.emit("hub-toggle", ());
                    }
                    "settings" => {
                        let _ = app.emit("hub-open-settings", ());
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            position_top_center,
            set_click_through,
            get_system_snapshot,
            get_quick_status,
            open_system_shortcut,
            get_media_state,
            control_media,
            set_master_volume,
            toggle_master_mute,
            list_notes,
            save_note,
            delete_note,
            list_todos,
            add_todo,
            toggle_todo,
            delete_todo,
            list_shelf_items,
            add_shelf_item,
            open_shelf_item,
            toggle_shelf_pin,
            remove_shelf_item,
            list_clipboard_history,
            set_clipboard_consent,
            copy_clipboard_text,
            toggle_clipboard_pin,
            delete_clipboard_entry,
            clear_clipboard_history,
            get_setting,
            set_setting,
        ])
        .run(tauri::generate_context!())
        .expect("error while running TopDeck");
}
