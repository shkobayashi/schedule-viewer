import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AUTO_UPDATE_LS_KEY } from "../features/app-update/model/autoUpdate";
import { COLOR_SCHEME_LS_KEY } from "../features/settings/model/colorScheme";
import {
  SETTINGS_REVISION_KEY,
  SHARED_SETTINGS_REVISION_EVENT,
  type SharedSettingsRevisionPayload,
} from "../features/settings/model/sharedSettingsRevision";

export const SHARED_STORAGE_KEYS = new Set([
  SETTINGS_REVISION_KEY,
  COLOR_SCHEME_LS_KEY,
  AUTO_UPDATE_LS_KEY,
]);

export function useSharedSettingsRevision(
  onRevision: (key: string | null) => void,
): void {
  useEffect(() => {
    const handler = (event: StorageEvent) => {
      if (event.key == null || SHARED_STORAGE_KEYS.has(event.key)) {
        onRevision(event.key);
      }
    };
    window.addEventListener("storage", handler);

    let unlisten: (() => void) | undefined;
    let cancelled = false;
    if (isTauri()) {
      const selfLabel = getCurrentWindow().label;
      void listen<SharedSettingsRevisionPayload>(
        SHARED_SETTINGS_REVISION_EVENT,
        (event) => {
          if (event.payload.sourceLabel === selfLabel) {
            return;
          }
          onRevision(event.payload.key);
        },
      ).then((fn) => {
        if (cancelled) {
          fn();
          return;
        }
        unlisten = fn;
      });
    }

    return () => {
      cancelled = true;
      window.removeEventListener("storage", handler);
      unlisten?.();
    };
  }, [onRevision]);
}