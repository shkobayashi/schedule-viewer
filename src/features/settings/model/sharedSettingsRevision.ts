// 責務: 共有設定の改訂キーと、他ウィンドウへ渡す通知の形を持つ。
export const SETTINGS_REVISION_KEY = "schedule-viewer/settings-revision";

/** Cross-webview signal when app-scope shared settings change (catalogs, theme, auto-update). */
export const SHARED_SETTINGS_REVISION_EVENT = "shared-settings-revision";

export type SharedSettingsRevisionPayload = {
  key: string;
  /** Window that performed the bump; peers refresh, emitter already updated locally. */
  sourceLabel: string;
  revision: string;
};
