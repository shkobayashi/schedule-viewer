import { emit } from "@tauri-apps/api/event";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export const SETTINGS_REVISION_KEY = "schedule-viewer/settings-revision";

/** Cross-webview signal when app-scope shared settings change (catalogs, theme, auto-update). */
export const SHARED_SETTINGS_REVISION_EVENT = "shared-settings-revision";

export type SharedSettingsRevisionPayload = {
  key: string;
  /** Window that performed the bump; peers refresh, emitter already updated locally. */
  sourceLabel: string;
  revision: string;
};

export function bumpSharedSettingsRevision(): void {
  const revision = String(Date.now());
  try {
    localStorage.setItem(SETTINGS_REVISION_KEY, revision);
  } catch {
    // ignore quota errors
    return;
  }
  if (isTauri()) {
    void emit<SharedSettingsRevisionPayload>(SHARED_SETTINGS_REVISION_EVENT, {
      key: SETTINGS_REVISION_KEY,
      sourceLabel: getCurrentWindow().label,
      revision,
    });
  }
}