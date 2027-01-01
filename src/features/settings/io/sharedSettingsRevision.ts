// 責務: 共有設定の改訂を localStorage に書き、他ウィンドウへ知らせる。
import { emit } from "@tauri-apps/api/event";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  SETTINGS_REVISION_KEY,
  SHARED_SETTINGS_REVISION_EVENT,
  type SharedSettingsRevisionPayload,
} from "../model/sharedSettingsRevision";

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
