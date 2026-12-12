import { bubbleAttachPointOnBarRect } from "./chartBarBubbleLayout";
import {
  bubbleAttachPointOnBox,
  bubbleBoxInViewport,
  estimateSidebarBubbleMeasuredHeight,
  nearestPointOnRectToPoint,
  type SidebarBubblePaintLayout,
} from "./bubbleLayout";
import { speechBubblesById } from "./bubbleGraph";
import {
  formatConnectionBubbleTargetId,
  parseBubbleLinkTargetId,
} from "./bubbleLinkTarget";
import type { DependencyLink } from "./dependencies";
import { daysBetween } from "./dates";
import { prepareTimelineConnectionArcs } from "./timelinePreparedConnectionArcs";
import { buildTimelineTaskAnchors } from "./timelineLiveAnchors";
import {
  buildTimelineLinkPolylines,
  type TimelineLinkPolyline,
} from "./timelineLinkPolylines";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
  TaskConnection,
  VisibleRow,
} from "./types";

export type ChartLinkBubbleLayoutEnv = {
  linkPolylines: readonly TimelineLinkPolyline[];
  scrollX: number;
  viewportWidth: number;
  viewportHeight: number;
  scale: number;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
  measuredHeightFor: (bubble: SpeechBubble) => number;
};

function polylineViewportBounds(
  points: readonly number[],
  scrollX: number,
): { x: number; y: number; width: number; height: number } | null {
  if (points.length < 2) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < points.length; i += 2) {
    const x = points[i]! - scrollX;
    const y = points[i + 1]!;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  if (!Number.isFinite(minX)) return null;
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  return { x: minX, y: minY, width, height };
}

function polylineBoundsVisibleInViewport(
  bounds: { x: number; width: number },
  viewportWidth: number,
): boolean {
  const left = bounds.x;
  const right = bounds.x + bounds.width;
  return right > 0 && left < viewportWidth;
}

function linkMatchesBubbleTarget(
  link: TimelineLinkPolyline,
  bubble: SpeechBubble,
): boolean {
  const parsed = parseBubbleLinkTargetId(bubble.target.id);
  if (parsed == null) return false;
  const linkKind = link.kind ?? "predecessor";
  if (bubble.target.kind === "predecessor") {
    if (linkKind !== "predecessor") return false;
    return link.fromId === parsed.fromId && link.toId === parsed.toId;
  }
  if (bubble.target.kind !== "connection") return false;
  if (linkKind !== "connection") return false;
  return (
    formatConnectionBubbleTargetId(link.fromId, link.toId) ===
    formatConnectionBubbleTargetId(parsed.fromId, parsed.toId)
  );
}

function linkPolylineForBubble(
  env: ChartLinkBubbleLayoutEnv,
  bubble: SpeechBubble,
): TimelineLinkPolyline | null {
  for (const link of env.linkPolylines) {
    if (linkMatchesBubbleTarget(link, bubble)) return link;
  }
  return null;
}

