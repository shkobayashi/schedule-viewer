import { useEffect } from "react";
import { AUTO_UPDATE_LS_KEY } from "../model/autoUpdate";
import { COLOR_SCHEME_LS_KEY } from "../model/colorScheme";
import { SETTINGS_REVISION_KEY } from "../model/sharedSettingsRevision";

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
    return () => window.removeEventListener("storage", handler);
  }, [onRevision]);
}
