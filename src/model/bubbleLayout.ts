import { estimateChartTextWidth } from "./connections";
import type { StickyDraw } from "./stickyRows";
import type {
  BubbleAnchor,
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
  SpeechBubbleTarget,
  VisibleRow,
} from "./types";
import { anchorToAttach } from "./bubbleAttach";
import { bubbleRetargetWouldCycle } from "./bubbleGraph";

export function bubbleAttachFraction(
  attach: BubbleAttach,
): readonly [number, number] {
  switch (attach.side) {
    case "top":
      return [attach.ratio, 0];
    case "bottom":
      return [attach.ratio, 1];
    case "right":
      return [1, attach.ratio];
    case "left":
      return [0, attach.ratio];
    default: {
      const _exhaustive: never = attach.side;
      return _exhaustive;
    }
  }
}

export function bubbleAnchorFraction(anchor: BubbleAnchor): readonly [number, number] {
  return bubbleAttachFraction(anchorToAttach(anchor));
}

export function visibleRowId(row: VisibleRow): ScheduleId {
  if (row.type === "task") return row.task.id;
  return row.id;
}

export function rowIndexForBubbleTarget(
  rows: readonly VisibleRow[],
  rowId: ScheduleId,
): number | null {
  for (let index = 0; index < rows.length; index += 1) {
    if (visibleRowId(rows[index]!) === rowId) return index;
  }
  return null;
}

export function stickyDrawForRowIndex(
  draws: readonly StickyDraw[],
  rowIndex: number,
): StickyDraw | null {
  for (const draw of draws) {
    if (draw.index === rowIndex) return draw;
  }
  return null;
}

export type BubbleRowViewportPlacement = {
  rowViewportTop: number;
};

/** 行が吹き出し対象として見えるか。見えないときは null。 */
export function bubbleRowViewportPlacement(params: {
  rows: readonly VisibleRow[];
  rowIndex: number;
  scrollY: number;
  viewportHeight: number;
  rowHeight: number;
  hiddenIndexes: readonly number[];
  stickyDraws: readonly StickyDraw[];
}): BubbleRowViewportPlacement | null {
  const {
    rows,
    rowIndex,
    scrollY,
    viewportHeight,
    rowHeight,
    hiddenIndexes,
    stickyDraws,
  } = params;
  const row = rows[rowIndex];
  if (row == null) return null;

  const sticky = stickyDrawForRowIndex(stickyDraws, rowIndex);
  if (sticky != null) {
    return { rowViewportTop: sticky.top };
  }

  if (hiddenIndexes.includes(rowIndex)) return null;

  const margin = rowHeight;
  const minY = scrollY - margin;
  const maxY = scrollY + viewportHeight + margin;
  if (row.y + rowHeight < minY || row.y > maxY) return null;

  return { rowViewportTop: row.y - scrollY };
}

export function bubbleAttachPointInViewport(params: {
  rowViewportTop: number;
  rowHeight: number;
  sidebarWidth: number;
  scale: number;
  attach: BubbleAttach;
}): { x: number; y: number } {
  const [fracX, fracY] = bubbleAttachFraction(params.attach);
  return {
    x: (fracX - 1) * params.sidebarWidth * params.scale,
    y: params.rowViewportTop + fracY * params.rowHeight,
  };
}

/** @deprecated 試験と旧 anchor 式の照合向け */
export function bubbleAnchorPointInViewport(params: {
  rowViewportTop: number;
  rowHeight: number;
  sidebarWidth: number;
  scale: number;
  anchor: BubbleAnchor;
}): { x: number; y: number } {
  return bubbleAttachPointInViewport({
    ...params,
    attach: anchorToAttach(params.anchor),
  });
}

export function pointerDeltaToUnscaled(delta: number, scale: number): number {
  return delta / scale;
}

export type BubbleBoxRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function bubbleBoxInViewport(params: {
  anchorPoint: { x: number; y: number };
  dx: number;
  dy: number;
  width: number;
  scale: number;
  height: number;
}): BubbleBoxRect {
  const width = params.width * params.scale;
  return {
    left: params.anchorPoint.x + params.dx * params.scale,
    top: params.anchorPoint.y + params.dy * params.scale,
    width,
    height: params.height,
  };
}

