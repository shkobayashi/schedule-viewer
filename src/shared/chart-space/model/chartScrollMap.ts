// 責務: チャート横方向の内容 x と表示 x の対応と、表示位置からの暦日・日インデックスを求める。

import { addDays, isoDate } from "../../date/utcDays";

export function contentXToViewportX(contentX: number, scrollX: number): number {
  return contentX - scrollX;
}

export function viewportXToContentX(viewportX: number, scrollX: number): number {
  return viewportX + scrollX;
}

/** 内容座標の閉区間 [left, right] の幅。 */
export function chartContentSpanWidth(left: number, right: number): number {
  return right - left;
}

/** 見えていた棒の区間を保つときの scrollX 下限候補。 */
export function scrollPreserveTargetLow(
  visLeft: number,
  visRight: number,
  narrowedChartWidth: number,
): number {
  const spanWidth = chartContentSpanWidth(visLeft, visRight);
  if (spanWidth <= narrowedChartWidth + 1e-6) {
    return visRight - narrowedChartWidth;
  }
  return visLeft - narrowedChartWidth + 1;
}

/**
 * 表示 x が含まれる日のインデックス（timelineStart からの暦日数）。
 * pxPerDay が正でない、または座標が非有限なら null。
 */
export function chartDayIndexAtViewportX(
  scrollX: number,
  pxPerDay: number,
  viewportX: number,
): number | null {
  if (!(pxPerDay > 0) || !Number.isFinite(viewportX) || !Number.isFinite(scrollX)) {
    return null;
  }
  return Math.floor((viewportX + scrollX) / pxPerDay + 1e-6);
}

/**
 * チャート上の横位置が含まれる暦日。日の左端を含み、次の日の左端は含まない。
 * 日インデックスが 0 未満、または totalDays 以上、pxPerDay が 0 以下なら null。
 */
export function isoDateAtChartX(
  timelineStart: Date,
  scrollX: number,
  pxPerDay: number,
  chartX: number,
  totalDays: number,
): string | null {
  const dayIndex = chartDayIndexAtViewportX(scrollX, pxPerDay, chartX) ?? -1;
  if (dayIndex < 0 || dayIndex >= totalDays) return null;
  return isoDate(addDays(timelineStart, dayIndex));
}

/** 日・週・月ヘッダーの左上ラベル用。スクロール位置からアンカー日の index を求める。 */
export function timelineHeaderScrollAnchorDay(
  scrollX: number,
  pxPerDay: number,
  totalDays: number,
): number {
  return Math.max(
    0,
    Math.min(totalDays - 1, Math.floor(scrollX / Math.max(pxPerDay, 0.001))),
  );
}

/** 横スクロール位置から、ループすべき日インデックスの範囲（両端含む）。 */
export function visibleDayIndexRange(
  scrollX: number,
  pxPerDay: number,
  width: number,
  totalDays: number,
  marginPx = 120,
): { start: number; end: number } {
  if (pxPerDay <= 0) {
    return { start: 0, end: totalDays };
  }
  const start = Math.max(0, Math.floor((scrollX - marginPx) / pxPerDay));
  const end = Math.min(
    totalDays,
    Math.ceil((scrollX + width + marginPx) / pxPerDay),
  );
  return { start, end };
}