// 責務: チャート上の吹き出しが基準期間の左右へはみ出す日数を返す。

import {
  chartDaysToPx,
  chartPxToDays,
} from "../../../shared/chart-space/model/chartDateScale";
import { addDays } from "../../../shared/date/utcDays";
import { collectTasksFromDocument } from "../../../core/schedule/hierarchy";
import {
  SCHEDULE_SCHEMA_VERSION,
  type Category,
  type Milestone,
  type MilestoneGroup,
  type OutlineRoot,
  type ScheduleId,
  type SpeechBubble,
  type TaskConnection,
} from "../../../core/schedule/types";
import { visibleConnectionsFromTasks } from "../../dependency-line/model/connectionGraph";
import { visibleLinksFromTasks } from "../../dependency-line/model/dependencyGraph";
import { layoutMilestoneBand } from "../../milestone/model/milestoneBandLayout";
import type { VisibleRow } from "../../row/model/visibleRow";
import {
  estimateSidebarBubbleMeasuredHeight,
  sidebarBubbleDisplayBox,
  type SidebarBubblePaintLayout,
} from "./bubbleLayout";
import {
  chartBarBubbleLayoutEnvForExport,
  layoutVisibleChartBarBubblePaints,
} from "./chartBarBubbleLayout";
import {
  buildExportLinkPolylines,
  chartLinkBubbleLayoutEnvFromTimeline,
  layoutVisibleChartLinkBubblePaints,
} from "./chartLinkBubbleLayout";
import {
  chartMilestoneBubbleLayoutEnvForExport,
  layoutVisibleChartMilestoneBubblePaints,
} from "./chartMilestoneBubbleLayout";

const PADDING_VIEWPORT = 10_000_000;

export type ChartBubbleTimelinePaddingInput = {
  timelineStart: Date;
  baseTotalDays: number;
  pxPerDay: number;
  bubbles: readonly SpeechBubble[] | undefined;
  visibleRows: readonly VisibleRow[];
  categories: readonly Category[];
  outline?: OutlineRoot;
  connections?: readonly TaskConnection[];
  relationBrokenOnly: boolean;
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  visibleMilestoneGroupIds: ReadonlySet<ScheduleId>;
  hiddenMilestoneIds?: ReadonlySet<ScheduleId>;
  headerHeight: number;
  rowHeight: number;
  barHeight: number;
  milestoneFontSize: number;
  milestoneDiamondSize: number;
  milestoneLaneHeight: number;
  scale: number;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
  milestoneLayoutMode?: "screen" | "export";
};

function daysForOverflowPx(overflowPx: number, pxPerDay: number): number {
  if (overflowPx <= 0) return 0;
  return Math.ceil(chartPxToDays(overflowPx, pxPerDay));
}

function visibleTaskIds(rows: readonly VisibleRow[]): Set<ScheduleId> {
  return new Set(
    rows.flatMap((row) =>
      row.type === "task" && row.explanationTrial == null ? [row.task.id] : [],
    ),
  );
}

function addDisplayOverflow(
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  collapsedBubbleIds: ReadonlySet<ScheduleId>,
  scale: number,
  baseWidth: number,
  overflow: { left: number; right: number },
): void {
  for (const paint of paints.values()) {
    const box = sidebarBubbleDisplayBox(
      paint,
      collapsedBubbleIds.has(paint.bubble.id),
      scale,
    );
    if (box.left < 0) overflow.left = Math.max(overflow.left, -box.left);
    const right = box.left + box.width;
    if (right > baseWidth) {
      overflow.right = Math.max(overflow.right, right - baseWidth);
    }
  }
}

