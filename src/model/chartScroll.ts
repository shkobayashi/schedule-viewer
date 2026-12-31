import { dateToContentX } from "../shared/chart-space/model/chartDateScale";
import { clamp, parseDate } from "../shared/date/dates";
import { daysBetween } from "../shared/date/utcDays";

/** 今日の日付がチャートの左寄りに見える横スクロール位置。期間外は端で止める。 */
export function scrollXForToday(
  todayIso: string,
  timelineStart: Date,
  totalDays: number,
  pxPerDay: number,
  viewportWidth: number,
): number {
  const maxScrollX = Math.max(0, totalDays * pxPerDay - viewportWidth);
  if (maxScrollX <= 0 || pxPerDay <= 0) return 0;
  const dayIdx = daysBetween(timelineStart, parseDate(todayIso));
  if (dayIdx < 0) return 0;
  if (dayIdx >= totalDays) return maxScrollX;
  const x = dateToContentX(timelineStart, parseDate(todayIso), pxPerDay);
  return clamp(x - 40, 0, maxScrollX);
}

export type VisibleBarSpan = { visLeft: number; visRight: number };

/** チャート上でバーと表示範囲が重なっている部分（タイムライン座標）を返す。重なりが無ければ null。 */
export function visibleBarSpanInChart(
  barLeft: number,
  barRight: number,
  scrollX: number,
  chartWidth: number,
): VisibleBarSpan | null {
  if (chartWidth <= 0) return null;
  const viewLeft = scrollX;
  const viewRight = scrollX + chartWidth;
  const visLeft = Math.max(barLeft, viewLeft);
  const visRight = Math.min(barRight, viewRight);
  if (visRight - visLeft <= 1e-6) return null;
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
  const spanWidth = visRight - visLeft;
  const low =
    spanWidth <= narrowedChartWidth + 1e-6
      ? visRight - narrowedChartWidth
      : visLeft - narrowedChartWidth + 1;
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
  const maxScrollX = Math.max(0, totalDays * pxPerDay - viewportWidth);
  if (maxScrollX <= 0 || pxPerDay <= 0) return 0;
  const barLeft = dateToContentX(timelineStart, taskStart, pxPerDay);
  const barRight = barLeft + barWidthPx;
  const viewLeft = currentScrollX;
  const viewRight = currentScrollX + viewportWidth;
  if (barRight > viewLeft && barLeft < viewRight) {
    return currentScrollX;
  }
  return clamp(barLeft - 40, 0, maxScrollX);
}
