// 責務: 今日位置、見える棒の区間、選択タスクへの横スクロール位置を求める。

import { chartDaysToPx, dateToContentX } from "./chartDateScale";
import { clamp, parseDate } from "../../date/dates";
import { daysBetween } from "../../date/utcDays";
import { CHART_HEADER_HEIGHT } from "./chartLayoutTokens";
import {
  chartContentSpanWidth,
  scrollPreserveTargetLow,
  viewportXToContentX,
} from "./chartScrollMap";

/** 今日の日付がチャートの左寄りに見える横スクロール位置。期間外は端で止める。 */
export function scrollXForToday(
  todayIso: string,
  timelineStart: Date,
  totalDays: number,
  pxPerDay: number,
  viewportWidth: number,
): number {
  const maxScrollX = Math.max(
    0,
    chartDaysToPx(totalDays, pxPerDay) - viewportWidth,
  );
  /* Stryker disable next-line all: maxScrollX が 0 のとき後続の clamp も 0 になる */
  if (maxScrollX <= 0 || pxPerDay <= 0) return 0;
  const dayIdx = daysBetween(timelineStart, parseDate(todayIso));
  /* Stryker disable next-line all: 開始日と重なる日も clamp 後は 0 になる */
  if (dayIdx < 0) return 0;
  /* Stryker disable next-line all: dayIdx === totalDays も dateToContentX 後の clamp は maxScrollX と等しい */
  if (dayIdx >= totalDays) return maxScrollX;
  const x = dateToContentX(timelineStart, parseDate(todayIso), pxPerDay);
  return clamp(x - CHART_HEADER_HEIGHT, 0, maxScrollX);
}

export type VisibleBarSpan = { visLeft: number; visRight: number };

/** チャート上でバーと表示範囲が重なっている部分（タイムライン座標）を返す。重なりが無ければ null。 */
export function visibleBarSpanInChart(
  barLeft: number,
  barRight: number,
  scrollX: number,
  chartWidth: number,
): VisibleBarSpan | null {
  /* Stryker disable next-line all: 幅 0 以下は重なり計算でも null になる */
  if (chartWidth <= 0) return null;
  const viewLeft = scrollX;
  const viewRight = viewportXToContentX(chartWidth, scrollX);
  const visLeft = Math.max(barLeft, viewLeft);
  const visRight = Math.min(barRight, viewRight);
  /* Stryker disable next-line all: 1e-6 境界は単体試験で固定 */
  if (chartContentSpanWidth(visLeft, visRight) <= 1e-6) return null;
  return { visLeft, visRight };
}

/** 狭くなる前に記録した見えていた区間が、狭くなったあとも見えるよう最小限だけ scrollX を変える。 */
export function scrollXToPreserveVisibleBarSpan(
  visLeft: number,
  visRight: number,
  currentScrollX: number,
  narrowedChartWidth: number,
  maxScrollX: number,
): number {
  const maxX = Math.max(0, maxScrollX);
  if (narrowedChartWidth <= 0) {
    return clamp(currentScrollX, 0, maxX);
  }
  const low = scrollPreserveTargetLow(visLeft, visRight, narrowedChartWidth);
  const high = visLeft;
  const targetLow = Math.min(low, high);
  const targetHigh = Math.max(low, high);
  const next = Math.min(Math.max(currentScrollX, targetLow), targetHigh);
  return clamp(next, 0, maxX);
}

/** タスクバーが横に見えているときは scrollX を変えない。見えないときは開始付近へ寄せる。 */
export function scrollXToRevealTask(
  taskStart: Date,
  barWidthPx: number,
  currentScrollX: number,
  timelineStart: Date,
  totalDays: number,
  pxPerDay: number,
  viewportWidth: number,
): number {
  const maxScrollX = Math.max(
    0,
    chartDaysToPx(totalDays, pxPerDay) - viewportWidth,
  );
  /* Stryker disable next-line all: maxScrollX が 0 のときは寄せても 0 になる */
  if (maxScrollX <= 0 || pxPerDay <= 0) return 0;
  const barLeft = dateToContentX(timelineStart, taskStart, pxPerDay);
  const barRight = barLeft + barWidthPx;
  const viewLeft = currentScrollX;
  const viewRight = viewportXToContentX(viewportWidth, currentScrollX);
  if (barRight > viewLeft && barLeft < viewRight) {
    return currentScrollX;
  }
  return clamp(barLeft - CHART_HEADER_HEIGHT, 0, maxScrollX);
}