import React, { useEffect, useState } from "react";
import {
  FileText,
  Folder,
  FolderPlus,
  Pin,
  Trash2,
  Upload,
} from "lucide-react";
import { hubApi, isTauriRuntime } from "../lib/tauriBridge";
import { formatBytes, relativeTime } from "../lib/utils";
import type { ShelfItem } from "../types/hub";

const FileShelfModule: React.FC = () => {
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [manualPath, setManualPath] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reload = async () => setItems(await hubApi.listShelfItems());

  useEffect(() => {
    void reload();
  }, []);

  // Native Tauri drag-drop listener
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;

    (async () => {
      const { getCurrentWebview } = await import("@tauri-apps/api/webview");
      unlisten = await getCurrentWebview().onDragDropEvent(async (event) => {
        if (event.payload.type === "over") {
          setDragging(true);
        } else if (event.payload.type === "leave") {
          setDragging(false);
        } else if (event.payload.type === "drop") {
          setDragging(false);
          for (const path of event.payload.paths) {
            try {
              await hubApi.addShelfItem(path, true);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Failed to pin file");
            }
          }
          await reload();
        }
      });
    })();

    return () => {
      unlisten?.();
    };
  }, []);

  const handleBrowse = async () => {
    if (!isTauriRuntime()) {
      setError("File picker opens natively in the Windows desktop app.");
      return;
    }
    try {
      const dialog = await import("@tauri-apps/plugin-dialog");
      const selected = await dialog.open({
        multiple: true,
        directory: false,
      });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      for (const p of paths) {
        await hubApi.addShelfItem(p, true);
      }
      setError(null);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open file dialog");
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPath.trim()) return;
    try {
      await hubApi.addShelfItem(manualPath.trim(), true);
      setManualPath("");
      setError(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid file path");
    }
  };

  const handleOpen = async (item: ShelfItem) => {
    try {
      await hubApi.openShelfItem(item.id, item.path);
      setError(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open item");
    }
  };

  const handlePin = async (item: ShelfItem) => {
    await hubApi.toggleShelfPin(item.id, !item.pinned);
    await reload();
  };

  const handleRemove = async (id: number) => {
    await hubApi.removeShelfItem(id);
    await reload();
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Dropzone */}
      <div
        className={`flex items-center justify-between rounded-2xl border border-dashed px-4 py-3 transition-colors ${
          dragging
            ? "border-sky-400 bg-sky-500/10"
            : "border-white/15 bg-white/[0.025]"
        }`}
      >
        <div className="flex items-center gap-3">
          <Upload className="h-4 w-4 text-sky-400" />
          <div>
            <p className="text-xs font-medium text-zinc-100">
              Drag &amp; drop files or folders here
            </p>
            <p className="text-[10px] text-zinc-500">
              Pinned locally in SQLite for instant access
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleBrowse()}
          className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-white/[0.14]"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          Add File
        </button>
      </div>

      {/* Quick path input */}
      <form onSubmit={(e) => void handleAddManual(e)} className="flex gap-2">
        <input
          type="text"
          value={manualPath}
          onChange={(e) => setManualPath(e.target.value)}
          placeholder="Or paste a Windows path (e.g. C:\Users\You\Documents\notes.pdf)"
          className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-sky-400/50"
        />
        <button
          type="submit"
          className="rounded-xl bg-white/[0.09] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.14]"
        >
          Pin
        </button>
      </form>

      {error && <p className="text-[11px] text-rose-300">{error}</p>}

      {/* Shelf grid */}
      <div className="slim-scroll flex-1 space-y-1.5 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <p className="py-10 text-center text-xs text-zinc-500">
            Your file shelf is empty
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="glass-card-hover flex items-center justify-between gap-2 rounded-xl px-3 py-2"
            >
              <button
                type="button"
                onClick={() => void handleOpen(item)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                {item.is_dir ? (
                  <Folder className="h-4 w-4 shrink-0 text-amber-300" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-sky-400" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-100">
                    {item.name}
                  </p>
                  <p className="truncate text-[10px] text-zinc-500">
                    {item.path}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden text-[10px] text-zinc-500 sm:inline">
                  {item.is_dir ? "Folder" : formatBytes(item.size_bytes)} ·{" "}
                  {relativeTime(item.last_opened_at)}
                </span>
                <button
                  type="button"
                  onClick={() => void handlePin(item)}
                  className={`rounded-lg p-1 ${
                    item.pinned
                      ? "text-amber-300 hover:bg-amber-500/15"
                      : "text-zinc-500 hover:bg-white/10"
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleRemove(item.id)}
                  className="rounded-lg p-1 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default FileShelfModule;
