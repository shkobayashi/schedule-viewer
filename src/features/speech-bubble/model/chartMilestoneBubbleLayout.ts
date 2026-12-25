// 責務: マイルストンに付く吹き出しの配置とスナップ候補を計算する。

import { bubbleAttachPointOnBarRect } from "./chartBarBubbleLayout";
import {
  chartBubbleSpanVisibleInViewport,
  chartBubbleViewportX,
} from "./chartBubbleViewport";
import {
  bubbleAttachPointOnBox,
  bubbleBoxInViewport,
  estimateSidebarBubbleMeasuredHeight,
  nearestPointOnRectToPoint,
  type SidebarBubblePaintLayout,
} from "./bubbleLayout";
import type {
  BubbleSnapAnchor,
  SpeechBubbleAddOffer,
} from "./bubbleSnapAnchor";
import { speechBubblesById, speechBubblesFollowingRoot } from "./bubbleGraph";
import type { MilestoneBandLayout } from "../../milestone/model/milestoneBandLayout";
import {
  createChartSpace,
  dateToViewportX,
} from "../../../shared/chart-space/model/chartDateScale";
import { milestoneDiamondRectInBand } from "../../../model/taskBarLayout";
import type {
  BubbleAttach,
  Milestone,
  ScheduleId,
  SpeechBubble,
  VisibleRow,
} from "../../../model/types";

const CHART_MILESTONE_SNAP_SIDES: readonly BubbleAttach["side"][] = [
  "top",
  "right",
  "bottom",
  "left",
];

export type ChartMilestoneBubbleLayoutEnv = {
  bandLayout: MilestoneBandLayout;
  milestones: readonly Milestone[];
  origin: Date;
  scrollX: number;
  viewportWidth: number;
  scale: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  diamondSize: number;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
  bandVisible: boolean;
  measuredHeightFor: (bubble: SpeechBubble) => number;
};

export function chartMilestoneDiamondRectInBand(
  env: ChartMilestoneBubbleLayoutEnv,
  milestoneId: ScheduleId,
): { x: number; y: number; width: number; height: number } | null {
  const milestone = env.milestones.find((item) => item.id === milestoneId);
  if (milestone == null) return null;
  const centerY = env.bandLayout.centerYById.get(milestoneId);
  if (centerY == null) return null;
  const dateToX = (d: Date) =>
    dateToViewportX(env.origin, d, env.pxPerDay, env.scrollX);
  return milestoneDiamondRectInBand({
    dateIso: milestone.date,
    dateToX,
    centerY,
    diamondSize: env.diamondSize,
  });
}

function diamondVisibleInViewport(
  diamond: { x: number; width: number },
  scrollX: number,
  viewportWidth: number,
): boolean {
  return chartBubbleSpanVisibleInViewport(
    diamond.x,
    diamond.x + diamond.width,
    viewportWidth,
    scrollX,
    "viewport",
  );
}