export function layoutChartLinkBubblePaint(params: {
  bubble: SpeechBubble;
  env: ChartLinkBubbleLayoutEnv;
  measuredHeight: number;
}): SidebarBubblePaintLayout | null {
  const link = linkPolylineForBubble(params.env, params.bubble);
  if (link == null) return null;
  const bounds = polylineViewportBounds(link.points, params.env.scrollX);
  if (bounds == null) return null;
  if (!polylineBoundsVisibleInViewport(bounds, params.env.viewportWidth)) {
    return null;
  }
  const anchorPoint = bubbleAttachPointOnBarRect(
    bounds,
    params.bubble.attach,
    0,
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

function linkRootPlacement(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  env: ChartLinkBubbleLayoutEnv,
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
  if (
    current.target.kind !== "predecessor" &&
    current.target.kind !== "connection"
  ) {
    return false;
  }
  return linkPolylineForBubble(env, current) != null;
}

function parentChartLinkBubbleVisible(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  paints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>,
  env: ChartLinkBubbleLayoutEnv,
): boolean {
  if (bubble.target.kind === "predecessor" || bubble.target.kind === "connection") {
    return linkRootPlacement(bubble, byId, env);
  }
  const parentId = bubble.target.id;
  if (env.collapsedBubbleIds.has(parentId)) return false;
  return paints.has(parentId);
}

export function layoutVisibleChartLinkBubblePaints(
  bubbles: readonly SpeechBubble[] | undefined,
  env: ChartLinkBubbleLayoutEnv,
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
      if (!parentChartLinkBubbleVisible(bubble, byId, paints, env)) continue;
      const measuredHeight = env.measuredHeightFor(bubble);
      if (
        bubble.target.kind === "predecessor" ||
        bubble.target.kind === "connection"
      ) {
        const paint = layoutChartLinkBubblePaint({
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

export function chartLinkBubbleLayoutEnvFromTimeline(input: {
  linkPolylines: readonly TimelineLinkPolyline[];
  scrollX: number;
  viewportWidth: number;
  viewportHeight: number;
  scale: number;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  measuredHeightFor?: (bubble: SpeechBubble) => number;
}): ChartLinkBubbleLayoutEnv {
  return {
    linkPolylines: input.linkPolylines,
    scrollX: input.scrollX,
    viewportWidth: input.viewportWidth,
    viewportHeight: input.viewportHeight,
    scale: input.scale,
    collapsedBubbleIds: input.collapsedBubbleIds ?? new Set(),
    bubblesHidden: input.bubblesHidden ?? false,
    measuredHeightFor:
      input.measuredHeightFor ??
      ((bubble) =>
        estimateSidebarBubbleMeasuredHeight(
          bubble.text,
          bubble.width,
          input.scale,
        )),
  };
}

export function chartLinkBubbleLayoutEnvForExport(input: {
  linkPolylines: readonly TimelineLinkPolyline[];
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  measuredHeightFor?: (bubble: SpeechBubble) => number;
}): ChartLinkBubbleLayoutEnv {
  return chartLinkBubbleLayoutEnvFromTimeline({
    linkPolylines: input.linkPolylines,
    scrollX: 0,
    viewportWidth: 10_000_000,
    viewportHeight: 10_000_000,
    scale: 1,
    collapsedBubbleIds: input.collapsedBubbleIds,
    bubblesHidden: input.bubblesHidden,
    measuredHeightFor: input.measuredHeightFor,
  });
}

/** 線に付く吹き出し（`predecessor` / `connection` 根とその子）。 */
export function chartLinkSpeechBubbles(
  bubbles: readonly SpeechBubble[] | undefined,
): SpeechBubble[] {
  if (bubbles == null || bubbles.length === 0) return [];
  const byId = speechBubblesById(bubbles);
  const isLinkRoot = (bubble: SpeechBubble): boolean => {
    let current: SpeechBubble = bubble;
    const visited = new Set<ScheduleId>();
    while (current.target.kind === "bubble") {
      if (visited.has(current.id)) return false;
      visited.add(current.id);
      const parent = byId.get(current.target.id);
      if (parent == null) return false;
      current = parent;
    }
    return (
      current.target.kind === "predecessor" ||
      current.target.kind === "connection"
    );
  };
  return bubbles.filter(isLinkRoot);
}

export function linkBubbleAttachPointFromPolyline(
  points: readonly number[],
  scrollX: number,
  attach: BubbleAttach,
): { x: number; y: number } | null {
  const bounds = polylineViewportBounds(points, scrollX);
  if (bounds == null) return null;
  return bubbleAttachPointOnBarRect(bounds, attach, 0);
}

/** 書き出し SVG／HTML 用の折れ線（チャート原点・scroll 0）。 */
export function buildExportLinkPolylines(input: {
  visibleRows: VisibleRow[];
  headerHeight: number;
  milestoneBandHeight: number;
  rowHeight: number;
  barHeight: number;
  pxPerDay: number;
  timelineStart: Date;
  links: readonly DependencyLink[];
  connections?: readonly TaskConnection[];
}): TimelineLinkPolyline[] {
  const bodyTop = input.headerHeight + input.milestoneBandHeight;
  const rows = input.visibleRows.map((row) => ({
    ...row,
    y: bodyTop + row.y,
  }));
  const dateToX = (d: Date) =>
    daysBetween(input.timelineStart, d) * input.pxPerDay;
  const liveAnchors = buildTimelineTaskAnchors({
    visibleRows: rows,
    scrollY: 0,
    rowHeight: input.rowHeight,
    barHeight: input.barHeight,
    pxPerDay: input.pxPerDay,
    dateToX,
  });
  const preparedConnectionArcs = prepareTimelineConnectionArcs({
    connections: input.connections ?? [],
    visibleRows: rows,
    scrollY: 0,
    rowHeight: input.rowHeight,
    barHeight: input.barHeight,
    bodyHeight: 10_000_000,
    dateToX,
    pxPerDay: input.pxPerDay,
    liveAnchors,
  });
  return buildTimelineLinkPolylines({
    links: input.links,
    preparedConnectionArcs,
    liveAnchors,
    visibleRows: rows,
    dragPreviewOverrides: null,
    barHeight: input.barHeight,
  });
}