import { emit } from "@tauri-apps/api/event";
import { isTauri } from "@tauri-apps/api/core";

export const SETTINGS_REVISION_KEY = "schedule-viewer/settings-revision";

/** Cross-webview signal when app-scope shared settings change (catalogs, theme, auto-update). */
export const SHARED_SETTINGS_REVISION_EVENT = "shared-settings-revision";

export type SharedSettingsRevisionPayload = {
  key: string;
};

export function bumpSharedSettingsRevision(): void {
  try {
    localStorage.setItem(SETTINGS_REVISION_KEY, String(Date.now()));
  } catch {
    // ignore quota errors
  }
  if (isTauri()) {
    void emit<SharedSettingsRevisionPayload>(SHARED_SETTINGS_REVISION_EVENT, {
      key: SETTINGS_REVISION_KEY,
    });
  }
}