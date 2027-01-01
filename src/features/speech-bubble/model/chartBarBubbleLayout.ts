// 責務: 棒に付く吹き出しの配置、追加位置、スナップ候補を計算する。

import {
  bubbleAttachFraction,
  bubbleAttachPointOnBox,
  bubbleBoxInViewport,
  bubbleRowViewportPlacement,
  estimateSidebarBubbleMeasuredHeight,
  nearestPointOnRectToPoint,
  rowIndexForBubbleTarget,
  type SidebarBubblePaintLayout,
} from "./bubbleLayout";
import type { BubbleSnapAnchor, SpeechBubbleAddOffer } from "./bubbleSnapAnchor";
import type { StickyDraw } from "../../row/model/stickyRows";
import { speechBubblesById, speechBubblesFollowingRoot } from "./bubbleGraph";
import {
  buildTimelineTaskAnchors,
  type TimelineLiveAnchor,
} from "../../bar/model/timelineLiveAnchors";
import { taskBarRectInBody } from "../../bar/model/taskBarLayout";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import { SPEECH_BUBBLE_DEFAULT_ATTACH } from "./bubbleAttach";
import {
  clientOffsetInRect,
  type ClientRectLike,
} from "../../../shared/chart-space/model/chartClientMap";
import {
  chartBubbleSpanVisibleInViewport,
  chartBubbleViewportX,
} from "./chartBubbleViewport";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export type ChartBarBubbleLayoutEnv = {
  rows: readonly VisibleRow[];
  scrollX: number;
  scrollY: number;
  viewportWidth: number;
  viewportHeight: number;
  rowHeight: number;
  barHeight: number;
  hiddenIndexes: readonly number[];
  stickyDraws: readonly StickyDraw[];
  scale: number;
  /** ライブ経路では x/right がチャート表示座標（scrollX 適用済み）。 */
  liveAnchors: ReadonlyMap<ScheduleId, TimelineLiveAnchor>;
  /** `liveAnchors` の x/right がチャート表示座標（`dateToX` が scrollX を差し引いたあと）なら true。書き出しは false。 */
  barXInViewportCoordinates: boolean;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
  measuredHeightFor: (bubble: SpeechBubble) => number;
};

export function bubbleAttachPointOnBarRect(
  bar: { x: number; y: number; width: number; height: number },
  attach: BubbleAttach,
  scrollX: number,
  barXInViewportCoordinates: boolean,
): { x: number; y: number } {
  const [fracX, fracY] = bubbleAttachFraction(attach);
  const space = barXInViewportCoordinates ? "viewport" : "content";
  return {
    x: chartBubbleViewportX(
      bar.x + fracX * bar.width,
      scrollX,
      space,
    ),
    y: bar.y + fracY * bar.height,
  };
}

export function chartBarBodyRectForTask(
  env: ChartBarBubbleLayoutEnv,
  taskId: ScheduleId,
): { x: number; y: number; width: number; height: number } | null {
  const rowIndex = rowIndexForBubbleTarget(env.rows, taskId);
  if (rowIndex == null) return null;
  const row = env.rows[rowIndex];
  if (row?.type !== "task") return null;
  const anchor = env.liveAnchors.get(taskId);
  if (anchor == null) return null;
  const placement = bubbleRowViewportPlacement({
    rows: env.rows,
    rowIndex,
    scrollY: env.scrollY,
    viewportHeight: env.viewportHeight,
    rowHeight: env.rowHeight,
    hiddenIndexes: env.hiddenIndexes,
    stickyDraws: env.stickyDraws,
  });
  if (placement == null) return null;
  return taskBarRectInBody({
    task: row.task,
    viewportRowTop: placement.rowViewportTop,
    rowHeight: env.rowHeight,
    barHeight: env.barHeight,
    pxPerDay: 1,
    dateToX: () => 0,
    barLeft: anchor.x,
    barWidth: anchor.right - anchor.x,
  });
}

