use crate::db::{Database, ShelfItem};
use std::path::Path;

pub fn add_path_to_shelf(db: &Database, raw_path: &str, pinned: bool) -> Result<ShelfItem, String> {
    let path = Path::new(raw_path);
    if !path.exists() {
        return Err(format!("Path does not exist: {raw_path}"));
    }
    let meta = std::fs::metadata(path).map_err(|e| format!("Unable to read metadata: {e}"))?;
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| raw_path.to_string());
    let is_dir = meta.is_dir();
    let size_bytes = if is_dir { 0 } else { meta.len() };

    db.upsert_shelf_item(&name, raw_path, is_dir, size_bytes, pinned)
        .map_err(|e| e.to_string())
}

pub fn open_path(db: &Database, id: i64, raw_path: &str) -> Result<(), String> {
    let path = Path::new(raw_path);
    if !path.exists() {
        return Err("File or folder no longer exists on disk.".to_string());
    }
    open::that(path).map_err(|e| format!("Failed to open path: {e}"))?;
    let _ = db.touch_shelf_item(id);
    Ok(())
}
