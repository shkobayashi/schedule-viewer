/**
 * FILE-05（2026-12-07 方針 B）: 意図的な1枚閉じで未保存なら破棄確認を出す。
 * 終了相当（確認なし・控えを書く・行を残す）かどうかの正本は Rust の
 * `window_close_quit_equivalent`（`quit_active` / `quitting` / `update_active` / `updating`）。
 * このモジュールは同じ式の単体テスト用。
 */

export type WindowCloseIntentInput = {
  applicationQuitting: boolean;
  applicationUpdating: boolean;
  quitActive: boolean;
  updateActive: boolean;
};

/** Rust `session_quit_equivalent_close` と同じ論理。 */
export function isQuitEquivalentWindowClose(
  input: WindowCloseIntentInput,
): boolean {
  return (
    input.applicationQuitting ||
    input.applicationUpdating ||
    input.quitActive ||
    input.updateActive
  );
}

export function shouldPromptDiscardBeforeWindowClose(
  isScheduleDirty: boolean,
  quitEquivalent: boolean,
): boolean {
  if (!isScheduleDirty) return false;
  return !quitEquivalent;
}