function barVisibleInViewport(
  bar: { x: number; width: number },
  scrollX: number,
  viewportWidth: number,
  barXInViewportCoordinates: boolean,
): boolean {
  const space = barXInViewportCoordinates ? "viewport" : "content";
  return chartBubbleSpanVisibleInViewport(
    bar.x,
    bar.x + bar.width,
    viewportWidth,
    scrollX,
    space,
  );
}

export function layoutChartBarBubblePaint(params: {
  bubble: SpeechBubble;
  env: ChartBarBubbleLayoutEnv;
  measuredHeight: number;
}): SidebarBubblePaintLayout | null {
  const taskId = params.bubble.target.id;
  const bar = chartBarBodyRectForTask(params.env, taskId);
  if (bar == null) return null;
  if (
    !barVisibleInViewport(
      bar,
      params.env.scrollX,
      params.env.viewportWidth,
      params.env.barXInViewportCoordinates,
    )
  ) {
    return null;
  }
  const anchorPoint = bubbleAttachPointOnBarRect(
    bar,
    params.bubble.attach,
    params.env.scrollX,
    params.env.barXInViewportCoordinates,
  );
  const box = bubbleBoxInViewport({
    anchorPoint,
    dx: params.bubble.dx,
    dy: params.bubble.dy,
    width: params.bubble.width,
    scale: params.env.scale,
    height: params.measuredHeight,
  });
  const tailEnd = nearestPointOnRectToPoint(box, anchorPoint);
  return {
    bubble: params.bubble,
    box,
    anchorPoint,
    tailEnd,
  };
}

function barRootPlacement(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  env: ChartBarBubbleLayoutEnv,
): boolean {
  let current: SpeechBubble = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return false;
    visited.add(current.id);
    const parent = byId.get(current.target.id);
    if (parent == null) return false;
    current = parent;
  }
  if (current.target.kind !== "bar") return false;
  return chartBarBodyRectForTask(env, current.target.id) != null;
}

function parentChartBubbleVisible(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  env: ChartBarBubbleLayoutEnv,
): boolean {
  if (bubble.target.kind === "bar") {
    return barRootPlacement(bubble, byId, env);
  }
  const parentId = bubble.target.id;
  if (env.collapsedBubbleIds.has(parentId)) return false;
  return paints.has(parentId);
}

export function layoutVisibleChartBarBubblePaints(
  bubbles: readonly SpeechBubble[] | undefined,
  env: ChartBarBubbleLayoutEnv,
): Map<ScheduleId, SidebarBubblePaintLayout> {
  const paints = new Map<ScheduleId, SidebarBubblePaintLayout>();
  if (env.bubblesHidden || bubbles == null || bubbles.length === 0) {
    return paints;
  }
  const byId = speechBubblesById(bubbles);
  let progress = true;
  while (progress) {
    progress = false;
    for (const bubble of bubbles) {
      if (paints.has(bubble.id)) continue;
      if (!parentChartBubbleVisible(bubble, byId, paints, env)) continue;
      const measuredHeight = env.measuredHeightFor(bubble);
      if (bubble.target.kind === "bar") {
        const paint = layoutChartBarBubblePaint({
          bubble,
          env,
          measuredHeight,
        });
        if (paint == null) continue;
        paints.set(bubble.id, paint);
        progress = true;
        continue;
      }
      const parentPaint = paints.get(bubble.target.id);
      if (parentPaint == null) continue;
      const anchorPoint = bubbleAttachPointOnBox(
        parentPaint.box,
        bubble.attach,
      );
      const box = bubbleBoxInViewport({
        anchorPoint,
        dx: bubble.dx,
        dy: bubble.dy,
        width: bubble.width,
        scale: env.scale,
        height: measuredHeight,
      });
      const tailEnd = nearestPointOnRectToPoint(box, anchorPoint);
      paints.set(bubble.id, {
        bubble,
        box,
        anchorPoint,
        tailEnd,
      });
      progress = true;
    }
  }
  return paints;
}

