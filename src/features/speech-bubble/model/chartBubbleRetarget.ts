// 責務: チャート上の付け替え候補と、ドラッグ中の吸着位置を決める。

import {
  bubbleAttachPointOnBox,
  bubbleRetargetCandidatesNearExpandedBubbles,
  bubbleRetargetSnapRadius,
  retargetPreviewLineAnchor,
  resolveRetargetSnapHighlight,
  type SidebarBubblePaintLayout,
} from "./bubbleLayout";
import {
  chartBarSnapAnchors,
  chartBarBubbleLayoutEnvFromTimeline,
  layoutVisibleChartBarBubblePaints,
  chartBarSpeechBubbles,
  type ChartBarBubbleLayoutEnv,
} from "./chartBarBubbleLayout";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  chartLinkSpeechBubbles,
  connectionSnapAnchors,
  layoutVisibleChartLinkBubblePaints,
  predecessorSnapAnchors,
} from "./chartLinkBubbleLayout";
import {
  chartMilestoneSnapAnchors,
  chartMilestoneBubbleLayoutEnvFromBand,
  chartMilestoneSpeechBubbles,
  layoutVisibleChartMilestoneBubblePaints,
  type ChartMilestoneBubbleLayoutEnv,
} from "./chartMilestoneBubbleLayout";
import {
  isBubbleSnapAnchorUncommittable,
  nearestSnapAnchor,
  snapAnchorDistance,
  type BubbleSnapAnchor,
} from "./bubbleSnapAnchor";
import { rootChartSpeechBubbleTarget, speechBubblesById } from "./bubbleGraph";
import type { StickyDraw } from "../../row/model/stickyRows";
import type { TimelineLiveAnchor } from "../../bar/model/timelineLiveAnchors";
import type { TimelineLinkPolyline } from "../../dependency-line/model/timelineLinkPolylines";
import type { MilestoneBandLayout } from "../../milestone/model/milestoneBandLayout";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import type {
  BubbleAttach,
  Milestone,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export type { BubbleSnapAnchor } from "./bubbleSnapAnchor";

export const CHART_BUBBLE_RETARGET_HANDLE_SIZE_BASE = 10;
export const CHART_BUBBLE_RETARGET_CANDIDATE_SIZE_BASE = 8;

export function chartBarRetargetCandidates(
  env: ChartBarBubbleLayoutEnv,
): BubbleSnapAnchor[] {
  return chartBarSnapAnchors(env);
}

export function chartMilestoneRetargetCandidates(
  env: ChartMilestoneBubbleLayoutEnv,
  milestoneIds: readonly ScheduleId[],
): BubbleSnapAnchor[] {
  return chartMilestoneSnapAnchors(env, milestoneIds);
}

export function chartLinkRetargetCandidates(
  linkPolylines: readonly TimelineLinkPolyline[],
  scrollX: number,
  viewportWidth: number,
): BubbleSnapAnchor[] {
  const out: BubbleSnapAnchor[] = [];
  for (const link of linkPolylines) {
    out.push(
      ...predecessorSnapAnchors(link, scrollX, viewportWidth),
      ...connectionSnapAnchors(link, scrollX, viewportWidth),
    );
  }
  return out;
}

/** ドラッグ中プレビュー線の吸着（確定可否とは別に、半径内の候補中心へ寄せる）。 */
export function chartRetargetPreviewAnchor(
  pointer: { x: number; y: number },
  staticCandidates: readonly BubbleSnapAnchor[],
  bubbleNear: readonly BubbleSnapAnchor[],
  rowCandidates: readonly BubbleSnapAnchor[],
  draggingBubble: SpeechBubble,
  scale: number,
  rowCandidateYOffset = 0,
): { x: number; y: number } {
  const radius = bubbleRetargetSnapRadius(scale);
  let nearest: { x: number; y: number } | null = null;
  let nearestDist = Infinity;
  const tryPoint = (x: number, y: number) => {
    const distance = Math.hypot(pointer.x - x, pointer.y - y);
    if (distance > radius || distance >= nearestDist) return;
    nearestDist = distance;
    nearest = { x, y };
  };
  for (const candidate of rowCandidates) {
    if (candidate.matches(draggingBubble)) continue;
    tryPoint(candidate.x, candidate.y + rowCandidateYOffset);
  }
  for (const candidate of staticCandidates) {
    tryPoint(candidate.x, candidate.y);
  }
  for (const candidate of bubbleNear) {
    tryPoint(candidate.x, candidate.y);
  }
  return retargetPreviewLineAnchor(pointer, nearest);
}

export function resolveChartRetargetSnapHighlight(
  pointer: { x: number; y: number },
  staticCandidates: readonly BubbleSnapAnchor[],
  bubbleNear: readonly BubbleSnapAnchor[],
  rowCandidates: readonly BubbleSnapAnchor[],
  draggingBubble: SpeechBubble,
  bubbles: readonly SpeechBubble[],
  scale: number,
  rowCandidateYOffset = 0,
): BubbleSnapAnchor | null {
  const radius = bubbleRetargetSnapRadius(scale);
  const validStatic = staticCandidates.filter((anchor) => {
    if (anchor.matches(draggingBubble)) return false;
    return !isBubbleSnapAnchorUncommittable(anchor, draggingBubble, bubbles);
  });
  const validRows = rowCandidates.filter(
    (anchor) => !anchor.matches(draggingBubble),
  );
  const validBubbles = bubbleNear.filter(
    (anchor) =>
      !isBubbleSnapAnchorUncommittable(anchor, draggingBubble, bubbles),
  );
  let best: BubbleSnapAnchor | null = null;
  let bestDist = Infinity;
  const consider = (
    anchor: BubbleSnapAnchor,
    yOffset: number,
  ) => {
    const distance = snapAnchorDistance(pointer, anchor, yOffset);
    if (distance > radius) return;
    if (distance < bestDist) {
      best = anchor;
      bestDist = distance;
    }
  };
  for (const anchor of validBubbles) consider(anchor, 0);
  for (const anchor of validRows) consider(anchor, rowCandidateYOffset);
  for (const anchor of validStatic) consider(anchor, 0);
  return best;
}

export function sidebarChartBarRetargetSnapHighlight(
  pointer: { x: number; y: number },
  barCandidates: readonly BubbleSnapAnchor[],
  draggingBubble: SpeechBubble,
  _bubbles: readonly SpeechBubble[],
  scale: number,
): BubbleSnapAnchor | null {
  const valid = barCandidates.filter((anchor) => !anchor.matches(draggingBubble));
  return nearestSnapAnchor(pointer, valid, bubbleRetargetSnapRadius(scale));
}

export type SidebarRetargetSnapHighlight = BubbleSnapAnchor;

export function resolveSidebarRetargetSnapHighlight(
  pointer: { x: number; y: number },
  rowCandidates: readonly BubbleSnapAnchor[],
  bubbleNear: readonly BubbleSnapAnchor[],
  barCandidates: readonly BubbleSnapAnchor[],
  draggingBubble: SpeechBubble,
  bubbles: readonly SpeechBubble[],
  scale: number,
): SidebarRetargetSnapHighlight | null {
  const sidebarSnap = resolveRetargetSnapHighlight(
    pointer,
    rowCandidates,
    bubbleNear,
    draggingBubble.id,
    bubbles,
    scale,
  );
  const barSnap = sidebarChartBarRetargetSnapHighlight(
    pointer,
    barCandidates,
    draggingBubble,
    bubbles,
    scale,
  );
  if (sidebarSnap == null) return barSnap;
  if (barSnap == null) return sidebarSnap;
  const sidebarDist = snapAnchorDistance(pointer, sidebarSnap);
  const barDist = snapAnchorDistance(pointer, barSnap);
  return barDist < sidebarDist ? barSnap : sidebarSnap;
}

/** 左一覧の付け替えプレビュー吸着（行・吹き出しに加え、見えている棒の四辺中点）。 */
export function sidebarRetargetPreviewAnchorWithBars(
  pointer: { x: number; y: number },
  rowCandidates: readonly BubbleSnapAnchor[],
  bubbleNear: readonly BubbleSnapAnchor[],
  barCandidates: readonly BubbleSnapAnchor[],
  draggingBubble: SpeechBubble,
  scale: number,
): { x: number; y: number } {
  const radius = bubbleRetargetSnapRadius(scale);
  let nearest: { x: number; y: number } | null = null;
  let nearestDist = Infinity;
  const tryPoint = (x: number, y: number) => {
    const distance = Math.hypot(pointer.x - x, pointer.y - y);
    if (distance > radius || distance >= nearestDist) return;
    nearestDist = distance;
    nearest = { x, y };
  };
  for (const candidate of rowCandidates) {
    if (candidate.matches(draggingBubble)) continue;
    tryPoint(candidate.x, candidate.y);
  }
  for (const candidate of bubbleNear) {
    tryPoint(candidate.x, candidate.y);
  }
  for (const candidate of barCandidates) {
    if (candidate.matches(draggingBubble)) continue;
    tryPoint(candidate.x, candidate.y);
  }
  return retargetPreviewLineAnchor(pointer, nearest);
}

export function chartBubbleNearRetargetCandidates(
  pointer: { x: number; y: number },
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  collapsedBubbleIds: ReadonlySet<ScheduleId>,
  draggingBubbleId: ScheduleId,
  scale: number,
): BubbleSnapAnchor[] {
  return bubbleRetargetCandidatesNearExpandedBubbles(
    pointer,
    paints,
    collapsedBubbleIds,
    draggingBubbleId,
    scale,
  );
}

export function chartRetargetCommitFromCandidate(
  anchor: BubbleSnapAnchor,
): { target: SpeechBubble["target"]; attach: BubbleAttach } {
  return { target: anchor.target, attach: anchor.attach };
}

export function chartRetargetAnchorPointForCandidate(
  anchor: BubbleSnapAnchor,
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  rowCandidateYOffset = 0,
  freshRowAnchors?: readonly BubbleSnapAnchor[],
): { x: number; y: number } | null {
  if (anchor.cycleBubbleId != null) {
    const layout = paints.get(anchor.target.id);
    if (layout == null) return null;
    return bubbleAttachPointOnBox(layout.box, anchor.attach);
  }
  if (anchor.dataset["data-retarget-row-id"] != null) {
    if (freshRowAnchors === undefined) {
      return { x: anchor.x, y: anchor.y + rowCandidateYOffset };
    }
    const freshRow = freshRowAnchors.find((item) => item.key === anchor.key);
    if (freshRow == null) return null;
    return { x: freshRow.x, y: freshRow.y + rowCandidateYOffset };
  }
  return { x: anchor.x, y: anchor.y };
}

export function chartRetargetHandleStyle(
  anchorPoint: { x: number; y: number },
  uiScale: number,
): { left: number; top: number; width: number; height: number } {
  const size = CHART_BUBBLE_RETARGET_HANDLE_SIZE_BASE * uiScale;
  return {
    left: Math.round(anchorPoint.x - size / 2),
    top: Math.round(anchorPoint.y - size / 2),
    width: size,
    height: size,
  };
}

export function chartRetargetCandidateStyle(
  x: number,
  y: number,
  uiScale: number,
): { left: number; top: number; width: number; height: number } {
  const size = CHART_BUBBLE_RETARGET_CANDIDATE_SIZE_BASE * uiScale;
  return {
    left: Math.round(x - size / 2),
    top: Math.round(y - size / 2),
    width: size,
    height: size,
  };
}

export function mergeChartBubblePaintMaps(
  maps: ReadonlyArray<Map<ScheduleId, SidebarBubblePaintLayout>>,
): Map<ScheduleId, SidebarBubblePaintLayout> {
  const merged = new Map<ScheduleId, SidebarBubblePaintLayout>();
  for (const map of maps) {
    for (const [id, layout] of map) merged.set(id, layout);
  }
  return merged;
}

export function chartRowRetargetCandidatesForDraggingBubble(
  draggingBubble: SpeechBubble,
  bubbles: readonly SpeechBubble[],
  candidates: readonly BubbleSnapAnchor[],
): readonly BubbleSnapAnchor[] {
  const root = rootChartSpeechBubbleTarget(
    draggingBubble,
    speechBubblesById(bubbles),
  );
  if (root == null) return [];
  return candidates;
}

export { isChartSpeechBubbleTarget, rootChartSpeechBubbleTarget } from "./bubbleGraph";

export type ChartBubbleRetargetContext = {
  allChartPaints: Map<ScheduleId, SidebarBubblePaintLayout>;
  bodyStaticCandidates: BubbleSnapAnchor[];
  bandStaticCandidates: BubbleSnapAnchor[];
};

export function buildChartBubbleRetargetContext(input: {
  bubbles: readonly SpeechBubble[] | undefined;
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
  linkPolylines: readonly TimelineLinkPolyline[];
  milestones: readonly Milestone[];
  bandLayout: MilestoneBandLayout;
  bandVisible: boolean;
  pxPerDay: number;
  origin: Date;
  diamondSize: number;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
  bubbleMeasuredHeights?: ReadonlyMap<ScheduleId, number>;
}): ChartBubbleRetargetContext {
  const fallbackHeight = Math.max(24 * input.scale, 20 * input.scale);
  const measured = (bubble: SpeechBubble) =>
    input.bubbleMeasuredHeights?.get(bubble.id) ?? fallbackHeight;

  const barEnv = chartBarBubbleLayoutEnvFromTimeline({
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
    collapsedBubbleIds: input.collapsedBubbleIds,
    bubblesHidden: input.bubblesHidden,
    measuredHeightFor: measured,
  });
  const barPaints = layoutVisibleChartBarBubblePaints(
    chartBarSpeechBubbles(input.bubbles),
    barEnv,
  );

  const linkEnv = chartLinkBubbleLayoutEnvFromTimeline({
    linkPolylines: input.linkPolylines,
    scrollX: input.scrollX,
    viewportWidth: input.viewportWidth,
    viewportHeight: input.viewportHeight,
    scale: input.scale,
    collapsedBubbleIds: input.collapsedBubbleIds,
    bubblesHidden: input.bubblesHidden,
    measuredHeightFor: measured,
  });
  const linkPaints = layoutVisibleChartLinkBubblePaints(
    chartLinkSpeechBubbles(input.bubbles),
    linkEnv,
  );

  const msChartSpace = createChartSpace({
    origin: input.origin,
    pxPerDay: input.pxPerDay,
    scrollX: input.scrollX,
  });
  const msEnv = chartMilestoneBubbleLayoutEnvFromBand({
    bandLayout: input.bandLayout,
    milestones: input.milestones,
    scrollX: input.scrollX,
    viewportWidth: input.viewportWidth,
    scale: input.scale,
    pxPerDay: input.pxPerDay,
    origin: input.origin,
    dateToViewportX: msChartSpace.dateToViewportX,
    diamondSize: input.diamondSize,
    collapsedBubbleIds: input.collapsedBubbleIds,
    bubblesHidden: input.bubblesHidden,
    bandVisible: input.bandVisible,
    measuredHeightFor: measured,
  });
  const msPaints = layoutVisibleChartMilestoneBubblePaints(
    chartMilestoneSpeechBubbles(input.bubbles),
    msEnv,
  );

  const allChartPaints = mergeChartBubblePaintMaps([
    barPaints,
    linkPaints,
    msPaints,
  ]);

  const bodyStaticCandidates: BubbleSnapAnchor[] = [
    ...chartBarSnapAnchors(barEnv),
    ...input.linkPolylines.flatMap((link) => [
      ...predecessorSnapAnchors(
        link,
        input.scrollX,
        input.viewportWidth,
      ),
      ...connectionSnapAnchors(link, input.scrollX, input.viewportWidth),
    ]),
  ];
  const bandStaticCandidates = chartMilestoneSnapAnchors(
    msEnv,
    input.milestones.map((item) => item.id),
  );

  return { allChartPaints, bodyStaticCandidates, bandStaticCandidates };
}