export function nearestPointOnRectToPoint(
  rect: BubbleBoxRect,
  point: { x: number; y: number },
): { x: number; y: number } {
  const right = rect.left + rect.width;
  const bottom = rect.top + rect.height;
  const x = Math.min(Math.max(point.x, rect.left), right);
  const y = Math.min(Math.max(point.y, rect.top), bottom);
  return { x, y };
}

export type SidebarBubblePaintLayout = {
  bubble: SpeechBubble;
  box: BubbleBoxRect;
  anchorPoint: { x: number; y: number };
  tailEnd: { x: number; y: number };
};

export const SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE = 18;

export function sidebarBubbleCollapsedMarkerBox(
  anchorPoint: { x: number; y: number },
  scale: number,
): BubbleBoxRect {
  const size = SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE * scale;
  return {
    left: anchorPoint.x,
    top: anchorPoint.y - size / 2,
    width: size,
    height: size,
  };
}

export function sidebarBubbleDisplayBox(
  layout: SidebarBubblePaintLayout,
  collapsed: boolean,
  scale: number,
): BubbleBoxRect {
  return collapsed
    ? sidebarBubbleCollapsedMarkerBox(layout.anchorPoint, scale)
    : layout.box;
}

/** DOM 未計測時の吹き出し箱の高さ（保存吹き出しの描画と同じ前提）。 */
export function estimateSidebarBubbleMeasuredHeight(
  text: string,
  width: number,
  scale: number,
): number {
  const fontPx = 12 * scale;
  const padY = 4 * scale * 2;
  const horizontalPad = 8 * scale;
  const contentWidth = Math.max(1, width * scale - horizontalPad);
  const textWidth = estimateChartTextWidth(text, fontPx);
  const lines = Math.max(1, Math.ceil(textWidth / contentWidth));
  const minHeight = Math.max(24 * scale, 20 * scale);
  return Math.max(
    minHeight,
    padY + lines * fontPx * 1.35,
  );
}

/** 保存吹き出しの描画と同じ measuredHeight（DOM 計測があれば優先）。 */
export function resolveSidebarBubbleMeasuredHeight(
  bubble: SpeechBubble,
  scale: number,
  measuredById?: ReadonlyMap<ScheduleId, number>,
): number {
  const measured = measuredById?.get(bubble.id);
  if (measured != null) return measured;
  return estimateSidebarBubbleMeasuredHeight(bubble.text, bubble.width, scale);
}

export function layoutSidebarBubblePaint(params: {
  bubble: SpeechBubble;
  rows: readonly VisibleRow[];
  scrollY: number;
  viewportHeight: number;
  rowHeight: number;
  hiddenIndexes: readonly number[];
  stickyDraws: readonly StickyDraw[];
  sidebarWidth: number;
  scale: number;
  measuredHeight: number;
}): SidebarBubblePaintLayout | null {
  const rowIndex = rowIndexForBubbleTarget(params.rows, params.bubble.target.id);
  if (rowIndex == null) return null;

  const placement = bubbleRowViewportPlacement({
    rows: params.rows,
    rowIndex,
    scrollY: params.scrollY,
    viewportHeight: params.viewportHeight,
    rowHeight: params.rowHeight,
    hiddenIndexes: params.hiddenIndexes,
    stickyDraws: params.stickyDraws,
  });
  if (placement == null) return null;

  return layoutSpeechBubblePaintAtRow({
    bubble: params.bubble,
    rowViewportTop: placement.rowViewportTop,
    rowHeight: params.rowHeight,
    sidebarWidth: params.sidebarWidth,
    scale: params.scale,
    measuredHeight: params.measuredHeight,
  });
}

