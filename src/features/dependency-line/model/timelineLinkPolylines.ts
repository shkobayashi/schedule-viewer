// 責務: 見えている前後の依存と繋がりの折れ線座標を組み立てる。
import type { DependencyLink } from "./dependencyGraph";
import { linkPoints, type LinkPolyline } from "./dependencyLineGeometry";
import { previewLinkBrokenWithOverrides } from "../../bar/model/dragDates";
import { isExplanationTrialVisibleRow } from "../../explain/model/explainOverlayPatterns";
import type { PreparedTimelineConnectionArc } from "./timelinePreparedConnectionArcs";
import type { TimelineLiveAnchor } from "../../bar/model/timelineLiveAnchors";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export type TimelineLinkPolyline = LinkPolyline & { broken: boolean };

export function buildTimelineLinkPolylines(input: {
  links: readonly DependencyLink[];
  preparedConnectionArcs: readonly PreparedTimelineConnectionArc[];
  liveAnchors: ReadonlyMap<ScheduleId, TimelineLiveAnchor>;
  visibleRows: readonly VisibleRow[];
  dragPreviewOverrides: ReadonlyMap<ScheduleId, { start: string; end: string }> | null;
  barHeight: number;
}): TimelineLinkPolyline[] {
  const dates = new Map<ScheduleId, { start: string; end: string }>();
  for (const row of input.visibleRows) {
    if (row.type === "task" && !isExplanationTrialVisibleRow(row)) {
      dates.set(row.task.id, row.task);
    }
  }
  const polylines: TimelineLinkPolyline[] = [];
  for (const link of input.links) {
    const from = input.liveAnchors.get(link.fromId);
    const to = input.liveAnchors.get(link.toId);
    if (!from || !to) continue;
    polylines.push({
      fromId: link.fromId,
      toId: link.toId,
      kind: "predecessor",
      broken: previewLinkBrokenWithOverrides(
        link,
        dates,
        input.dragPreviewOverrides ?? new Map(),
      ),
      points: linkPoints(from.linkRight, from.y, to.x, to.y, input.barHeight),
    });
  }
  for (const item of input.preparedConnectionArcs) {
    polylines.push({
      fromId: item.taskA,
      toId: item.taskB,
      kind: "connection",
      broken: false,
      points: item.geom.points,
    });
  }
  return polylines;
}
