import {
  BUBBLE_RETARGET_ROW_ATTACH,
  bubbleAttachPointOnBox,
  bubbleRetargetCandidatesNearExpandedBubbles,
  bubbleRetargetMidpointCandidatesOnBox,
  bubbleRetargetSnapRadius,
  nearestRetargetCandidate,
  resolveRetargetSnapHighlight,
  retargetPreviewLineAnchor,
  type BubbleBoxRect,
  type BubbleRetargetCandidate,
  type RowRetargetCandidate,
  type SidebarBubblePaintLayout,
} from "./bubbleLayout";
import { bubbleRetargetWouldCycle, speechBubblesById } from "./bubbleGraph";
import {
  chartBarBodyRectForTask,
  chartBarBubbleLayoutEnvFromTimeline,
  chartBarSpeechBubbles,
  layoutVisibleChartBarBubblePaints,
  type ChartBarBubbleLayoutEnv,
} from "./chartBarBubbleLayout";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  chartLinkSpeechBubbles,
  layoutVisibleChartLinkBubblePaints,
} from "./chartLinkBubbleLayout";
import {
  chartMilestoneBubbleLayoutEnvFromBand,
  chartMilestoneSpeechBubbles,
  layoutVisibleChartMilestoneBubblePaints,
} from "./chartMilestoneBubbleLayout";
import type { StickyDraw } from "./stickyRows";
import type { TimelineLiveAnchor } from "./timelineLiveAnchors";
import {
  chartMilestoneDiamondRectInBand,
  type ChartMilestoneBubbleLayoutEnv,
} from "./chartMilestoneBubbleLayout";
import { connectionPairKey } from "./connections";
import { pointOnPolylineAtRatio } from "./dependencies";
import type { TimelineLinkPolyline } from "./timelineLinkPolylines";
import type { MilestoneBandLayout } from "./milestones";
import type {
  BubbleAttach,
  Milestone,
  ScheduleId,
  SpeechBubble,
  VisibleRow,
} from "./types";

export const CHART_BUBBLE_RETARGET_HANDLE_SIZE_BASE = 10;
export const CHART_BUBBLE_RETARGET_CANDIDATE_SIZE_BASE = 8;

export const CHART_LINK_RETARGET_RATIOS: readonly number[] = [
  0, 0.25, 0.5, 0.75, 1,
];

const CHART_LINK_RETARGET_SIDE: BubbleAttach["side"] = "right";

export type ChartBarRetargetCandidate = {
  kind: "bar";
  taskId: ScheduleId;
  side: BubbleAttach["side"];
  x: number;
  y: number;
};

export type ChartMilestoneRetargetCandidate = {
  kind: "milestone";
  milestoneId: ScheduleId;
  side: BubbleAttach["side"];
  x: number;
  y: number;
};

export type ChartLinkRetargetCandidate = {
  kind: "link";
  linkKind: "predecessor" | "connection";
  fromId: ScheduleId;
  toId: ScheduleId;
  side: BubbleAttach["side"];
  ratio: number;
  x: number;
  y: number;
};

export type ChartBubbleRetargetCandidate =
  | ChartBarRetargetCandidate
  | ChartMilestoneRetargetCandidate
  | ChartLinkRetargetCandidate
  | RowRetargetCandidate
  | Extract<BubbleRetargetCandidate, { kind: "bubble" }>;

export function isChartSpeechBubbleTarget(
  target: SpeechBubble["target"],
): boolean {
  return (
    target.kind === "bar" ||
    target.kind === "milestone" ||
    target.kind === "predecessor" ||
    target.kind === "connection" ||
    target.kind === "bubble"
  );
}

function barRectToViewportBox(
  bar: { x: number; y: number; width: number; height: number },
  scrollX: number,
): BubbleBoxRect {
  return {
    left: bar.x - scrollX,
    top: bar.y,
    width: bar.width,
    height: bar.height,
  };
}

function diamondRectToViewportBox(
  diamond: { x: number; y: number; width: number; height: number },
  scrollX: number,
): BubbleBoxRect {
  return {
    left: diamond.x - scrollX,
    top: diamond.y,
    width: diamond.width,
    height: diamond.height,
  };
}

