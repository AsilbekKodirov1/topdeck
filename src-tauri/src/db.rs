use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;

pub struct Database {
    pub conn: Mutex<Connection>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Note {
    pub id: i64,
    pub title: String,
    pub content: String,
    pub pinned: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Todo {
    pub id: i64,
    pub title: String,
    pub completed: bool,
    pub deadline: Option<String>,
    pub priority: String,
    pub category: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShelfItem {
    pub id: i64,
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size_bytes: u64,
    pub pinned: bool,
    pub last_opened_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClipboardEntry {
    pub id: i64,
    pub content: String,
    pub pinned: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WeatherCache {
    pub city: String,
    pub temperature_c: f64,
    pub feels_like_c: f64,
    pub weather_code: i32,
    pub humidity: i32,
    pub wind_kmh: f64,
    pub fetched_at: String,
}

impl Database {
    pub fn open(path: &Path) -> Result<Self> {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let conn = Connection::open(path)?;
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA temp_store = MEMORY;
            PRAGMA cache_size = -2000;

            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL DEFAULT '',
                content TEXT NOT NULL DEFAULT '',
                pinned INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS todos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                deadline TEXT,
                priority TEXT NOT NULL DEFAULT 'medium',
                category TEXT NOT NULL DEFAULT 'General',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS shelf_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                path TEXT NOT NULL UNIQUE,
                is_dir INTEGER NOT NULL DEFAULT 0,
                size_bytes INTEGER NOT NULL DEFAULT 0,
                pinned INTEGER NOT NULL DEFAULT 1,
                last_opened_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS clipboard_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL UNIQUE,
                pinned INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            ",
        )?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    // ── Notes ──────────────────────────────────────────────────────────────
    pub fn list_notes(&self) -> Result<Vec<Note>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, title, content, pinned, updated_at
             FROM notes ORDER BY pinned DESC, updated_at DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Note {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                pinned: row.get::<_, i32>(3)? != 0,
                updated_at: row.get(4)?,
            })
        })?;
        rows.collect()
    }

    pub fn upsert_note(&self, id: Option<i64>, title: &str, content: &str, pinned: bool) -> Result<Note> {
        let now = chrono::Utc::now().to_rfc3339();
        let conn = self.conn.lock().unwrap();
        if let Some(existing_id) = id {
            conn.execute(
                "UPDATE notes SET title = ?1, content = ?2, pinned = ?3, updated_at = ?4 WHERE id = ?5",
                params![title, content, pinned as i32, now, existing_id],
            )?;
            Ok(Note {
                id: existing_id,
                title: title.to_string(),
                content: content.to_string(),
                pinned,
                updated_at: now,
            })
        } else {
            conn.execute(
                "INSERT INTO notes (title, content, pinned, updated_at) VALUES (?1, ?2, ?3, ?4)",
                params![title, content, pinned as i32, now],
            )?;
            let new_id = conn.last_insert_rowid();
            Ok(Note {
                id: new_id,
                title: title.to_string(),
                content: content.to_string(),
                pinned,
                updated_at: now,
            })
        }
    }

    pub fn delete_note(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM notes WHERE id = ?1", params![id])?;
        Ok(())
    }

    // ── Todos ──────────────────────────────────────────────────────────────
    pub fn list_todos(&self) -> Result<Vec<Todo>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, title, completed, deadline, priority, category, created_at
             FROM todos ORDER BY completed ASC, CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, created_at DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Todo {
                id: row.get(0)?,
                title: row.get(1)?,
                completed: row.get::<_, i32>(2)? != 0,
                deadline: row.get(3)?,
                priority: row.get(4)?,
                category: row.get(5)?,
                created_at: row.get(6)?,
            })
        })?;
        rows.collect()
    }

    pub fn add_todo(&self, title: &str, deadline: Option<&str>, priority: &str, category: &str) -> Result<Todo> {
        let now = chrono::Utc::now().to_rfc3339();
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO todos (title, completed, deadline, priority, category, created_at) VALUES (?1, 0, ?2, ?3, ?4, ?5)",
            params![title, deadline, priority, category, now],
        )?;
        Ok(Todo {
            id: conn.last_insert_rowid(),
            title: title.to_string(),
            completed: false,
            deadline: deadline.map(|s| s.to_string()),
            priority: priority.to_string(),
            category: category.to_string(),
            created_at: now,
        })
    }

    pub fn toggle_todo(&self, id: i64, completed: bool) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE todos SET completed = ?1 WHERE id = ?2",
            params![completed as i32, id],
        )?;
        Ok(())
    }

    pub fn delete_todo(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM todos WHERE id = ?1", params![id])?;
        Ok(())
    }

    // ── File Shelf ─────────────────────────────────────────────────────────
    pub fn list_shelf_items(&self) -> Result<Vec<ShelfItem>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, name, path, is_dir, size_bytes, pinned, last_opened_at
             FROM shelf_items ORDER BY pinned DESC, last_opened_at DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(ShelfItem {
                id: row.get(0)?,
                name: row.get(1)?,
                path: row.get(2)?,
                is_dir: row.get::<_, i32>(3)? != 0,
                size_bytes: row.get::<_, i64>(4)? as u64,
                pinned: row.get::<_, i32>(5)? != 0,
                last_opened_at: row.get(6)?,
            })
        })?;
        rows.collect()
    }

    pub fn upsert_shelf_item(&self, name: &str, path: &str, is_dir: bool, size_bytes: u64, pinned: bool) -> Result<ShelfItem> {
        let now = chrono::Utc::now().to_rfc3339();
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO shelf_items (name, path, is_dir, size_bytes, pinned, last_opened_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(path) DO UPDATE SET name = ?1, size_bytes = ?4, last_opened_at = ?6",
            params![name, path, is_dir as i32, size_bytes as i64, pinned as i32, now],
        )?;
        let id: i64 = conn.query_row(
            "SELECT id FROM shelf_items WHERE path = ?1",
            params![path],
            |row| row.get(0),
        )?;
        Ok(ShelfItem {
            id,
            name: name.to_string(),
            path: path.to_string(),
            is_dir,
            size_bytes,
            pinned,
            last_opened_at: now,
        })
    }

    pub fn set_shelf_pinned(&self, id: i64, pinned: bool) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("UPDATE shelf_items SET pinned = ?1 WHERE id = ?2", params![pinned as i32, id])?;
        Ok(())
    }

    pub fn touch_shelf_item(&self, id: i64) -> Result<()> {
        let now = chrono::Utc::now().to_rfc3339();
        let conn = self.conn.lock().unwrap();
        conn.execute("UPDATE shelf_items SET last_opened_at = ?1 WHERE id = ?2", params![now, id])?;
        Ok(())
    }

    pub fn delete_shelf_item(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM shelf_items WHERE id = ?1", params![id])?;
        Ok(())
    }

    // ── Clipboard History (strictly opt-in) ────────────────────────────────
    pub fn list_clipboard(&self, limit: usize) -> Result<Vec<ClipboardEntry>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, content, pinned, created_at FROM clipboard_history
             ORDER BY pinned DESC, created_at DESC LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(ClipboardEntry {
                id: row.get(0)?,
                content: row.get(1)?,
                pinned: row.get::<_, i32>(2)? != 0,
                created_at: row.get(3)?,
            })
        })?;
        rows.collect()
    }

    pub fn push_clipboard(&self, content: &str) -> Result<()> {
        let trimmed = content.trim();
        if trimmed.is_empty() || trimmed.len() > 20_000 {
            return Ok(());
        }
        let now = chrono::Utc::now().to_rfc3339();
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO clipboard_history (content, pinned, created_at)
             VALUES (?1, 0, ?2)
             ON CONFLICT(content) DO UPDATE SET created_at = ?2",
            params![content, now],
        )?;
        // Keep history lean (max 60 unpinned entries) for low RAM/disk footprint
        conn.execute(
            "DELETE FROM clipboard_history WHERE pinned = 0 AND id NOT IN (
                SELECT id FROM clipboard_history WHERE pinned = 0 ORDER BY created_at DESC LIMIT 60
             )",
            [],
        )?;
        Ok(())
    }

    pub fn toggle_clipboard_pin(&self, id: i64, pinned: bool) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE clipboard_history SET pinned = ?1 WHERE id = ?2",
            params![pinned as i32, id],
        )?;
        Ok(())
    }

    pub fn delete_clipboard_entry(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM clipboard_history WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn clear_clipboard(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM clipboard_history WHERE pinned = 0", [])?;
        Ok(())
    }

    // ── Settings Key/Value ─────────────────────────────────────────────────
    pub fn get_setting(&self, key: &str) -> Result<Option<String>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT value FROM settings WHERE key = ?1")?;
        let mut rows = stmt.query(params![key])?;
        if let Some(row) = rows.next()? {
            Ok(Some(row.get(0)?))
        } else {
            Ok(None)
        }
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = ?2",
            params![key, value],
        )?;
        Ok(())
    }
}
