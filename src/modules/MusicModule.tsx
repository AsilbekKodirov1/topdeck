import React, { useCallback, useEffect, useState } from "react";
import {
  Disc3,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { hubApi, isTauriRuntime } from "../lib/tauriBridge";
import type { MediaInfo } from "../types/hub";

interface MusicModuleProps {
  active: boolean;
}

const MusicModule: React.FC<MusicModuleProps> = ({ active }) => {
  const [media, setMedia] = useState<MediaInfo>({
    title: "",
    artist: "",
    album: "",
    is_playing: false,
    volume_percent: 60,
    muted: false,
    has_session: false,
    source_app: "",
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const pollMedia = useCallback(async () => {
    try {
      const info = await hubApi.getMediaState();
      setMedia(info);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void pollMedia();
    const id = window.setInterval(pollMedia, 2000);
    return () => window.clearInterval(id);
  }, [active, pollMedia]);

  const handleAction = async (action: "toggle" | "next" | "prev") => {
    try {
      await hubApi.controlMedia(action);
      setFeedback(null);
      window.setTimeout(pollMedia, 150);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "No active media session");
    }
  };

  const handleVolume = async (val: number) => {
    setMedia((m) => ({ ...m, volume_percent: val }));
    await hubApi.setMasterVolume(val);
  };

  const handleMute = async () => {
    const muted = await hubApi.toggleMasterMute();
    setMedia((m) => ({ ...m, muted }));
  };

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="glass-card flex flex-1 items-center gap-5 rounded-2xl p-5">
        {/* Album artwork frame */}
        <div
          className={`relative flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-slate-800 via-zinc-900 to-slate-950 ${
            media.is_playing ? "shadow-lg shadow-sky-500/10" : ""
          }`}
        >
          <Disc3
            className={`h-12 w-12 text-sky-400/80 ${
              media.is_playing ? "animate-spin" : ""
            }`}
            style={{ animationDuration: "8s" }}
          />
          {media.has_session && (
            <span className="absolute bottom-2 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-zinc-300">
              {media.is_playing ? "Playing" : "Paused"}
            </span>
          )}
        </div>

        {/* Track info + controls */}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-sky-400/90">
              {media.source_app || "Windows Media Session (SMTC)"}
            </p>
            <h2 className="mt-1 truncate text-lg font-semibold text-zinc-100">
              {media.title || "No media playing"}
            </h2>
            <p className="truncate text-xs text-zinc-400">
              {media.artist ||
                (isTauriRuntime()
                  ? "Start playback in Spotify, YouTube, or any Windows player"
                  : "SMTC connects automatically on Windows 11 desktop")}
            </p>
            {media.album && (
              <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                {media.album}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void handleAction("prev")}
              title="Previous track"
              className="rounded-full border border-white/10 bg-white/[0.06] p-2.5 text-zinc-200 transition-colors hover:bg-white/[0.12]"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleAction("toggle")}
              title={media.is_playing ? "Pause" : "Play"}
              className="rounded-full bg-white px-5 py-2.5 text-slate-950 transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              {media.is_playing ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleAction("next")}
              title="Next track"
              className="rounded-full border border-white/10 bg-white/[0.06] p-2.5 text-zinc-200 transition-colors hover:bg-white/[0.12]"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
          {feedback && (
            <p className="text-[11px] text-amber-300/90">{feedback}</p>
          )}
        </div>
      </div>

      {/* Volume control strip */}
      <div className="glass-card flex items-center gap-3 rounded-2xl px-4 py-3">
        <button
          type="button"
          onClick={() => void handleMute()}
          className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/10"
        >
          {media.muted || media.volume_percent === 0 ? (
            <VolumeX className="h-4 w-4 text-rose-400" />
          ) : (
            <Volume2 className="h-4 w-4 text-sky-400" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={media.volume_percent}
          onChange={(e) => void handleVolume(Number(e.target.value))}
          className="fluent-slider flex-1"
        />
        <span className="w-10 text-right font-mono text-xs text-zinc-300">
          {media.muted ? "MUTE" : `${media.volume_percent}%`}
        </span>
      </div>
    </div>
  );
};

export default MusicModule;