export function chartBarRetargetCandidates(
  env: ChartBarBubbleLayoutEnv,
): ChartBarRetargetCandidate[] {
  const out: ChartBarRetargetCandidate[] = [];
  for (const row of env.rows) {
    if (row.type !== "task") continue;
    const bar = chartBarBodyRectForTask(env, row.task.id);
    if (bar == null) continue;
    const left = bar.x - env.scrollX;
    const right = left + bar.width;
    if (right <= 0 || left >= env.viewportWidth) continue;
    const box = barRectToViewportBox(bar, env.scrollX);
    for (const mid of bubbleRetargetMidpointCandidatesOnBox(row.task.id, box)) {
      if (!("bubbleId" in mid)) continue;
      out.push({
        kind: "bar",
        taskId: row.task.id,
        side: mid.side,
        x: mid.x,
        y: mid.y,
      });
    }
  }
  return out;
}

export function chartMilestoneRetargetCandidates(
  env: ChartMilestoneBubbleLayoutEnv,
  milestoneIds: readonly ScheduleId[],
): ChartMilestoneRetargetCandidate[] {
  const out: ChartMilestoneRetargetCandidate[] = [];
  for (const milestoneId of milestoneIds) {
    const diamond = chartMilestoneDiamondRectInBand(env, milestoneId);
    if (diamond == null) continue;
    const left = diamond.x - env.scrollX;
    const right = left + diamond.width;
    if (right <= 0 || left >= env.viewportWidth) continue;
    const box = diamondRectToViewportBox(diamond, env.scrollX);
    for (const mid of bubbleRetargetMidpointCandidatesOnBox(milestoneId, box)) {
      if (!("bubbleId" in mid)) continue;
      out.push({
        kind: "milestone",
        milestoneId,
        side: mid.side,
        x: mid.x,
        y: mid.y,
      });
    }
  }
  return out;
}

export function chartLinkRetargetCandidates(
  linkPolylines: readonly TimelineLinkPolyline[],
  scrollX: number,
  viewportWidth: number,
): ChartLinkRetargetCandidate[] {
  const out: ChartLinkRetargetCandidate[] = [];
  for (const link of linkPolylines) {
    if (link.broken) continue;
    const linkCandidates: ChartLinkRetargetCandidate[] = [];
    let anyVisible = false;
    for (const ratio of CHART_LINK_RETARGET_RATIOS) {
      const bodyPoint = pointOnPolylineAtRatio(link.points, ratio);
      if (bodyPoint == null) continue;
      const x = bodyPoint.x - scrollX;
      if (x >= 0 && x <= viewportWidth) anyVisible = true;
      linkCandidates.push({
        kind: "link",
        linkKind: link.kind ?? "predecessor",
        fromId: link.fromId,
        toId: link.toId,
        side: CHART_LINK_RETARGET_SIDE,
        ratio,
        x,
        y: bodyPoint.y,
      });
    }
    if (anyVisible) out.push(...linkCandidates);
  }
  return out;
}

function chartCandidateDistance(
  pointer: { x: number; y: number },
  candidate: ChartBubbleRetargetCandidate,
): number {
  return Math.hypot(pointer.x - candidate.x, pointer.y - candidate.y);
}