export function layoutChartMilestoneBubblePaint(params: {
  bubble: SpeechBubble;
  env: ChartMilestoneBubbleLayoutEnv;
  measuredHeight: number;
}): SidebarBubblePaintLayout | null {
  const milestoneId = params.bubble.target.id;
  const diamond = chartMilestoneDiamondRectInBand(params.env, milestoneId);
  if (diamond == null) return null;
  if (
    !diamondVisibleInViewport(
      diamond,
      params.env.scrollX,
      params.env.viewportWidth,
    )
  ) {
    return null;
  }
  const anchorPoint = bubbleAttachPointOnBarRect(
    diamond,
    params.bubble.attach,
    params.env.scrollX,
    true,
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

function milestoneRootPlacement(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  env: ChartMilestoneBubbleLayoutEnv,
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
  if (current.target.kind !== "milestone") return false;
  return chartMilestoneDiamondRectInBand(env, current.target.id) != null;
}

function parentChartMilestoneBubbleVisible(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  env: ChartMilestoneBubbleLayoutEnv,
): boolean {
  if (bubble.target.kind === "milestone") {
    return milestoneRootPlacement(bubble, byId, env);
  }
  const parentId = bubble.target.id;
  if (env.collapsedBubbleIds.has(parentId)) return false;
  return paints.has(parentId);
}

export function layoutVisibleChartMilestoneBubblePaints(
  bubbles: readonly SpeechBubble[] | undefined,
  env: ChartMilestoneBubbleLayoutEnv,
): Map<ScheduleId, SidebarBubblePaintLayout> {
  const paints = new Map<ScheduleId, SidebarBubblePaintLayout>();
  if (
    env.bubblesHidden ||
    !env.bandVisible ||
    bubbles == null ||
    bubbles.length === 0
  ) {
    return paints;
  }
  const byId = speechBubblesById(bubbles);
  let progress = true;
  while (progress) {
    progress = false;
    for (const bubble of bubbles) {
      if (paints.has(bubble.id)) continue;
      if (!parentChartMilestoneBubbleVisible(bubble, byId, paints, env)) {
        continue;
      }
      const measuredHeight = env.measuredHeightFor(bubble);
      if (bubble.target.kind === "milestone") {
        const paint = layoutChartMilestoneBubblePaint({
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

export function chartMilestoneBubbleLayoutEnvForExport(input: {
  visibleRows: VisibleRow[];
  headerHeight: number;
  milestoneBandHeight: number;
  milestoneBandLayout: MilestoneBandLayout;
  milestones: readonly Milestone[];
  pxPerDay: number;
  timelineStart: Date;
  diamondSize: number;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  measuredHeightFor?: (bubble: SpeechBubble) => number;
}): ChartMilestoneBubbleLayoutEnv {
  const space = createChartSpace({
    origin: input.timelineStart,
    pxPerDay: input.pxPerDay,
    scrollX: 0,
  });
  const dateToX = (d: Date) => space.dateToContentX(d);
  return chartMilestoneBubbleLayoutEnvFromBand({
    bandLayout: input.milestoneBandLayout,
    milestones: input.milestones,
    origin: input.timelineStart,
    scrollX: 0,
    viewportWidth: 10_000_000,
    scale: 1,
    pxPerDay: input.pxPerDay,
    dateToX,
    diamondSize: input.diamondSize,
    collapsedBubbleIds: input.collapsedBubbleIds,
    bubblesHidden: input.bubblesHidden,
    measuredHeightFor: input.measuredHeightFor,
    bandVisible: input.milestoneBandHeight > 0,
  });
}

export function chartMilestoneBubbleLayoutEnvFromBand(input: {
  bandLayout: MilestoneBandLayout;
  milestones: readonly Milestone[];
  origin: Date;
  scrollX: number;
  viewportWidth: number;
  scale: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  diamondSize: number;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  measuredHeightFor?: (bubble: SpeechBubble) => number;
  bandVisible?: boolean;
}): ChartMilestoneBubbleLayoutEnv {
  return {
    bandLayout: input.bandLayout,
    milestones: input.milestones,
    origin: input.origin,
    scrollX: input.scrollX,
    viewportWidth: input.viewportWidth,
    scale: input.scale,
    pxPerDay: input.pxPerDay,
    dateToX: input.dateToX,
    diamondSize: input.diamondSize,
    collapsedBubbleIds: input.collapsedBubbleIds ?? new Set(),
    bubblesHidden: input.bubblesHidden ?? false,
    bandVisible: input.bandVisible ?? true,
    measuredHeightFor:
      input.measuredHeightFor ??
      ((bubble) =>
        estimateSidebarBubbleMeasuredHeight(bubble.text, bubble.width, input.scale)),
  };
}

export function milestoneSpeechBubbleAddOffer(
  env: ChartMilestoneBubbleLayoutEnv,
  milestoneId: ScheduleId,
  pointer: { x: number; y: number },
): SpeechBubbleAddOffer | null {
  const diamond = chartMilestoneDiamondRectInBand(env, milestoneId);
  if (diamond == null) return null;
  const box = {
    left: chartBubbleViewportX(diamond.x, env.scrollX, "viewport"),
    top: diamond.y,
    width: diamond.width,
    height: diamond.height,
  };
  let bestSide: BubbleAttach["side"] = "top";
  let bestDist = Infinity;
  for (const side of CHART_MILESTONE_SNAP_SIDES) {
    const point = bubbleAttachPointOnBox(box, { side, ratio: 0.5 });
    const dist = Math.hypot(pointer.x - point.x, pointer.y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestSide = side;
    }
  }
  return {
    target: { kind: "milestone", id: milestoneId },
    attach: { side: bestSide, ratio: 0.5 },
  };
}

export function chartMilestoneSnapAnchors(
  env: ChartMilestoneBubbleLayoutEnv,
  milestoneIds: readonly ScheduleId[],
): BubbleSnapAnchor[] {
  const out: BubbleSnapAnchor[] = [];
  for (const milestoneId of milestoneIds) {
    const diamond = chartMilestoneDiamondRectInBand(env, milestoneId);
    if (diamond == null) continue;
    const left = chartBubbleViewportX(diamond.x, env.scrollX, "viewport");
    const right = left + diamond.width;
    if (right <= 0 || left >= env.viewportWidth) continue;
    const box = {
      left,
      top: diamond.y,
      width: diamond.width,
      height: diamond.height,
    };
    for (const side of CHART_MILESTONE_SNAP_SIDES) {
      const point = bubbleAttachPointOnBox(box, { side, ratio: 0.5 });
      out.push({
        key: `ms-${milestoneId}-${side}`,
        x: point.x,
        y: point.y,
        target: { kind: "milestone", id: milestoneId },
        attach: { side, ratio: 0.5 },
        dataset: {
          "data-retarget-milestone-id": milestoneId,
          "data-retarget-side": side,
        },
        matches: (bubble) =>
          bubble.target.kind === "milestone" &&
          bubble.target.id === milestoneId &&
          bubble.attach.side === side &&
          bubble.attach.ratio === 0.5,
        cycleBubbleId: null,
      });
    }
  }
  return out;
}

/** マイルストン帯の吹き出しだけ（`target.kind: milestone` 根とその子）。 */
export function chartMilestoneSpeechBubbles(
  bubbles: readonly SpeechBubble[] | undefined,
): SpeechBubble[] {
  return speechBubblesFollowingRoot(bubbles, (kind) => kind === "milestone");
}