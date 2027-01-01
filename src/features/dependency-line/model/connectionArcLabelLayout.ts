// 責務: 繋がり円弧の短い言葉の fontSize と重なり回避配置を決める。
import {
  estimateChartTextWidth,
  type TextObstacleRect,
} from "../../bar/model/chartTextMetrics";

export const CONNECTION_LABEL_GAP_PX = 2;

/** タスク間アークのラベル fontSize（TaskBar 高さから求める）。 */
export function connectionArcLabelFontSize(barHeight: number): number {
  return Math.max(10, Math.round(11 * (barHeight / 20)));
}

function textObstacleRectCentered(
  centerX: number,
  topY: number,
  width: number,
  height: number,
): TextObstacleRect {
  return {
    left: centerX - width / 2,
    top: topY,
    right: centerX + width / 2,
    bottom: topY + height,
  };
}

function rectsOverlap(
  a: TextObstacleRect,
  b: TextObstacleRect,
  gap: number,
): boolean {
  return !(
    a.right + gap <= b.left ||
    a.left >= b.right + gap ||
    a.bottom + gap <= b.top ||
    a.top >= b.bottom + gap
  );
}

/** 円弧の短い言葉を、既定位置と近く3か所だけから選ぶ。 */
export function layoutConnectionArcLabel(
  labelX: number,
  labelY: number,
  label: string,
  fontSize: number,
  obstacles: readonly TextObstacleRect[],
  chartBodyTopY: number,
): { x: number; y: number; offsetX: number } {
  const width = estimateChartTextWidth(label, fontSize);
  const height = fontSize;
  const offsetX = width / 2;

  const candidates: Array<{ x: number; y: number }> = [
    { x: labelX, y: labelY },
    { x: labelX, y: labelY - fontSize },
    { x: labelX - fontSize * 2, y: labelY },
    { x: labelX + fontSize * 2, y: labelY },
  ];

  for (const cand of candidates) {
    if (cand.y < chartBodyTopY) continue;
    const rect = textObstacleRectCentered(cand.x, cand.y, width, height);
    const hits = obstacles.some((o) =>
      rectsOverlap(rect, o, CONNECTION_LABEL_GAP_PX),
    );
    if (!hits) {
      return { x: cand.x, y: cand.y, offsetX };
    }
  }

  return { x: labelX, y: labelY, offsetX };
}

export function layoutConnectionArcLabelsInOrder(
  items: ReadonlyArray<{ labelX: number; labelY: number; label: string }>,
  barObstacles: readonly TextObstacleRect[],
  fontSize: number,
  chartBodyTopY: number,
): Array<{ x: number; y: number; offsetX: number }> {
  const placed: TextObstacleRect[] = [...barObstacles];
  const results: Array<{ x: number; y: number; offsetX: number }> = [];
  for (const item of items) {
    const layout = layoutConnectionArcLabel(
      item.labelX,
      item.labelY,
      item.label,
      fontSize,
      placed,
      chartBodyTopY,
    );
    results.push(layout);
    const width = estimateChartTextWidth(item.label, fontSize);
    placed.push(
      textObstacleRectCentered(layout.x, layout.y, width, fontSize),
    );
  }
  return results;
}