import { invoke } from "@tauri-apps/api/core";
import type {
  ClipboardEntry,
  MediaInfo,
  Note,
  QuickStatus,
  ShelfItem,
  SystemSnapshot,
  Todo,
} from "../types/hub";

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window
  );
}

const LOCAL_PREFIX = "topdeck_local_";

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore storage quota issues
  }
}

export const hubApi = {
  async positionTopCenter(width: number, height: number): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("position_top_center", { width, height });
    }
  },

  async setClickThrough(ignore: boolean): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("set_click_through", { ignore });
    }
  },

  async getSystemSnapshot(): Promise<SystemSnapshot> {
    if (isTauriRuntime()) {
      return invoke<SystemSnapshot>("get_system_snapshot");
    }
    throw new Error("Hardware telemetry requires the Tauri desktop runtime.");
  },

  async getQuickStatus(): Promise<QuickStatus> {
    if (isTauriRuntime()) {
      return invoke<QuickStatus>("get_quick_status");
    }
    return {
      battery_percent: null,
      battery_charging: false,
      wifi_connected: typeof navigator !== "undefined" ? navigator.onLine : true,
      volume_percent: 60,
      muted: false,
      is_fullscreen_app: false,
    };
  },

  async openSystemShortcut(target: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("open_system_shortcut", { target });
    }
  },

  async getMediaState(): Promise<MediaInfo> {
    if (isTauriRuntime()) {
      return invoke<MediaInfo>("get_media_state");
    }
    return {
      title: "",
      artist: "",
      album: "",
      is_playing: false,
      volume_percent: 60,
      muted: false,
      has_session: false,
      source_app: "",
    };
  },

  async controlMedia(action: "toggle" | "next" | "prev"): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("control_media", { action });
    }
  },

  async setMasterVolume(percent: number): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("set_master_volume", { percent: Math.round(percent) });
    }
  },

  async toggleMasterMute(): Promise<boolean> {
    if (isTauriRuntime()) {
      return invoke<boolean>("toggle_master_mute");
    }
    return false;
  },

  // Notes
  async listNotes(): Promise<Note[]> {
    if (isTauriRuntime()) {
      return invoke<Note[]>("list_notes");
    }
    return readLocal<Note[]>("notes", []);
  },

  async saveNote(
    id: number | null,
    title: string,
    content: string,
    pinned: boolean
  ): Promise<Note> {
    if (isTauriRuntime()) {
      return invoke<Note>("save_note", { id, title, content, pinned });
    }
    const notes = readLocal<Note[]>("notes", []);
    const now = new Date().toISOString();
    if (id !== null) {
      const updated = notes.map((n) =>
        n.id === id ? { ...n, title, content, pinned, updated_at: now } : n
      );
      writeLocal("notes", updated);
      return updated.find((n) => n.id === id)!;
    }
    const next: Note = {
      id: Date.now(),
      title,
      content,
      pinned,
      updated_at: now,
    };
    writeLocal("notes", [next, ...notes]);
    return next;
  },

  async deleteNote(id: number): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("delete_note", { id });
      return;
    }
    const notes = readLocal<Note[]>("notes", []);
    writeLocal(
      "notes",
      notes.filter((n) => n.id !== id)
    );
  },

  // Todos
  async listTodos(): Promise<Todo[]> {
    if (isTauriRuntime()) {
      return invoke<Todo[]>("list_todos");
    }
    return readLocal<Todo[]>("todos", []);
  },

  async addTodo(
    title: string,
    deadline: string | null,
    priority: "high" | "medium" | "low",
    category: string
  ): Promise<Todo> {
    if (isTauriRuntime()) {
      return invoke<Todo>("add_todo", { title, deadline, priority, category });
    }
    const todos = readLocal<Todo[]>("todos", []);
    const next: Todo = {
      id: Date.now(),
      title,
      completed: false,
      deadline,
      priority,
      category,
      created_at: new Date().toISOString(),
    };
    writeLocal("todos", [next, ...todos]);
    return next;
  },

  async toggleTodo(id: number, completed: boolean): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("toggle_todo", { id, completed });
      return;
    }
    const todos = readLocal<Todo[]>("todos", []);
    writeLocal(
      "todos",
      todos.map((t) => (t.id === id ? { ...t, completed } : t))
    );
  },

  async deleteTodo(id: number): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("delete_todo", { id });
      return;
    }
    const todos = readLocal<Todo[]>("todos", []);
    writeLocal(
      "todos",
      todos.filter((t) => t.id !== id)
    );
  },

  // File Shelf
  async listShelfItems(): Promise<ShelfItem[]> {
    if (isTauriRuntime()) {
      return invoke<ShelfItem[]>("list_shelf_items");
    }
    return readLocal<ShelfItem[]>("shelf", []);
  },

  async addShelfItem(path: string, pinned = true): Promise<ShelfItem> {
    if (isTauriRuntime()) {
      return invoke<ShelfItem>("add_shelf_item", { path, pinned });
    }
    const items = readLocal<ShelfItem[]>("shelf", []);
    const name = path.split(/[/\\]/).pop() || path;
    const item: ShelfItem = {
      id: Date.now(),
      name,
      path,
      is_dir: !name.includes("."),
      size_bytes: 0,
      pinned,
      last_opened_at: new Date().toISOString(),
    };
    writeLocal("shelf", [item, ...items.filter((i) => i.path !== path)]);
    return item;
  },

  async openShelfItem(id: number, path: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("open_shelf_item", { id, path });
    }
  },

  async toggleShelfPin(id: number, pinned: boolean): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("toggle_shelf_pin", { id, pinned });
      return;
    }
    const items = readLocal<ShelfItem[]>("shelf", []);
    writeLocal(
      "shelf",
      items.map((i) => (i.id === id ? { ...i, pinned } : i))
    );
  },

  async removeShelfItem(id: number): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("remove_shelf_item", { id });
      return;
    }
    const items = readLocal<ShelfItem[]>("shelf", []);
    writeLocal(
      "shelf",
      items.filter((i) => i.id !== id)
    );
  },

  // Clipboard (opt-in)
  async listClipboardHistory(): Promise<ClipboardEntry[]> {
    if (isTauriRuntime()) {
      return invoke<ClipboardEntry[]>("list_clipboard_history");
    }
    return readLocal<ClipboardEntry[]>("clipboard", []);
  },

  async setClipboardConsent(enabled: boolean): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("set_clipboard_consent", { enabled });
    }
  },

  async copyClipboardText(text: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("copy_clipboard_text", { text });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
    }
  },

  async toggleClipboardPin(id: number, pinned: boolean): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("toggle_clipboard_pin", { id, pinned });
      return;
    }
    const list = readLocal<ClipboardEntry[]>("clipboard", []);
    writeLocal(
      "clipboard",
      list.map((e) => (e.id === id ? { ...e, pinned } : e))
    );
  },

  async deleteClipboardEntry(id: number): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("delete_clipboard_entry", { id });
      return;
    }
    const list = readLocal<ClipboardEntry[]>("clipboard", []);
    writeLocal(
      "clipboard",
      list.filter((e) => e.id !== id)
    );
  },

  async clearClipboardHistory(): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("clear_clipboard_history");
      return;
    }
    const list = readLocal<ClipboardEntry[]>("clipboard", []);
    writeLocal(
      "clipboard",
      list.filter((e) => e.pinned)
    );
  },

  // Settings
  async getSetting(key: string): Promise<string | null> {
    if (isTauriRuntime()) {
      return invoke<string | null>("get_setting", { key });
    }
    return localStorage.getItem(LOCAL_PREFIX + "setting_" + key);
  },

  async setSetting(key: string, value: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("set_setting", { key, value });
      return;
    }
    localStorage.setItem(LOCAL_PREFIX + "setting_" + key, value);
  },
};
