import { estimateChartTextWidth } from "./connections";
import type { StickyDraw } from "./stickyRows";
import type { BubbleAnchor, BubbleAttach, ScheduleId, SpeechBubble, VisibleRow } from "./types";
import { anchorToAttach } from "./bubbleAttach";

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

export const BUBBLE_RETARGET_ROW_ATTACH: BubbleAttach = {
  side: "right",
  ratio: 0.5,
};

export function bubbleRetargetSnapRadius(scale: number): number {
  return BUBBLE_RETARGET_SNAP_RADIUS_BASE * scale;
}

export type RowRetargetCandidate = {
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
    candidates.push({ rowId: visibleRowId(row), x: point.x, y: point.y });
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