/** 書き出し用。横スクロールなしのチャート座標。 */
export function chartBarBubbleLayoutEnvForExport(input: {
  visibleRows: VisibleRow[];
  headerHeight: number;
  milestoneBandHeight: number;
  rowHeight: number;
  barHeight: number;
  pxPerDay: number;
  timelineStart: Date;
  labelWidth: number;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  measuredHeightFor?: (bubble: SpeechBubble) => number;
}): ChartBarBubbleLayoutEnv {
  const bodyTop = input.headerHeight + input.milestoneBandHeight;
  const rows = input.visibleRows.map((row) => ({
    ...row,
    y: bodyTop + row.y,
  }));
  const space = createChartSpace({
    origin: input.timelineStart,
    pxPerDay: input.pxPerDay,
    scrollX: 0,
  });
  const dateToX = (d: Date) => space.dateToContentX(d);
  const liveAnchors = buildTimelineTaskAnchors({
    visibleRows: rows,
    scrollY: 0,
    rowHeight: input.rowHeight,
    barHeight: input.barHeight,
    pxPerDay: input.pxPerDay,
    dateToX,
  });
  return chartBarBubbleLayoutEnvFromTimeline({
    rows,
    scrollX: 0,
    scrollY: 0,
    viewportWidth: 10_000_000,
    viewportHeight: 10_000_000,
    rowHeight: input.rowHeight,
    barHeight: input.barHeight,
    hiddenIndexes: [],
    stickyDraws: [],
    scale: 1,
    liveAnchors,
    barXInViewportCoordinates: false,
    collapsedBubbleIds: input.collapsedBubbleIds,
    bubblesHidden: input.bubblesHidden,
    measuredHeightFor: input.measuredHeightFor,
  });
}

export function chartBarBubbleLayoutEnvFromTimeline(input: {
  rows: readonly VisibleRow[];
  scrollX: number;
  scrollY: number;
  viewportWidth: number;
  viewportHeight: number;
  rowHeight: number;
  barHeight: number;
  hiddenIndexes: readonly number[];
  stickyDraws: readonly StickyDraw[];
  scale: number;
  liveAnchors: ReadonlyMap<ScheduleId, TimelineLiveAnchor>;
  barXInViewportCoordinates?: boolean;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  measuredHeightFor?: (bubble: SpeechBubble) => number;
}): ChartBarBubbleLayoutEnv {
  return {
    rows: input.rows,
    scrollX: input.scrollX,
    scrollY: input.scrollY,
    viewportWidth: input.viewportWidth,
    viewportHeight: input.viewportHeight,
    rowHeight: input.rowHeight,
    barHeight: input.barHeight,
    hiddenIndexes: input.hiddenIndexes,
    stickyDraws: input.stickyDraws,
    scale: input.scale,
    liveAnchors: input.liveAnchors,
    barXInViewportCoordinates: input.barXInViewportCoordinates ?? true,
    collapsedBubbleIds: input.collapsedBubbleIds ?? new Set(),
    bubblesHidden: input.bubblesHidden ?? false,
    measuredHeightFor:
      input.measuredHeightFor ??
      ((bubble) =>
        estimateSidebarBubbleMeasuredHeight(bubble.text, bubble.width, input.scale)),
  };
}

export function chartBarViewportRectForTask(
  env: ChartBarBubbleLayoutEnv,
  taskId: ScheduleId,
): { left: number; top: number; width: number; height: number } | null {
  const bar = chartBarBodyRectForTask(env, taskId);
  if (bar == null) return null;
  const space = env.barXInViewportCoordinates ? "viewport" : "content";
  return {
    left: chartBubbleViewportX(bar.x, env.scrollX, space),
    top: bar.y,
    width: bar.width,
    height: bar.height,
  };
}

