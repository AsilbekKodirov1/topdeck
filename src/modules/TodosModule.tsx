import React, { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { hubApi } from "../lib/tauriBridge";
import type { Todo } from "../types/hub";

const PRIORITY_STYLE: Record<Todo["priority"], string> = {
  high: "bg-rose-500/15 text-rose-300 border-rose-500/25",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  low: "bg-sky-500/15 text-sky-300 border-sky-500/25",
};

const TodosModule: React.FC = () => {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [priority, setPriority] = useState<Todo["priority"]>("medium");
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");

  const reload = async () => setTodos(await hubApi.listTodos());

  useEffect(() => {
    void reload();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    await hubApi.addTodo(trimmed, deadline || null, priority, "General");
    setTitle("");
    setDeadline("");
    await reload();
  };

  const handleToggle = async (todo: Todo) => {
    await hubApi.toggleTodo(todo.id, !todo.completed);
    await reload();
  };

  const handleDelete = async (id: number) => {
    await hubApi.deleteTodo(id);
    await reload();
  };

  const completedCount = todos.filter((t) => t.completed).length;
  const pct = todos.length > 0 ? Math.round((completedCount / todos.length) * 100) : 0;

  const visible = todos.filter((t) => {
    if (filter === "active") return !t.completed;
    if (filter === "done") return t.completed;
    return true;
  });

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Daily overview + progress bar */}
      <div className="glass-card flex items-center justify-between gap-4 rounded-2xl px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-zinc-100">
            Daily Overview
          </span>
          <span className="text-[11px] text-zinc-400">
            {completedCount}/{todos.length} completed
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-sky-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="w-8 text-right font-mono text-[11px] text-sky-300">
            {pct}%
          </span>
        </div>
      </div>

      {/* Add form */}
      <form onSubmit={(e) => void handleAdd(e)} className="flex items-center gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task…"
          className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-sky-400/60"
        />
        <input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          className="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] text-zinc-300 outline-none"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as Todo["priority"])}
          className="rounded-xl border border-white/10 bg-zinc-900 px-2.5 py-2 text-[11px] text-zinc-200 outline-none"
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button
          type="submit"
          className="flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Filter pills */}
      <div className="flex items-center gap-1.5">
        {(["all", "active", "done"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 text-[11px] font-medium capitalize transition-colors ${
              filter === f
                ? "bg-white/[0.14] text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Task list */}
      <div className="slim-scroll flex-1 space-y-1.5 overflow-y-auto pr-1">
        {visible.length === 0 ? (
          <p className="py-10 text-center text-xs text-zinc-500">
            No tasks in this view
          </p>
        ) : (
          visible.map((todo) => (
            <div
              key={todo.id}
              className="glass-card flex items-center justify-between gap-2 rounded-xl px-3 py-2"
            >
              <button
                type="button"
                onClick={() => void handleToggle(todo)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    todo.completed
                      ? "border-sky-400 bg-sky-400 text-slate-950"
                      : "border-white/25 bg-transparent"
                  }`}
                >
                  {todo.completed && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span
                  className={`truncate text-xs ${
                    todo.completed
                      ? "text-zinc-500 line-through"
                      : "text-zinc-100"
                  }`}
                >
                  {todo.title}
                </span>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                {todo.deadline && (
                  <span className="font-mono text-[10px] text-zinc-400">
                    {todo.deadline}
                  </span>
                )}
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${PRIORITY_STYLE[todo.priority]}`}
                >
                  {todo.priority}
                </span>
                <button
                  type="button"
                  onClick={() => void handleDelete(todo.id)}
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

export default TodosModule;
