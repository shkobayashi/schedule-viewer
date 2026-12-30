// 責務: 画面のイナズマ線用に、行ごとの折れ位置の座標列を組み立てる。
import { parseDate } from "../../../model/dates";
import { isExplanationTrialVisibleRow } from "../../../model/explainOverlayPatterns";
import type { StatusItem } from "../../../model/statusCatalog";
import type { VisibleRow } from "../../../model/types";
import { lightningDate } from "./lightningDate";

/** イナズマ線の Konva polyline 用座標列（x,y 交互）。 */
export function buildTimelineLightningPolyline(input: {
  visibleRows: readonly VisibleRow[];
  scrollY: number;
  rowHeight: number;
  bodyHeight: number;
  today: string;
  todayDate: Date;
  statuses: readonly StatusItem[];
  dateToX: (d: Date) => number;
}): number[] {
  const tx = input.dateToX(input.todayDate);
  const points = [tx, 0];
  for (const row of input.visibleRows) {
    if (row.type === "task" && isExplanationTrialVisibleRow(row)) continue;
    const y = row.y - input.scrollY + input.rowHeight / 2;
    const x =
      row.type === "task"
        ? input.dateToX(parseDate(lightningDate(row.task, input.today, input.statuses)))
        : tx;
    points.push(x, y);
  }
  points.push(tx, input.bodyHeight);
  return points;
}