import { useEffect, useState } from "react";
import { hubApi } from "../lib/tauriBridge";
import type { SystemSnapshot } from "../types/hub";

/**
 * Lazy telemetry polling: only queries the Rust backend while `active` is true,
 * keeping idle CPU/RAM near zero when the island is collapsed.
 */
export function useSystemStats(active: boolean, intervalMs = 1500) {
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [historyCpu, setHistoryCpu] = useState<number[]>([]);
  const [historyRam, setHistoryRam] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    const sample = async () => {
      try {
        const data = await hubApi.getSystemSnapshot();
        if (cancelled) return;
        setSnapshot(data);
        setError(null);
        setHistoryCpu((prev) => [...prev.slice(-29), data.cpu_percent]);
        setHistoryRam((prev) => [...prev.slice(-29), data.ram_percent]);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Telemetry unavailable");
        }
      }
    };

    void sample();
    const id = window.setInterval(sample, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [active, intervalMs]);

  return { snapshot, historyCpu, historyRam, error };
}
