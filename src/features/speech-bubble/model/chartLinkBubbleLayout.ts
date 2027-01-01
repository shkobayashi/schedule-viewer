// 責務: 前後線と繋がり線に付く吹き出しの配置とスナップ候補を計算する。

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
import { connectionPairKey } from "../../dependency-line/model/connectionGraph";
import type { DependencyLink } from "../../dependency-line/model/dependencyGraph";
import { pointOnPolylineAtRatio } from "../../dependency-line/model/dependencyLineGeometry";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import { prepareTimelineConnectionArcs } from "../../dependency-line/model/timelinePreparedConnectionArcs";
import { buildTimelineTaskAnchors } from "../../bar/model/timelineLiveAnchors";
import {
  buildTimelineLinkPolylines,
  type TimelineLinkPolyline,
} from "../../dependency-line/model/timelineLinkPolylines";
import { chartBubbleViewportX } from "./chartBubbleViewport";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
  TaskConnection,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export type ChartLinkBubbleLayoutEnv = {
  /** ライブ経路では points の x がチャート表示座標（scrollX 適用済み）。 */
  linkPolylines: readonly TimelineLinkPolyline[];
  scrollX: number;
  viewportWidth: number;
  viewportHeight: number;
  scale: number;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  bubblesHidden: boolean;
  measuredHeightFor: (bubble: SpeechBubble) => number;
};