export function bubbleAttachFromNearestBarMidpoint(
  bar: { left: number; top: number; width: number; height: number },
  pointer: { x: number; y: number },
): BubbleAttach {
  const box = {
    left: bar.left,
    top: bar.top,
    width: bar.width,
    height: bar.height,
  };
  const sides: readonly BubbleAttach["side"][] = [
    "top",
    "right",
    "bottom",
    "left",
  ];
  let bestSide: BubbleAttach["side"] = "right";
  let bestDist = Infinity;
  for (const side of sides) {
    const point = bubbleAttachPointOnBox(box, { side, ratio: 0.5 });
    const dist = Math.hypot(pointer.x - point.x, pointer.y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestSide = side;
    }
  }
  return { side: bestSide, ratio: 0.5 };
}

export function chartBarBubbleAttachForContextMenuClick(input: {
  env: ChartBarBubbleLayoutEnv;
  taskId: ScheduleId;
  overlayRect: Pick<ClientRectLike, "left" | "top">;
  clientX: number;
  clientY: number;
}): BubbleAttach {
  const bar = chartBarViewportRectForTask(input.env, input.taskId);
  if (bar == null) return SPEECH_BUBBLE_DEFAULT_ATTACH;
  const pointer = clientOffsetInRect(
    input.clientX,
    input.clientY,
    input.overlayRect,
  );
  return bubbleAttachFromNearestBarMidpoint(bar, pointer);
}

export function barSpeechBubbleAddOffer(input: {
  env: ChartBarBubbleLayoutEnv;
  taskId: ScheduleId;
  overlayRect: Pick<ClientRectLike, "left" | "top"> | null;
  clientX: number;
  clientY: number;
}): SpeechBubbleAddOffer {
  const attach =
    input.overlayRect != null
      ? chartBarBubbleAttachForContextMenuClick({
          env: input.env,
          taskId: input.taskId,
          overlayRect: input.overlayRect,
          clientX: input.clientX,
          clientY: input.clientY,
        })
      : SPEECH_BUBBLE_DEFAULT_ATTACH;
  return {
    target: { kind: "bar", id: input.taskId },
    attach,
  };
}

const CHART_BAR_SNAP_SIDES: readonly BubbleAttach["side"][] = [
  "top",
  "right",
  "bottom",
  "left",
];

export function chartBarSnapAnchors(
  env: ChartBarBubbleLayoutEnv,
): BubbleSnapAnchor[] {
  const out: BubbleSnapAnchor[] = [];
  for (const row of env.rows) {
    if (row.type !== "task") continue;
    const taskId = row.task.id;
    const bar = chartBarBodyRectForTask(env, taskId);
    if (bar == null) continue;
    const space = env.barXInViewportCoordinates ? "viewport" : "content";
    const left = chartBubbleViewportX(bar.x, env.scrollX, space);
    const right = left + bar.width;
    if (right <= 0 || left >= env.viewportWidth) continue;
    const box = {
      left,
      top: bar.y,
      width: bar.width,
      height: bar.height,
    };
    for (const side of CHART_BAR_SNAP_SIDES) {
      const point = bubbleAttachPointOnBox(box, { side, ratio: 0.5 });
      out.push({
        key: `bar-${taskId}-${side}`,
        x: point.x,
        y: point.y,
        target: { kind: "bar", id: taskId },
        attach: { side, ratio: 0.5 },
        dataset: {
          "data-retarget-bar-id": taskId,
          "data-retarget-side": side,
        },
        matches: (bubble) =>
          bubble.target.kind === "bar" &&
          bubble.target.id === taskId &&
          bubble.attach.side === side &&
          bubble.attach.ratio === 0.5,
        cycleBubbleId: null,
      });
    }
  }
  return out;
}

/** チャート上の吹き出しだけ（`target.kind: bar` 根とその子）。 */
export function chartBarSpeechBubbles(
  bubbles: readonly SpeechBubble[] | undefined,
): SpeechBubble[] {
  return speechBubblesFollowingRoot(bubbles, (kind) => kind === "bar");
}