/** 行の基準点と箱の矩形から、画面・書き出しで同じ引出し線の端を決める。 */
export function layoutSpeechBubblePaintAtRow(params: {
  bubble: SpeechBubble;
  rowViewportTop: number;
  rowHeight: number;
  sidebarWidth: number;
  scale: number;
  measuredHeight: number;
}): SidebarBubblePaintLayout {
  const anchorPoint = bubbleAttachPointInViewport({
    rowViewportTop: params.rowViewportTop,
    rowHeight: params.rowHeight,
    sidebarWidth: params.sidebarWidth,
    scale: params.scale,
    attach: params.bubble.attach,
  });

  const box = bubbleBoxInViewport({
    anchorPoint,
    dx: params.bubble.dx,
    dy: params.bubble.dy,
    width: params.bubble.width,
    scale: params.scale,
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

/** 吹き出しの行付け替えでポインタが吸着する半径（表示倍率 1 のときの px）。 */
export const BUBBLE_RETARGET_SNAP_RADIUS_BASE = 12;

/** 付け替えの透明当たり円の一辺（表示倍率 1 のときの px）。 */
export const BUBBLE_RETARGET_HIT_SIZE_BASE = 24;

/** 引出し線の付け替え当たりの stroke-width（表示倍率 1 のときの px）。 */
export const BUBBLE_RETARGET_TAIL_HIT_STROKE_BASE = 12;

export function bubbleRetargetHitSize(scale: number): number {
  return BUBBLE_RETARGET_HIT_SIZE_BASE * scale;
}

export function bubbleRetargetTailHitStrokeWidth(scale: number): number {
  return BUBBLE_RETARGET_TAIL_HIT_STROKE_BASE * scale;
}

/** ドラッグ中の引出し線プレビューで動く端（吸着中は候補中心）。 */
export function retargetPreviewLineAnchor(
  pointer: { x: number; y: number },
  snap: { x: number; y: number } | null,
): { x: number; y: number } {
  if (snap != null) {
    return { x: Math.round(snap.x), y: Math.round(snap.y) };
  }
  return { x: Math.round(pointer.x), y: Math.round(pointer.y) };
}

/** 左一覧吹き出しのプレビュー吸着（いま付いている行の候補は除く）。 */
export function sidebarRetargetPreviewAnchor(
  pointer: { x: number; y: number },
  rowCandidates: readonly RowRetargetCandidate[],
  bubbleNear: readonly BubbleRetargetCandidate[],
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
  return retargetPreviewLineAnchor(pointer, nearest);
}

export const BUBBLE_RETARGET_ROW_ATTACH: BubbleAttach = {
  side: "right",
  ratio: 0.5,
};

export function bubbleRetargetSnapRadius(scale: number): number {
  return BUBBLE_RETARGET_SNAP_RADIUS_BASE * scale;
}

export type RowRetargetCandidate = {
  kind: "row";
  rowId: ScheduleId;
  x: number;
  y: number;
};

export function visibleRowRetargetCandidates(params: {
  rows: readonly VisibleRow[];
  scrollY: number;
  viewportHeight: number;
  rowHeight: number;
  hiddenIndexes: readonly number[];
  stickyDraws: readonly StickyDraw[];
  sidebarWidth: number;
  scale: number;
}): RowRetargetCandidate[] {
  const candidates: RowRetargetCandidate[] = [];
  for (let rowIndex = 0; rowIndex < params.rows.length; rowIndex += 1) {
    const row = params.rows[rowIndex]!;
    const placement = bubbleRowViewportPlacement({
      rows: params.rows,
      rowIndex,
      scrollY: params.scrollY,
      viewportHeight: params.viewportHeight,
      rowHeight: params.rowHeight,
      hiddenIndexes: params.hiddenIndexes,
      stickyDraws: params.stickyDraws,
    });
    if (placement == null) continue;
    const point = bubbleAttachPointInViewport({
      rowViewportTop: placement.rowViewportTop,
      rowHeight: params.rowHeight,
      sidebarWidth: params.sidebarWidth,
      scale: params.scale,
      attach: BUBBLE_RETARGET_ROW_ATTACH,
    });
    candidates.push({
      kind: "row",
      rowId: visibleRowId(row),
      x: point.x,
      y: point.y,
    });
  }
  return candidates;
}

export function nearestRowRetargetCandidate(
  pointer: { x: number; y: number },
  candidates: readonly RowRetargetCandidate[],
  scale: number,
): RowRetargetCandidate | null {
  const radius = bubbleRetargetSnapRadius(scale);
  let best: RowRetargetCandidate | null = null;
  let bestDistance = radius;
  for (const candidate of candidates) {
    const distance = Math.hypot(pointer.x - candidate.x, pointer.y - candidate.y);
    if (distance > radius) continue;
    if (best == null || distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** 画面上の箱の左上を保ったまま、新しい取付点への dx・dy（倍率なし）を返す。 */
export function speechBubbleDxDyPreservingBoxScreenPosition(params: {
  boxLeft: number;
  boxTop: number;
  newAnchorPoint: { x: number; y: number };
  scale: number;
}): { dx: number; dy: number } {
  return {
    dx: (params.boxLeft - params.newAnchorPoint.x) / params.scale,
    dy: (params.boxTop - params.newAnchorPoint.y) / params.scale,
  };
}

export function bubbleAttachPointOnBox(
  box: BubbleBoxRect,
  attach: BubbleAttach,
): { x: number; y: number } {
  const [fracX, fracY] = bubbleAttachFraction(attach);
  return {
    x: box.left + fracX * box.width,
    y: box.top + fracY * box.height,
  };
}

export const BUBBLE_RETARGET_BUBBLE_NEAR_RADIUS_BASE = 48;

export function bubbleRetargetBubbleNearRadius(scale: number): number {
  return BUBBLE_RETARGET_BUBBLE_NEAR_RADIUS_BASE * scale;
}

export type BubbleRetargetCandidate =
  | RowRetargetCandidate
  | {
      kind: "bubble";
      bubbleId: ScheduleId;
      side: BubbleAttach["side"];
      x: number;
      y: number;
    };

const BUBBLE_RETARGET_MIDPOINT_SIDES: readonly BubbleAttach["side"][] = [
  "top",
  "right",
  "bottom",
  "left",
];

export function bubbleRetargetMidpointCandidatesOnBox(
  bubbleId: ScheduleId,
  box: BubbleBoxRect,
): BubbleRetargetCandidate[] {
  return BUBBLE_RETARGET_MIDPOINT_SIDES.map((side) => {
    const point = bubbleAttachPointOnBox(box, { side, ratio: 0.5 });
    return {
      kind: "bubble" as const,
      bubbleId,
      side,
      x: point.x,
      y: point.y,
    };
  });
}

export function expandedBubbleRetargetMidpointCandidates(
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  collapsedBubbleIds: ReadonlySet<ScheduleId>,
  excludeBubbleId: ScheduleId,
): BubbleRetargetCandidate[] {
  const out: BubbleRetargetCandidate[] = [];
  for (const [id, layout] of paints) {
    if (id === excludeBubbleId) continue;
    if (collapsedBubbleIds.has(id)) continue;
    out.push(...bubbleRetargetMidpointCandidatesOnBox(id, layout.box));
  }
  return out;
}

export function nearestRetargetCandidate(
  pointer: { x: number; y: number },
  candidates: readonly BubbleRetargetCandidate[],
  scale: number,
): BubbleRetargetCandidate | null {
  const radius = bubbleRetargetSnapRadius(scale);
  let best: BubbleRetargetCandidate | null = null;
  let bestDistance = radius;
  for (const candidate of candidates) {
    const distance = Math.hypot(pointer.x - candidate.x, pointer.y - candidate.y);
    if (distance > radius) continue;
    if (best == null || distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

function retargetCandidateDistance(
  pointer: { x: number; y: number },
  candidate: BubbleRetargetCandidate,
): number {
  return Math.hypot(pointer.x - candidate.x, pointer.y - candidate.y);
}

/** 行と吹き出しの候補からスナップ先を決める。自分自身・循環の吹き出し中点が最寄りなら確定しない。 */
export function resolveRetargetSnapHighlight(
  pointer: { x: number; y: number },
  rowCandidates: readonly BubbleRetargetCandidate[],
  bubbleNear: readonly BubbleRetargetCandidate[],
  draggingBubbleId: ScheduleId,
  bubbles: readonly SpeechBubble[],
  scale: number,
): BubbleRetargetCandidate | null {
  const draggingBubble = bubbles.find((item) => item.id === draggingBubbleId);
  const validBubbleSnaps = bubbleNear.filter((candidate) => {
    if (!("bubbleId" in candidate)) return true;
    if (candidate.bubbleId === draggingBubbleId) return false;
    if (draggingBubble == null) return false;
    return !bubbleRetargetWouldCycle(
      bubbles,
      draggingBubble.id,
      candidate.bubbleId,
    );
  });
  const snap = nearestRetargetCandidate(
    pointer,
    [...rowCandidates, ...validBubbleSnaps],
    scale,
  );
  const invalidBubbleSnaps = bubbleNear.filter((candidate) => {
    if (!("bubbleId" in candidate)) return false;
    if (candidate.bubbleId === draggingBubbleId) return true;
    if (draggingBubble == null) return false;
    return bubbleRetargetWouldCycle(
      bubbles,
      draggingBubble.id,
      candidate.bubbleId,
    );
  });
  const invalidSnap = nearestRetargetCandidate(
    pointer,
    invalidBubbleSnaps,
    scale,
  );
  if (invalidSnap != null) {
    if (snap == null) return null;
    if (
      retargetCandidateDistance(pointer, invalidSnap) <=
      retargetCandidateDistance(pointer, snap)
    ) {
      return null;
    }
  }
  return snap;
}

export function bubbleRetargetCandidatesNearExpandedBubbles(
  pointer: { x: number; y: number },
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  collapsedBubbleIds: ReadonlySet<ScheduleId>,
  _draggingBubbleId: ScheduleId,
  scale: number,
): BubbleRetargetCandidate[] {
  const nearRadius = bubbleRetargetBubbleNearRadius(scale);
  const out: BubbleRetargetCandidate[] = [];
  for (const [id, layout] of paints) {
    if (collapsedBubbleIds.has(id)) continue;
    const box = layout.box;
    const nearest = nearestPointOnRectToPoint(box, pointer);
    if (Math.hypot(pointer.x - nearest.x, pointer.y - nearest.y) > nearRadius) {
      continue;
    }
    out.push(...bubbleRetargetMidpointCandidatesOnBox(id, box));
  }
  return out;
}

export function sidebarBubbleLayoutEnvForVisibleRows(
  visibleRows: readonly VisibleRow[],
  options: {
    collapsedBubbleIds?: ReadonlySet<ScheduleId>;
    bubblesHidden?: boolean;
    scrollY?: number;
    viewportHeight?: number;
    rowHeight?: number;
    hiddenIndexes?: readonly number[];
    stickyDraws?: readonly StickyDraw[];
    sidebarWidth?: number;
    scale?: number;
    measuredHeightFor?: (bubble: SpeechBubble) => number;
  } = {},
): SidebarBubbleLayoutEnv {
  return {
    rows: visibleRows,
    scrollY: options.scrollY ?? 0,
    viewportHeight: options.viewportHeight ?? 10_000_000,
    rowHeight: options.rowHeight ?? 24,
    hiddenIndexes: options.hiddenIndexes ?? [],
    stickyDraws: options.stickyDraws ?? [],
    sidebarWidth: options.sidebarWidth ?? 200,
    scale: options.scale ?? 1,
    collapsedBubbleIds: options.collapsedBubbleIds ?? new Set(),
    bubblesHidden: options.bubblesHidden ?? false,
    measuredHeightFor:
      options.measuredHeightFor ??
      ((bubble) =>
        estimateSidebarBubbleMeasuredHeight(bubble.text, bubble.width, options.scale ?? 1)),
  };
}

export type SidebarBubbleLayoutEnv = {
  rows: readonly VisibleRow[];
  scrollY: number;
  viewportHeight: number;
  rowHeight: number;
  hiddenIndexes: readonly number[];
  stickyDraws: readonly StickyDraw[];
  sidebarWidth: number;
  scale: number;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
  measuredHeightFor: (bubble: SpeechBubble) => number;
};

function rowPlacementForBubble(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  env: SidebarBubbleLayoutEnv,
): BubbleRowViewportPlacement | null {
  let current: SpeechBubble = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return null;
    visited.add(current.id);
    const parent = byId.get(current.target.id);
    if (parent == null) return null;
    current = parent;
  }
  const rowIndex = rowIndexForBubbleTarget(env.rows, current.target.id);
  if (rowIndex == null) return null;
  return bubbleRowViewportPlacement({
    rows: env.rows,
    rowIndex,
    scrollY: env.scrollY,
    viewportHeight: env.viewportHeight,
    rowHeight: env.rowHeight,
    hiddenIndexes: env.hiddenIndexes,
    stickyDraws: env.stickyDraws,
  });
}

function parentBubbleVisible(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  env: SidebarBubbleLayoutEnv,
): boolean {
  if (bubble.target.kind === "bar" || bubble.target.kind === "milestone") {
    return false;
  }
  if (bubble.target.kind === "row") {
    return rowPlacementForBubble(bubble, byId, env) != null;
  }
  const parentId = bubble.target.id;
  if (env.collapsedBubbleIds.has(parentId)) return false;
  return paints.has(parentId);
}

export function layoutVisibleSidebarBubblePaints(
  bubbles: readonly SpeechBubble[] | undefined,
  env: SidebarBubbleLayoutEnv,
): Map<ScheduleId, SidebarBubblePaintLayout> {
  const paints = new Map<ScheduleId, SidebarBubblePaintLayout>();
  if (env.bubblesHidden || bubbles == null || bubbles.length === 0) {
    return paints;
  }
  const byId = new Map(bubbles.map((bubble) => [bubble.id, bubble]));
  let progress = true;
  while (progress) {
    progress = false;
    for (const bubble of bubbles) {
      if (paints.has(bubble.id)) continue;
      if (!parentBubbleVisible(bubble, byId, paints, env)) continue;
      const measuredHeight = env.measuredHeightFor(bubble);
      if (bubble.target.kind === "bar" || bubble.target.kind === "milestone") {
        continue;
      }
      if (bubble.target.kind === "row") {
        const placement = rowPlacementForBubble(bubble, byId, env);
        if (placement == null) continue;
        paints.set(
          bubble.id,
          layoutSpeechBubblePaintAtRow({
            bubble,
            rowViewportTop: placement.rowViewportTop,
            rowHeight: env.rowHeight,
            sidebarWidth: env.sidebarWidth,
            scale: env.scale,
            measuredHeight,
          }),
        );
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

export function bubbleAnchorPointForTarget(params: {
  target: SpeechBubbleTarget;
  attach: BubbleAttach;
  bubbles: readonly SpeechBubble[];
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>;
  env: SidebarBubbleLayoutEnv;
}): { x: number; y: number } | null {
  if (params.target.kind === "bubble") {
    const parentPaint = params.paints.get(params.target.id);
    if (parentPaint == null) return null;
    return bubbleAttachPointOnBox(parentPaint.box, params.attach);
  }
  const byId = new Map(params.bubbles.map((bubble) => [bubble.id, bubble]));
  const probe: SpeechBubble = {
    id: "__probe__",
    target: params.target,
    attach: params.attach,
    dx: 0,
    dy: 0,
    width: 1,
    text: "x",
  };
  const placement = rowPlacementForBubble(probe, byId, params.env);
  if (placement == null) return null;
  return bubbleAttachPointInViewport({
    rowViewportTop: placement.rowViewportTop,
    rowHeight: params.env.rowHeight,
    sidebarWidth: params.env.sidebarWidth,
    scale: params.env.scale,
    attach: params.attach,
  });
}