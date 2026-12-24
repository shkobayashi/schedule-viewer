// 責務: チャート吹き出しの横座標を、表示座標と内容座標のあいだで揃える。

import { contentXToViewportX } from "../../../shared/chart-space/model/chartScrollMap";

export type ChartBubbleXSpace = "viewport" | "content";

/** content のときだけ scrollX を 1 回引く。viewport のときは x をそのまま返す。 */
export function chartBubbleViewportX(
  x: number,
  scrollX: number,
  space: ChartBubbleXSpace,
): number {
  if (space === "content") return contentXToViewportX(x, scrollX);
  return x;
}

/** left/right は space の座標。見える範囲はビューポートの 0..viewportWidth。 */
export function chartBubbleSpanVisibleInViewport(
  left: number,
  right: number,
  viewportWidth: number,
  scrollX: number,
  space: ChartBubbleXSpace,
): boolean {
  const viewLeft = chartBubbleViewportX(left, scrollX, space);
  const viewRight = viewLeft + (right - left);
  return viewRight > 0 && viewLeft < viewportWidth;
}