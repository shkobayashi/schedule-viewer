import { clamp, daysBetween, parseDate } from "./dates";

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
  const x = dayIdx * pxPerDay;
  return clamp(x - 40, 0, maxScrollX);
}

export const CHART_BAR_SCROLL_MARGIN = 40;

/** バー全体が収まるときは内側に収め、収まらないときは開始を余白付きで見せる。すでに満たしていれば scrollX を変えない。 */
export function scrollXToFitTaskBarInViewport(
  taskStart: Date,
  barWidthPx: number,
  currentScrollX: number,
  timelineStart: Date,
  totalDays: number,
  pxPerDay: number,
  viewportWidth: number,
  margin = CHART_BAR_SCROLL_MARGIN,
): number {
  const maxScrollX = Math.max(0, totalDays * pxPerDay - viewportWidth);
  if (maxScrollX <= 0 || pxPerDay <= 0 || viewportWidth <= 0) {
    return clamp(currentScrollX, 0, maxScrollX);
  }

  const barLeft = daysBetween(timelineStart, taskStart) * pxPerDay;
  const barRight = barLeft + barWidthPx;
  const viewLeft = currentScrollX;
  const viewRight = currentScrollX + viewportWidth;
  const innerLeft = viewLeft + margin;
  const innerRight = viewRight - margin;
  const maxInnerWidth = viewportWidth - 2 * margin;

  if (barWidthPx <= maxInnerWidth) {
    if (barLeft >= innerLeft && barRight <= innerRight) {
      return currentScrollX;
    }
    if (barRight > innerRight) {
      return clamp(barRight - (viewportWidth - margin), 0, maxScrollX);
    }
    if (barLeft < innerLeft) {
      return clamp(barLeft - margin, 0, maxScrollX);
    }
    return currentScrollX;
  }

  if (barLeft >= innerLeft && barLeft <= innerRight) {
    return currentScrollX;
  }
  return clamp(barLeft - margin, 0, maxScrollX);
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
  const barLeft = daysBetween(timelineStart, taskStart) * pxPerDay;
  const barRight = barLeft + barWidthPx;
  const viewLeft = currentScrollX;
  const viewRight = currentScrollX + viewportWidth;
  if (barRight > viewLeft && barLeft < viewRight) {
    return currentScrollX;
  }
  return clamp(barLeft - 40, 0, maxScrollX);
}