function linkMatchesBubbleTarget(
  link: TimelineLinkPolyline,
  bubble: SpeechBubble,
): boolean {
  const linkKind = link.kind ?? "predecessor";
  if (bubble.target.kind === "predecessor") {
    if (linkKind !== "predecessor") return false;
    return (
      link.fromId === bubble.target.peer && link.toId === bubble.target.id
    );
  }
  if (bubble.target.kind !== "connection") return false;
  if (linkKind !== "connection") return false;
  return (
    connectionPairKey(link.fromId, link.toId) ===
    connectionPairKey(bubble.target.id, bubble.target.peer)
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
  const bodyPoint = pointOnPolylineAtRatio(
    link.points,
    params.bubble.attach.ratio,
  );
  if (bodyPoint == null) return null;
  const anchorPoint = {
    x: chartBubbleViewportX(bodyPoint.x, params.env.scrollX, "viewport"),
    y: bodyPoint.y,
  };
  if (anchorPoint.x < 0 || anchorPoint.x > params.env.viewportWidth) {
    return null;
  }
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
  return speechBubblesFollowingRoot(
    bubbles,
    (kind) => kind === "predecessor" || kind === "connection",
  );
}

export const CHART_LINK_RETARGET_RATIOS: readonly number[] = [
  0, 0.25, 0.5, 0.75, 1,
];

const CHART_LINK_RETARGET_SIDE: BubbleAttach["side"] = "right";

function linkSnapAnchorsForPolyline(
  link: TimelineLinkPolyline,
  scrollX: number,
  viewportWidth: number,
  buildTarget: (
    fromId: ScheduleId,
    toId: ScheduleId,
    ratio: number,
  ) => {
    target: SpeechBubble["target"];
    keyPrefix: string;
    dataset: Record<string, string>;
    matches: (bubble: SpeechBubble) => boolean;
  },
): BubbleSnapAnchor[] {
  const linkAnchors: BubbleSnapAnchor[] = [];
  let anyVisible = false;
  for (const ratio of CHART_LINK_RETARGET_RATIOS) {
    const bodyPoint = pointOnPolylineAtRatio(link.points, ratio);
    if (bodyPoint == null) continue;
    const x = chartBubbleViewportX(bodyPoint.x, scrollX, "viewport");
    if (x >= 0 && x <= viewportWidth) anyVisible = true;
    const built = buildTarget(link.fromId, link.toId, ratio);
    linkAnchors.push({
      key: `${built.keyPrefix}-${ratio}`,
      x,
      y: bodyPoint.y,
      target: built.target,
      attach: { side: CHART_LINK_RETARGET_SIDE, ratio },
      dataset: built.dataset,
      matches: built.matches,
      cycleBubbleId: null,
    });
  }
  return anyVisible ? linkAnchors : [];
}

export function predecessorSnapAnchors(
  polyline: TimelineLinkPolyline,
  scrollX: number,
  viewportWidth: number,
): BubbleSnapAnchor[] {
  const out: BubbleSnapAnchor[] = [];
  for (const link of [polyline]) {
    const linkKind = link.kind ?? "predecessor";
    if (linkKind !== "predecessor") continue;
    out.push(
      ...linkSnapAnchorsForPolyline(
        link,
        scrollX,
        viewportWidth,
        (from, to, ratio) => ({
          keyPrefix: `link-predecessor-${from}-${to}`,
          target: { kind: "predecessor", id: to, peer: from },
          dataset: {
            "data-retarget-link-kind": "predecessor",
            "data-retarget-from-id": from,
            "data-retarget-to-id": to,
            "data-retarget-ratio": String(ratio),
          },
          matches: (bubble) =>
            bubble.target.kind === "predecessor" &&
            bubble.target.id === to &&
            bubble.target.peer === from &&
            bubble.attach.ratio === ratio,
        }),
      ),
    );
  }
  return out;
}

export function connectionSnapAnchors(
  link: TimelineLinkPolyline,
  scrollX: number,
  viewportWidth: number,
): BubbleSnapAnchor[] {
  const linkKind = link.kind ?? "predecessor";
  if (linkKind !== "connection") return [];
  const { fromId, toId } = link;
  const id = fromId < toId ? fromId : toId;
  const peer = fromId < toId ? toId : fromId;
  const pairKey = connectionPairKey(id, peer);
  return linkSnapAnchorsForPolyline(
    link,
    scrollX,
    viewportWidth,
    (from, to, ratio) => ({
      keyPrefix: `link-connection-${from}-${to}`,
      target: { kind: "connection", id, peer },
      dataset: {
        "data-retarget-link-kind": "connection",
        "data-retarget-from-id": from,
        "data-retarget-to-id": to,
        "data-retarget-ratio": String(ratio),
      },
      matches: (bubble) =>
        bubble.target.kind === "connection" &&
        connectionPairKey(bubble.target.id, bubble.target.peer) === pairKey &&
        bubble.attach.ratio === ratio,
    }),
  );
}

export function linkSpeechBubbleAddOffer(
  link: TimelineLinkPolyline,
  pointer: { x: number; y: number },
): SpeechBubbleAddOffer | null {
  const linkKind = link.kind ?? "predecessor";
  let target: SpeechBubble["target"] | null = null;
  if (linkKind === "predecessor") {
    target = { kind: "predecessor", id: link.toId, peer: link.fromId };
  } else if (linkKind === "connection") {
    const { fromId, toId } = link;
    const id = fromId < toId ? fromId : toId;
    const peer = fromId < toId ? toId : fromId;
    target = { kind: "connection", id, peer };
  }
  if (target == null) return null;

  let bestRatio: number | null = null;
  let bestDist = Infinity;
  for (const ratio of CHART_LINK_RETARGET_RATIOS) {
    const bodyPoint = pointOnPolylineAtRatio(link.points, ratio);
    if (bodyPoint == null) continue;
    const x = chartBubbleViewportX(bodyPoint.x, 0, "viewport");
    const y = bodyPoint.y;
    const dist = Math.hypot(pointer.x - x, pointer.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      bestRatio = ratio;
    }
  }
  if (bestRatio == null) return null;
  return {
    target,
    attach: { side: CHART_LINK_RETARGET_SIDE, ratio: bestRatio },
  };
}

export function linkBubbleAttachPointFromPolyline(
  points: readonly number[],
  scrollX: number,
  attach: BubbleAttach,
): { x: number; y: number } | null {
  void attach.side;
  const bodyPoint = pointOnPolylineAtRatio(points, attach.ratio);
  if (bodyPoint == null) return null;
  return {
    x: chartBubbleViewportX(bodyPoint.x, scrollX, "viewport"),
    y: bodyPoint.y,
  };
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