function isSameChartTargetCommit(
  bubble: SpeechBubble,
  candidate: ChartBubbleRetargetCandidate,
): boolean {
  if (candidate.kind === "bar") {
    return (
      bubble.target.kind === "bar" &&
      bubble.target.id === candidate.taskId &&
      bubble.attach.side === candidate.side &&
      bubble.attach.ratio === 0.5
    );
  }
  if (candidate.kind === "milestone") {
    return (
      bubble.target.kind === "milestone" &&
      bubble.target.id === candidate.milestoneId &&
      bubble.attach.side === candidate.side &&
      bubble.attach.ratio === 0.5
    );
  }
  if (candidate.kind === "link") {
    if (candidate.linkKind === "predecessor") {
      return (
        bubble.target.kind === "predecessor" &&
        bubble.target.id === candidate.toId &&
        bubble.target.peer === candidate.fromId &&
        bubble.attach.ratio === candidate.ratio
      );
    }
    const key = connectionPairKey(candidate.fromId, candidate.toId);
    if (bubble.target.kind !== "connection") return false;
    return (
      connectionPairKey(bubble.target.id, bubble.target.peer) === key &&
      bubble.attach.ratio === candidate.ratio
    );
  }
  if (candidate.kind === "bubble") {
    return (
      bubble.target.kind === "bubble" &&
      bubble.target.id === candidate.bubbleId &&
      bubble.attach.side === candidate.side &&
      bubble.attach.ratio === 0.5
    );
  }
  if (candidate.kind === "row") {
    return (
      bubble.target.kind === "row" &&
      bubble.target.id === candidate.rowId &&
      bubble.attach.side === BUBBLE_RETARGET_ROW_ATTACH.side &&
      bubble.attach.ratio === BUBBLE_RETARGET_ROW_ATTACH.ratio
    );
  }
  return false;
}

/** ドラッグ中プレビュー線の吸着（確定可否とは別に、半径内の候補中心へ寄せる）。 */
export function chartRetargetPreviewAnchor(
  pointer: { x: number; y: number },
  staticCandidates: readonly ChartBubbleRetargetCandidate[],
  bubbleNear: readonly BubbleRetargetCandidate[],
  rowCandidates: readonly RowRetargetCandidate[],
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
    if (
      draggingBubble.target.kind === "row" &&
      draggingBubble.target.id === candidate.rowId
    ) {
      continue;
    }
    tryPoint(candidate.x, candidate.y + rowCandidateYOffset);
  }
  for (const candidate of staticCandidates) {
    tryPoint(candidate.x, candidate.y);
  }
  for (const candidate of bubbleNear) {
    if ("bubbleId" in candidate) tryPoint(candidate.x, candidate.y);
  }
  return retargetPreviewLineAnchor(pointer, nearest);
}

/** 静的候補と展開吹き出し近傍からスナップ先を決める。自分自身・循環の吹き出しは確定しない。 */
export function chartRetargetRowCandidateDistance(
  pointer: { x: number; y: number },
  candidate: RowRetargetCandidate,
  rowCandidateYOffset: number,
): number {
  return Math.hypot(
    pointer.x - candidate.x,
    pointer.y - (candidate.y + rowCandidateYOffset),
  );
}

export function resolveChartRetargetSnapHighlight(
  pointer: { x: number; y: number },
  staticCandidates: readonly ChartBubbleRetargetCandidate[],
  bubbleNear: readonly BubbleRetargetCandidate[],
  rowCandidates: readonly RowRetargetCandidate[],
  draggingBubble: SpeechBubble,
  bubbles: readonly SpeechBubble[],
  scale: number,
  rowCandidateYOffset = 0,
): ChartBubbleRetargetCandidate | null {
  const validRowCandidates = rowCandidates.filter((candidate) => {
    if (
      draggingBubble.target.kind === "row" &&
      draggingBubble.target.id === candidate.rowId
    ) {
      return false;
    }
    return true;
  });
  const validStatic = staticCandidates.filter((candidate) => {
    if (isSameChartTargetCommit(draggingBubble, candidate)) return false;
    if (candidate.kind !== "bubble") return true;
    if (candidate.bubbleId === draggingBubble.id) return false;
    return !bubbleRetargetWouldCycle(
      bubbles,
      draggingBubble.id,
      candidate.bubbleId,
    );
  });
  const validBubbleSnaps = bubbleNear.filter((candidate) => {
    if (!("bubbleId" in candidate)) return true;
    if (candidate.bubbleId === draggingBubble.id) return false;
    return !bubbleRetargetWouldCycle(
      bubbles,
      draggingBubble.id,
      candidate.bubbleId,
    );
  });
  const nearestBubble = nearestRetargetCandidate(
    pointer,
    validBubbleSnaps,
    scale,
  );
  let nearestStatic: ChartBubbleRetargetCandidate | null = null;
  let nearestStaticDist = Infinity;
  const radius = bubbleRetargetSnapRadius(scale);
  for (const candidate of validStatic) {
    const distance = chartCandidateDistance(pointer, candidate);
    if (distance > radius) continue;
    if (distance < nearestStaticDist) {
      nearestStatic = candidate;
      nearestStaticDist = distance;
    }
  }
  let nearestRow: RowRetargetCandidate | null = null;
  let nearestRowDist = Infinity;
  for (const candidate of validRowCandidates) {
    const distance = chartRetargetRowCandidateDistance(
      pointer,
      candidate,
      rowCandidateYOffset,
    );
    if (distance > radius) continue;
    if (distance < nearestRowDist) {
      nearestRow = candidate;
      nearestRowDist = distance;
    }
  }
  const nearestBubbleCandidate =
    nearestBubble != null && "bubbleId" in nearestBubble ? nearestBubble : null;
  let best: ChartBubbleRetargetCandidate | null = null;
  let bestDist = Infinity;
  if (nearestBubbleCandidate != null) {
    const bubbleDist = Math.hypot(
      pointer.x - nearestBubbleCandidate.x,
      pointer.y - nearestBubbleCandidate.y,
    );
    if (bubbleDist <= radius) {
      best = nearestBubbleCandidate;
      bestDist = bubbleDist;
    }
  }
  if (nearestRow != null && nearestRowDist < bestDist) {
    best = nearestRow;
    bestDist = nearestRowDist;
  }
  if (nearestStatic != null && nearestStaticDist < bestDist) {
    best = nearestStatic;
  }
  return best;
}

