// 責務: チャート上の棒ラベル文言と文字幅の見積もりを返す。
import { parseDate } from "../../../shared/date/dates";
import {
  assigneeSidebarLabel,
  resolveAssigneeRowDisplay,
} from "../../catalogs/model/assigneeDisplay";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import { taskBarWidthPx } from "../../../core/schedule/timeline";
import type {
  ScheduleId,
  Task,
} from "../../../core/schedule/types";
import { contentYToViewportY } from "../../../shared/chart-space/model/chartVerticalMap";
import type { VisibleRow } from "../../row/model/visibleRow";

export type TextObstacleRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** チャート上の文字幅。実フォントより少し広く見積もる。 */
export function estimateChartTextWidth(text: string, fontSize: number): number {
  let textWidth = 0;
  for (const ch of text) {
    textWidth += ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.62;
  }
  return textWidth + fontSize * 0.25;
}

export function taskBarLabelFontSize(barHeight: number): number {
  return Math.max(10, Math.round(barHeight * 0.55));
}

export function taskBarChartLabelStrings(
  task: Pick<Task, "name" | "progress">,
  barWidthPx: number,
  tier: "day" | "week" | "month",
  assigneeLabel: string,
): { inside: string | null; outside: string | null } {
  const inside =
    barWidthPx >= 72 && tier !== "month"
      ? `${task.name}${task.progress > 0 ? ` ${task.progress}%` : ""}`
      : null;
  const outside =
    tier === "month" || barWidthPx < 72
      ? `${task.name} ${assigneeLabel}`.trim()
      : assigneeLabel
        ? assigneeLabel
        : null;
  return { inside, outside };
}

function textObstacleRectLeft(
  leftX: number,
  topY: number,
  width: number,
  height: number,
): TextObstacleRect {
  return {
    left: leftX,
    top: topY,
    right: leftX + width,
    bottom: topY + height,
  };
}

export type TaskBarAnchor = {
  x: number;
  right: number;
  y: number;
};

/** 見えているタスク棒の中と右の文字の占有矩形。 */
export function collectTaskBarLabelObstacles(
  rows: readonly VisibleRow[],
  scrollY: number,
  rowHeight: number,
  barHeight: number,
  bodyHeight: number,
  dateToX: (d: Date) => number,
  pxPerDay: number,
  tier: "day" | "week" | "month",
  memberCatalog: Map<MemberId, Member> | null,
  assigneeDuplicateNames: ReadonlySet<string>,
  liveAnchors: ReadonlyMap<ScheduleId, TaskBarAnchor>,
): TextObstacleRect[] {
  const fontSize = taskBarLabelFontSize(barHeight);
  const rects: TextObstacleRect[] = [];
  for (const row of rows) {
    if (row.type !== "task") continue;
    const y = contentYToViewportY(row.y, scrollY);
    if (y + rowHeight < 0 || y > bodyHeight) continue;
    const anchor = liveAnchors.get(row.task.id);
    const barLeft = anchor?.x ?? dateToX(parseDate(row.task.start));
    const barWidth =
      anchor != null
        ? Math.max(1, anchor.right - anchor.x)
        : taskBarWidthPx(row.task, dateToX, pxPerDay);
    const centerY = anchor?.y ?? y + rowHeight / 2;
    const barTop = centerY - barHeight / 2;
    const textTop = barTop + barHeight / 2 - fontSize / 2;
    const assigneeDisplay = resolveAssigneeRowDisplay(
      row.task.assigneeIds,
      memberCatalog,
      assigneeDuplicateNames,
    );
    const assigneeLabel = assigneeSidebarLabel(assigneeDisplay);
    const { inside, outside } = taskBarChartLabelStrings(
      row.task,
      barWidth,
      tier,
      assigneeLabel,
    );
    if (inside) {
      const maxInside = Math.max(0, barWidth - 12);
      const width = Math.min(estimateChartTextWidth(inside, fontSize), maxInside);
      if (width > 0) {
        rects.push(textObstacleRectLeft(barLeft + 6, textTop, width, fontSize));
      }
    }
    if (outside) {
      const width = estimateChartTextWidth(outside, fontSize);
      rects.push(textObstacleRectLeft(barLeft + barWidth + 4, textTop, width, fontSize));
    }
  }
  return rects;
}