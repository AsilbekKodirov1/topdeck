import { useCallback, useEffect, useState } from "react";
import { hubApi, isTauriRuntime } from "../lib/tauriBridge";
import type { HubSettings } from "../types/hub";

const DEFAULT_SETTINGS: HubSettings = {
  hotkey: "Alt+Space",
  launchAtStartup: false,
  pauseInFullscreen: true,
  hoverDelayMs: 90,
  clipboardConsent: false,
  weatherCity: "Samarkand",
  panelOpacity: 95,
};

export function useSettings() {
  const [settings, setSettings] = useState<HubSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await hubApi.getSetting("hub_preferences");
        if (raw && active) {
          const parsed = JSON.parse(raw) as Partial<HubSettings>;
          setSettings({ ...DEFAULT_SETTINGS, ...parsed });
        }
      } catch {
        // use defaults
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<HubSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        void hubApi.setSetting("hub_preferences", JSON.stringify(next));
        if (patch.clipboardConsent !== undefined) {
          void hubApi.setClipboardConsent(patch.clipboardConsent);
        }
        return next;
      });

      if (patch.launchAtStartup !== undefined && isTauriRuntime()) {
        try {
          const autostart = await import("@tauri-apps/plugin-autostart");
          if (patch.launchAtStartup) {
            await autostart.enable();
          } else {
            await autostart.disable();
          }
        } catch {
          // handle environments without autostart capability
        }
      }
    },
    []
  );

  return { settings, updateSettings, loaded };
}
