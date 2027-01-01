// 責務: 日付チップ避け用に、見えているタスク棒と親棒の矩形を集める。
import { contentYToViewportY } from "../../../shared/chart-space/model/chartVerticalMap";
import type { Rect } from "./dragDates";
import { summaryBarWidthPx } from "../../../features/summary-bar/model/summary";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import { taskBarRectInBody } from "./taskBarLayout";

/** ドラッグ中日付チップの障害物になる、見えているバーの矩形。 */
export function timelineVisibleBarObstacles(input: {
  rows: VisibleRow[];
  scrollY: number;
  rowHeight: number;
  barHeight: number;
  bodyHeight: number;
  dateToX: (d: Date) => number;
  pxPerDay: number;
  skipTaskIds: ReadonlySet<ScheduleId>;
}): Rect[] {
  const {
    rows,
    scrollY,
    rowHeight,
    barHeight,
    bodyHeight,
    dateToX,
    pxPerDay,
    skipTaskIds,
  } = input;
  const rects: Rect[] = [];
  for (const row of rows) {
    const y = contentYToViewportY(row.y, scrollY);
    if (y + rowHeight < 0 || y > bodyHeight) continue;
    if (row.type !== "task") {
      if (row.summary == null) continue;
      const placed = summaryBarWidthPx(
        row.summary.start,
        row.summary.end,
        dateToX,
        6,
      );
      const height = Math.max(4, Math.round(barHeight / 2));
      rects.push({
        x: placed.x,
        y: y + (rowHeight - height) / 2,
        width: placed.width,
        height,
      });
      continue;
    }
    if (skipTaskIds.has(row.task.id)) continue;
    rects.push(
      taskBarRectInBody({
        task: row.task,
        viewportRowTop: y,
        rowHeight,
        barHeight,
        pxPerDay,
        dateToX,
      }),
    );
  }
  return rects;
}
