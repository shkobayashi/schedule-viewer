/**
 * FILE-05（2026-12-07 方針 B）: 未保存確認を出さず終了と同じ控えにするのは、
 * アプリ終了（macOS の ⌘Q・終了メニュー等）と更新の入れ直しだけである。
 * それ以外の閉じ方（最後の1枚を Win/Linux で × や Alt+F4 から閉じる含む）は
 * すべて意図的な1枚閉じで、未保存なら破棄確認を出す。
 */

export type WindowCloseIntentInput = {
  applicationQuitting: boolean;
  applicationUpdating: boolean;
};

/** 終了・更新と同じ控えの扱いにする閉じ方か（未保存確認を出さない側）。 */
export function isQuitEquivalentWindowClose(
  input: WindowCloseIntentInput,
): boolean {
  return input.applicationQuitting || input.applicationUpdating;
}

export function shouldPromptDiscardBeforeWindowClose(
  isScheduleDirty: boolean,
  input: WindowCloseIntentInput,
): boolean {
  if (!isScheduleDirty) return false;
  return !isQuitEquivalentWindowClose(input);
}