/** 基準の原点と右余白に対し、描いている吹き出し箱がはみ出す日数。 */
export function extraTimelineDaysForChartBubbles(
  input: ChartBubbleTimelinePaddingInput,
): { leftDays: number; rightDays: number } {
  if (input.bubblesHidden || input.bubbles == null || input.bubbles.length === 0) {
    return { leftDays: 0, rightDays: 0 };
  }
  const measuredHeightFor = (bubble: SpeechBubble) =>
    estimateSidebarBubbleMeasuredHeight(bubble.text, bubble.width, input.scale);
  const bandLayout = layoutMilestoneBand(
    input.milestoneGroups,
    input.milestones,
    input.visibleMilestoneGroupIds,
    input.pxPerDay,
    input.milestoneFontSize,
    input.milestoneDiamondSize,
    input.milestoneLaneHeight,
    input.milestoneLayoutMode ?? "screen",
    input.hiddenMilestoneIds ?? new Set(),
  );
  const visibleRows = [...input.visibleRows];
  const exportBase = {
    visibleRows,
    headerHeight: input.headerHeight,
    milestoneBandHeight: bandLayout.totalHeight,
    rowHeight: input.rowHeight,
    barHeight: input.barHeight,
    pxPerDay: input.pxPerDay,
    timelineStart: input.timelineStart,
    collapsedBubbleIds: input.collapsedBubbleIds,
    bubblesHidden: input.bubblesHidden,
    measuredHeightFor,
  };
  const visibleIds = visibleTaskIds(input.visibleRows);
  const tasks = collectTasksFromDocument({
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "",
    milestoneGroups: input.milestoneGroups,
    milestones: input.milestones,
    categories: [...input.categories],
    outline: input.outline,
  });
  let links = visibleLinksFromTasks(tasks, visibleIds);
  if (input.relationBrokenOnly) links = links.filter((link) => link.broken);
  const overflow = { left: 0, right: 0 };
  const baseWidth = chartDaysToPx(input.baseTotalDays, input.pxPerDay);
  addDisplayOverflow(
    layoutVisibleChartBarBubblePaints(input.bubbles, {
      ...chartBarBubbleLayoutEnvForExport({
        ...exportBase,
        labelWidth: PADDING_VIEWPORT,
      }),
      scale: input.scale,
    }),
    input.collapsedBubbleIds,
    input.scale,
    baseWidth,
    overflow,
  );
  addDisplayOverflow(
    layoutVisibleChartMilestoneBubblePaints(input.bubbles, {
      ...chartMilestoneBubbleLayoutEnvForExport({
        ...exportBase,
        milestoneBandLayout: bandLayout,
        milestones: input.milestones,
        diamondSize: input.milestoneDiamondSize,
      }),
      scale: input.scale,
    }),
    input.collapsedBubbleIds,
    input.scale,
    baseWidth,
    overflow,
  );
  addDisplayOverflow(
    layoutVisibleChartLinkBubblePaints(
      input.bubbles,
      chartLinkBubbleLayoutEnvFromTimeline({
        linkPolylines: buildExportLinkPolylines({
          ...exportBase,
          links,
          connections: visibleConnectionsFromTasks(
            input.connections ?? [],
            visibleIds,
          ),
        }),
        scrollX: 0,
        viewportWidth: PADDING_VIEWPORT,
        viewportHeight: PADDING_VIEWPORT,
        scale: input.scale,
        collapsedBubbleIds: input.collapsedBubbleIds,
        bubblesHidden: input.bubblesHidden,
        measuredHeightFor,
      }),
    ),
    input.collapsedBubbleIds,
    input.scale,
    baseWidth,
    overflow,
  );
  return {
    leftDays: daysForOverflowPx(overflow.left, input.pxPerDay),
    rightDays: daysForOverflowPx(overflow.right, input.pxPerDay),
  };
}

/** 右へ足す日数は、マイルストン名の延長と吹き出しのはみ出しの大きい方。 */
export function extraTimelineDaysForRightEdgeIncludingBubbles(
  milestoneRightDays: number,
  bubbleRightDays: number,
): number {
  return Math.max(milestoneRightDays, bubbleRightDays);
}

/** 基準期間の左右へ、吹き出し用の日数を足した書き出し期間。 */
export function timelineRangeWithChartBubblePadding(
  timelineStart: Date,
  baseTotalDays: number,
  leftDays: number,
  rightDays: number,
): { timelineStart: Date; timelineEnd: Date; totalDays: number } {
  const nextStart = addDays(timelineStart, -leftDays);
  const totalDays = baseTotalDays + leftDays + rightDays;
  return {
    timelineStart: nextStart,
    timelineEnd: addDays(nextStart, totalDays),
    totalDays,
  };
}

/** ドラッグ中は開始時点の吹き出しで期間を決め、離すか Esc のあとで確定側へ戻す。 */
export function speechBubblesForTimelinePadding(
  committed: readonly SpeechBubble[] | undefined,
  frozen: readonly SpeechBubble[] | undefined,
  dragging: boolean,
): readonly SpeechBubble[] | undefined {
  return dragging ? frozen : committed;
}
