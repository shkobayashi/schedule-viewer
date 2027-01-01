// 責務: 画面と HTML で使うイナズマ線の座標列を組み立てる。
import { parseDate } from "../../../shared/date/dates";
import { isExplanationTrialVisibleRow } from "../../explain/model/explainOverlayPatterns";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import type { VisibleRow } from "../../row/model/visibleRow";
import { contentYToViewportY } from "../../../shared/chart-space/model/chartVerticalMap";
import { lightningDate } from "./lightningDate";

/** 画面・HTML 共通のイナズマ線折れ座標（x,y 交互）。 */
export function buildLightningPolyline(input: {
  visibleRows: readonly VisibleRow[];
  originY: number;
  scrollY: number;
  rowHeight: number;
  endY: number;
  today: string;
  statuses: readonly StatusItem[];
  dateToX: (d: Date) => number;
  skipTrialRows: boolean;
  todayX: number;
}): number[] {
  const points = [input.todayX, input.originY];
  for (const row of input.visibleRows) {
    if (
      input.skipTrialRows &&
      row.type === "task" &&
      isExplanationTrialVisibleRow(row)
    ) {
      continue;
    }
    const y =
      input.originY +
      contentYToViewportY(row.y, input.scrollY) +
      input.rowHeight / 2;
    const x =
      row.type === "task"
        ? input.dateToX(
            parseDate(lightningDate(row.task, input.today, input.statuses)),
          )
        : input.todayX;
    points.push(x, y);
  }
  points.push(input.todayX, input.endY);
  return points;
}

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
  return buildLightningPolyline({
    visibleRows: input.visibleRows,
    originY: 0,
    scrollY: input.scrollY,
    rowHeight: input.rowHeight,
    endY: input.bodyHeight,
    today: input.today,
    statuses: input.statuses,
    dateToX: input.dateToX,
    skipTrialRows: true,
    todayX: input.dateToX(input.todayDate),
  });
}