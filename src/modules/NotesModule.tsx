import React, { useEffect, useRef, useState } from "react";
import { Pin, Plus, Trash2 } from "lucide-react";
import { hubApi } from "../lib/tauriBridge";
import { relativeTime } from "../lib/utils";
import type { Note } from "../types/hub";

const NotesModule: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [pinned, setPinned] = useState(false);
  const [savedLabel, setSavedLabel] = useState("Saved");
  const saveTimer = useRef<number | null>(null);

  const load = async () => {
    const data = await hubApi.listNotes();
    setNotes(data);
    if (data.length > 0 && selectedId === null) {
      const first = data[0];
      setSelectedId(first.id);
      setTitle(first.title);
      setContent(first.content);
      setPinned(first.pinned);
    }
  };

  useEffect(() => {
    void load();
    return () => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    };
  }, []);

  const scheduleAutosave = (
    nextId: number | null,
    nextTitle: string,
    nextContent: string,
    nextPinned: boolean
  ) => {
    setSavedLabel("Saving…");
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      const saved = await hubApi.saveNote(
        nextId,
        nextTitle.trim() || "Untitled note",
        nextContent,
        nextPinned
      );
      setSelectedId(saved.id);
      const list = await hubApi.listNotes();
      setNotes(list);
      setSavedLabel("Saved");
    }, 350);
  };

  const handleCreate = async () => {
    const created = await hubApi.saveNote(null, "Untitled note", "", false);
    const list = await hubApi.listNotes();
    setNotes(list);
    setSelectedId(created.id);
    setTitle(created.title);
    setContent(created.content);
    setPinned(created.pinned);
    setSavedLabel("Saved");
  };

  const handleSelect = (note: Note) => {
    setSelectedId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setPinned(note.pinned);
    setSavedLabel("Saved");
  };

  const handleDelete = async (id: number) => {
    await hubApi.deleteNote(id);
    const list = await hubApi.listNotes();
    setNotes(list);
    if (list.length > 0) {
      handleSelect(list[0]);
    } else {
      setSelectedId(null);
      setTitle("");
      setContent("");
      setPinned(false);
    }
  };

  const handleTogglePin = async () => {
    if (selectedId === null) return;
    const nextPinned = !pinned;
    setPinned(nextPinned);
    await hubApi.saveNote(selectedId, title || "Untitled note", content, nextPinned);
    setNotes(await hubApi.listNotes());
  };

  return (
    <div className="grid h-full grid-cols-12 gap-3">
      {/* Note list */}
      <div className="col-span-4 glass-card flex flex-col overflow-hidden rounded-2xl p-2.5">
        <button
          type="button"
          onClick={() => void handleCreate()}
          className="mb-2 flex items-center justify-center gap-1.5 rounded-xl bg-sky-500/20 py-1.5 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-500/30"
        >
          <Plus className="h-3.5 w-3.5" />
          New Note
        </button>

        <div className="slim-scroll flex-1 space-y-1 overflow-y-auto pr-0.5">
          {notes.length === 0 ? (
            <p className="py-8 text-center text-[11px] text-zinc-500">
              No notes yet
            </p>
          ) : (
            notes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleSelect(n)}
                className={`flex w-full flex-col rounded-xl px-2.5 py-2 text-left transition-colors ${
                  selectedId === n.id
                    ? "bg-white/[0.10] text-white"
                    : "text-zinc-300 hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-medium">
                    {n.title || "Untitled note"}
                  </span>
                  {n.pinned && <Pin className="h-3 w-3 shrink-0 text-amber-300" />}
                </div>
                <span className="mt-0.5 text-[10px] text-zinc-500">
                  {relativeTime(n.updated_at)}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Editor */}
      <div className="col-span-8 glass-card flex flex-col rounded-2xl p-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2">
          <input
            type="text"
            value={title}
            placeholder="Note title…"
            onChange={(e) => {
              const v = e.target.value;
              setTitle(v);
              scheduleAutosave(selectedId, v, content, pinned);
            }}
            className="w-full bg-transparent text-sm font-semibold text-zinc-100 placeholder-zinc-500 outline-none"
          />
          <div className="flex items-center gap-1 shrink-0">
            <span className="mr-1 text-[10px] text-zinc-500">{savedLabel}</span>
            <button
              type="button"
              onClick={() => void handleTogglePin()}
              title={pinned ? "Unpin note" : "Pin note"}
              disabled={selectedId === null}
              className={`rounded-lg p-1.5 transition-colors disabled:opacity-40 ${
                pinned
                  ? "bg-amber-500/20 text-amber-300"
                  : "text-zinc-400 hover:bg-white/10"
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => selectedId !== null && void handleDelete(selectedId)}
              title="Delete note"
              disabled={selectedId === null}
              className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <textarea
          value={content}
          placeholder="Start typing — saves automatically to local SQLite…"
          onChange={(e) => {
            const v = e.target.value;
            setContent(v);
            scheduleAutosave(selectedId, title, v, pinned);
          }}
          className="slim-scroll mt-2.5 flex-1 resize-none bg-transparent text-xs leading-relaxed text-zinc-200 placeholder-zinc-500 outline-none"
        />
      </div>
    </div>
  );
};

export default NotesModule;
