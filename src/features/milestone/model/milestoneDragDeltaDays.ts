// 責務: マイルストン横ドラッグの開始・終了表示 x から UTC 暦日の移動量を求める。

import { daysBetween } from "../../../shared/date/utcDays";

/** 帯上の表示 x（viewport）を日付に変換する関数。chart-space の `viewportXToDate` を渡す。 */
export function milestoneDragDeltaDays(
  viewportXToDate: (viewportX: number) => Date,
  startViewportX: number,
  endViewportX: number,
): number {
  return daysBetween(
    viewportXToDate(startViewportX),
    viewportXToDate(endViewportX),
  );
}