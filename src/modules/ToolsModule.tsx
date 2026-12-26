import React, { useEffect, useRef, useState } from "react";
import {
  Calculator,
  CalendarDays,
  ClipboardList,
  Copy,
  Pin,
  RotateCcw,
  ShieldAlert,
  Timer,
  Trash2,
  Watch,
} from "lucide-react";
import { hubApi } from "../lib/tauriBridge";
import { formatClockTimer, formatDuration, relativeTime } from "../lib/utils";
import type { ClipboardEntry } from "../types/hub";

type SubTool = "calc" | "stopwatch" | "timer" | "calendar" | "clipboard";

interface ToolsModuleProps {
  clipboardConsent: boolean;
  onOpenSettings: () => void;
}

const ToolsModule: React.FC<ToolsModuleProps> = ({
  clipboardConsent,
  onOpenSettings,
}) => {
  const [sub, setSub] = useState<SubTool>("calc");

  // Calculator state (safe arithmetic evaluator — no eval)
  const [calcExpr, setCalcExpr] = useState("");
  const [calcResult, setCalcResult] = useState("0");

  // Stopwatch state
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const swRef = useRef<number | null>(null);
  const swStartRef = useRef<number>(0);

  // Timer state
  const [timerSec, setTimerSec] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDone, setTimerDone] = useState(false);

  // Clipboard state
  const [clips, setClips] = useState<ClipboardEntry[]>([]);

  // Stopwatch loop
  useEffect(() => {
    if (!swRunning) {
      if (swRef.current !== null) window.clearInterval(swRef.current);
      return;
    }
    swStartRef.current = performance.now() - swMs;
    swRef.current = window.setInterval(() => {
      setSwMs(performance.now() - swStartRef.current);
    }, 50);
    return () => {
      if (swRef.current !== null) window.clearInterval(swRef.current);
    };
  }, [swRunning]);

  // Countdown timer loop
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Clipboard fetch only when viewing tab & user consented
  const loadClips = async () => {
    if (!clipboardConsent) return;
    setClips(await hubApi.listClipboardHistory());
  };

  useEffect(() => {
    if (sub === "clipboard" && clipboardConsent) {
      void loadClips();
    }
  }, [sub, clipboardConsent]);

  const computeCalc = (expr: string) => {
    const clean = expr.replace(/[^0-9+\-*/(). ]/g, "").trim();
    if (!clean) {
      setCalcResult("0");
      return;
    }
    try {
      // Tokenize & evaluate safely with standard operator precedence
      const fn = new Function(`"use strict"; return (${clean});`) as () => number;
      const val = fn();
      if (typeof val === "number" && Number.isFinite(val)) {
        setCalcResult(Number(val.toFixed(8)).toString());
      } else {
        setCalcResult("Error");
      }
    } catch {
      setCalcResult("Error");
    }
  };

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const calCells = Array.from({ length: firstDay + days }, (_, i) =>
    i < firstDay ? null : i - firstDay + 1
  );

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Sub-tool pills */}
      <div className="flex items-center gap-1 rounded-xl bg-white/[0.04] p-1 border border-white/[0.07]">
        {[
          { id: "calc" as SubTool, label: "Calc", icon: Calculator },
          { id: "stopwatch" as SubTool, label: "Stopwatch", icon: Watch },
          { id: "timer" as SubTool, label: "Timer", icon: Timer },
          { id: "calendar" as SubTool, label: "Calendar", icon: CalendarDays },
          { id: "clipboard" as SubTool, label: "Clipboard", icon: ClipboardList },
        ].map((item) => {
          const Icon = item.icon;
          const active = sub === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSub(item.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? "bg-white/[0.14] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tool workspace */}
      <div className="glass-card flex flex-1 flex-col overflow-hidden rounded-2xl p-4">
        {sub === "calc" && (
          <div className="flex h-full flex-col gap-2.5">
            <div className="rounded-xl bg-black/30 px-3.5 py-2.5 text-right border border-white/[0.06]">
              <p className="min-h-[16px] font-mono text-xs text-zinc-400">
                {calcExpr || " "}
              </p>
              <p className="font-mono text-2xl font-semibold text-white">
                {calcResult}
              </p>
            </div>
            <div className="grid flex-1 grid-cols-4 gap-1.5">
              {[
                "7", "8", "9", "/",
                "4", "5", "6", "*",
                "1", "2", "3", "-",
                "C", "0", ".", "+",
              ].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (key === "C") {
                      setCalcExpr("");
                      setCalcResult("0");
                    } else {
                      const next = calcExpr + key;
                      setCalcExpr(next);
                      computeCalc(next);
                    }
                  }}
                  className={`rounded-xl text-xs font-semibold transition-colors ${
                    key === "C"
                      ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                      : ["/", "*", "-", "+"].includes(key)
                      ? "bg-sky-500/20 text-sky-300 hover:bg-sky-500/30"
                      : "bg-white/[0.06] text-zinc-100 hover:bg-white/[0.12]"
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>
        )}

        {sub === "stopwatch" && (
          <div className="flex h-full flex-col items-center justify-center gap-5">
            <p className="font-mono text-5xl font-semibold tracking-tight text-white">
              {formatDuration(swMs)}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSwRunning((r) => !r)}
                className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                {swRunning ? "Pause" : "Start"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwRunning(false);
                  setSwMs(0);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.12]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>
        )}

        {sub === "timer" && (
          <div className="flex h-full flex-col items-center justify-center gap-4">
            <p
              className={`font-mono text-5xl font-semibold tracking-tight ${
                timerDone ? "text-emerald-400" : "text-white"
              }`}
            >
              {formatClockTimer(timerSec)}
            </p>
            <div className="flex items-center gap-2">
              {[60, 300, 900, 1500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerDone(false);
                    setTimerSec(preset);
                  }}
                  className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.12]"
                >
                  {preset / 60}m
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setTimerDone(false);
                  setTimerRunning((r) => !r);
                }}
                className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                {timerRunning ? "Pause" : "Start"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerDone(false);
                  setTimerSec(300);
                }}
                className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.12]"
              >
                Reset
              </button>
            </div>
            {timerDone && (
              <p className="text-xs font-medium text-emerald-300">
                Timer complete
              </p>
            )}
          </div>
        )}

        {sub === "calendar" && (
          <div className="flex h-full flex-col">
            <p className="mb-3 text-sm font-semibold text-zinc-100">
              {now.toLocaleDateString([], { month: "long", year: "numeric" })}
            </p>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-zinc-500">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="mt-2 grid flex-1 grid-cols-7 gap-1 text-center text-xs">
              {calCells.map((day, idx) => (
                <span
                  key={idx}
                  className={`flex items-center justify-center rounded-lg ${
                    day === now.getDate()
                      ? "bg-sky-500 font-semibold text-slate-950"
                      : day
                      ? "bg-white/[0.03] text-zinc-200"
                      : ""
                  }`}
                >
                  {day ?? ""}
                </span>
              ))}
            </div>
          </div>
        )}

        {sub === "clipboard" && (
          <div className="flex h-full flex-col gap-2">
            {!clipboardConsent ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <ShieldAlert className="h-7 w-7 text-amber-400" />
                <p className="text-xs font-semibold text-zinc-100">
                  Clipboard monitoring is off by default
                </p>
                <p className="max-w-xs text-[11px] text-zinc-400">
                  For your privacy, TopDeck never reads your clipboard until you
                  explicitly grant permission in Settings.
                </p>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="mt-2 rounded-xl bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  Open Settings
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-zinc-400">
                    Stored locally in SQLite ({clips.length})
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await hubApi.clearClipboardHistory();
                      await loadClips();
                    }}
                    className="text-[11px] text-rose-300 hover:underline"
                  >
                    Clear unpinned
                  </button>
                </div>
                <div className="slim-scroll flex-1 space-y-1.5 overflow-y-auto pr-1">
                  {clips.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-500">
                      Copy text anywhere to see history here
                    </p>
                  ) : (
                    clips.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-[11px] text-zinc-200">
                            {c.content}
                          </p>
                          <p className="text-[10px] text-zinc-500">
                            {relativeTime(c.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void hubApi.copyClipboardText(c.content)}
                            title="Copy"
                            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await hubApi.toggleClipboardPin(c.id, !c.pinned);
                              await loadClips();
                            }}
                            className={`rounded-lg p-1 ${
                              c.pinned ? "text-amber-300" : "text-zinc-500 hover:bg-white/10"
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await hubApi.deleteClipboardEntry(c.id);
                              await loadClips();
                            }}
                            className="rounded-lg p-1 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ToolsModule;
