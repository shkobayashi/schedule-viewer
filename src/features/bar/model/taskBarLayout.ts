// 責務: チャート本体座標でタスク棒の矩形とリンク用アンカーを TaskBar と同じ式で求める。
import { parseDate } from "../../../shared/date/dates";
import { taskBarWidthPx } from "../../../core/schedule/timeline";
import type { TaskBarAnchor } from "../../../model/chartTextMetrics";
import type { Task } from "../../../core/schedule/types";
import type { TaskBarBodyRect } from "../../../shared/chart-space/model/taskBarLayout";

export type TaskBarAnchorInBody = Pick<TaskBarAnchor, "x" | "right" | "y">;

export type TaskBarLayoutInput = {
  task: Task;
  viewportRowTop: number;
  rowHeight: number;
  barHeight: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  barLeft?: number;
  barWidth?: number;
  anchor?: Pick<TaskBarAnchor, "x" | "right" | "y">;
};

/** チャート本体 Stage 内のタスク棒矩形（TaskBar と同じ式）。 */
export function taskBarRectInBody(input: TaskBarLayoutInput): TaskBarBodyRect {
  const { x, right, y: centerY } = taskBarAnchorInBody(input);
  return {
    x,
    y: centerY - input.barHeight / 2,
    width: Math.max(1, right - x),
    height: input.barHeight,
  };
}

/** リンク・説明用の棒アンカー（TaskBar の中心と左右端）。 */
export function taskBarAnchorInBody(input: TaskBarLayoutInput): TaskBarAnchorInBody {
  if (input.anchor != null) {
    const x = input.barLeft ?? input.anchor.x;
    const right =
      input.barWidth != null ? x + input.barWidth : input.anchor.right;
    return { x, right, y: input.anchor.y };
  }
  const start = parseDate(input.task.start);
  const x = input.barLeft ?? input.dateToX(start);
  const right =
    input.barWidth != null
      ? x + input.barWidth
      : x + taskBarWidthPx(input.task, input.dateToX, input.pxPerDay);
  const y = input.viewportRowTop + input.rowHeight / 2;
  return { x, right, y };
}

export function clipTaskBarRectToDate(
  bar: TaskBarBodyRect,
  dateIso: string,
  dateToX: (d: Date) => number,
  pxPerDay: number,
): TaskBarBodyRect {
  const dayStart = dateToX(parseDate(dateIso));
  const dayEnd = dayStart + pxPerDay;
  const x = Math.max(bar.x, dayStart);
  const right = Math.min(bar.x + bar.width, dayEnd);
  return {
    x,
    y: bar.y,
    width: Math.max(1, right - x),
    height: bar.height,
  };
}