export function sidebarChartBarRetargetSnapHighlight(
  pointer: { x: number; y: number },
  barCandidates: readonly ChartBarRetargetCandidate[],
  draggingBubble: SpeechBubble,
  bubbles: readonly SpeechBubble[],
  scale: number,
): ChartBarRetargetCandidate | null {
  const snap = resolveChartRetargetSnapHighlight(
    pointer,
    barCandidates,
    [],
    [],
    draggingBubble,
    bubbles,
    scale,
  );
  return snap != null && snap.kind === "bar" ? snap : null;
}

export type SidebarRetargetSnapHighlight =
  | BubbleRetargetCandidate
  | ChartBarRetargetCandidate;

export function resolveSidebarRetargetSnapHighlight(
  pointer: { x: number; y: number },
  rowCandidates: readonly BubbleRetargetCandidate[],
  bubbleNear: readonly BubbleRetargetCandidate[],
  barCandidates: readonly ChartBarRetargetCandidate[],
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
  const sidebarDist = Math.hypot(
    pointer.x - sidebarSnap.x,
    pointer.y - sidebarSnap.y,
  );
  const barDist = Math.hypot(pointer.x - barSnap.x, pointer.y - barSnap.y);
  return barDist < sidebarDist ? barSnap : sidebarSnap;
}

/** 左一覧の付け替えプレビュー吸着（行・吹き出しに加え、見えている棒の四辺中点）。 */
export function sidebarRetargetPreviewAnchorWithBars(
  pointer: { x: number; y: number },
  rowCandidates: readonly RowRetargetCandidate[],
  bubbleNear: readonly BubbleRetargetCandidate[],
  barCandidates: readonly ChartBarRetargetCandidate[],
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
    if (
      draggingBubble.target.kind === "row" &&
      draggingBubble.target.id === candidate.rowId
    ) {
      continue;
    }
    tryPoint(candidate.x, candidate.y);
  }
  for (const candidate of bubbleNear) {
    if ("bubbleId" in candidate) tryPoint(candidate.x, candidate.y);
  }
  for (const candidate of barCandidates) {
    if (
      draggingBubble.target.kind === "bar" &&
      draggingBubble.target.id === candidate.taskId &&
      draggingBubble.attach.side === candidate.side &&
      draggingBubble.attach.ratio === 0.5
    ) {
      continue;
    }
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
): BubbleRetargetCandidate[] {
  return bubbleRetargetCandidatesNearExpandedBubbles(
    pointer,
    paints,
    collapsedBubbleIds,
    draggingBubbleId,
    scale,
  );
}

export function chartRetargetCommitFromCandidate(
  candidate: ChartBubbleRetargetCandidate,
): { target: SpeechBubble["target"]; attach: BubbleAttach } | null {
  if (candidate.kind === "bar") {
    return {
      target: { kind: "bar", id: candidate.taskId },
      attach: { side: candidate.side, ratio: 0.5 },
    };
  }
  if (candidate.kind === "milestone") {
    return {
      target: { kind: "milestone", id: candidate.milestoneId },
      attach: { side: candidate.side, ratio: 0.5 },
    };
  }
  if (candidate.kind === "link") {
    if (candidate.linkKind === "predecessor") {
      return {
        target: {
          kind: "predecessor",
          id: candidate.toId,
          peer: candidate.fromId,
        },
        attach: { side: candidate.side, ratio: candidate.ratio },
      };
    }
    const id =
      candidate.fromId < candidate.toId
        ? candidate.fromId
        : candidate.toId;
    const peer =
      candidate.fromId < candidate.toId
        ? candidate.toId
        : candidate.fromId;
    return {
      target: { kind: "connection", id, peer },
      attach: { side: candidate.side, ratio: candidate.ratio },
    };
  }
  if (candidate.kind === "bubble") {
    return {
      target: { kind: "bubble", id: candidate.bubbleId },
      attach: { side: candidate.side, ratio: 0.5 },
    };
  }
  if (candidate.kind === "row") {
    return {
      target: { kind: "row", id: candidate.rowId },
      attach: BUBBLE_RETARGET_ROW_ATTACH,
    };
  }
  return null;
}

export function chartRetargetAnchorPointForCandidate(
  candidate: ChartBubbleRetargetCandidate,
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  rowCandidateYOffset = 0,
): { x: number; y: number } | null {
  if (candidate.kind === "bubble") {
    const layout = paints.get(candidate.bubbleId);
    if (layout == null) return null;
    return bubbleAttachPointOnBox(layout.box, {
      side: candidate.side,
      ratio: 0.5,
    });
  }
  if (candidate.kind === "row") {
    return { x: candidate.x, y: candidate.y + rowCandidateYOffset };
  }
  return { x: candidate.x, y: candidate.y };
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
  candidates: readonly RowRetargetCandidate[],
): readonly RowRetargetCandidate[] {
  const root = rootChartSpeechBubbleTarget(
    draggingBubble,
    speechBubblesById(bubbles),
  );
  if (root == null) return [];
  return candidates;
}

export function rootChartSpeechBubbleTarget(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
): SpeechBubble["target"] | null {
  let current: SpeechBubble = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return null;
    visited.add(current.id);
    const parent = byId.get(current.target.id);
    if (parent == null) return null;
    current = parent;
  }
  if (!isChartSpeechBubbleTarget(current.target)) return null;
  return current.target;
}

export type ChartBubbleRetargetContext = {
  allChartPaints: Map<ScheduleId, SidebarBubblePaintLayout>;
  bodyStaticCandidates: ChartBubbleRetargetCandidate[];
  bandStaticCandidates: ChartBubbleRetargetCandidate[];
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
  dateToX: (d: Date) => number;
  diamondSize: number;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
}): ChartBubbleRetargetContext {
  const measured = (bubble: SpeechBubble) =>
    Math.max(24 * input.scale, 20 * input.scale, bubble.width * 0);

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

  const msEnv = chartMilestoneBubbleLayoutEnvFromBand({
    bandLayout: input.bandLayout,
    milestones: input.milestones,
    scrollX: input.scrollX,
    viewportWidth: input.viewportWidth,
    scale: input.scale,
    pxPerDay: input.pxPerDay,
    dateToX: input.dateToX,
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

  const bodyStaticCandidates: ChartBubbleRetargetCandidate[] = [
    ...chartBarRetargetCandidates(barEnv),
    ...chartLinkRetargetCandidates(
      input.linkPolylines,
      input.scrollX,
      input.viewportWidth,
    ),
  ];
  const bandStaticCandidates = chartMilestoneRetargetCandidates(
    msEnv,
    input.milestones.map((item) => item.id),
  );

  return { allChartPaints, bodyStaticCandidates, bandStaticCandidates };
}