// 責務: HTML と SVG の書き出し用に前後の依存線と矢印 marker を組み立てる。
import { contentYToViewportY } from "../../../shared/chart-space/model/chartVerticalMap";
import { parseDate } from "../../../shared/date/dates";
import { taskBarExclusiveEnd } from "../../../core/schedule/timeline";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import type { DependencyLink } from "./dependencyGraph";
import {
  LINK_BROKEN_STROKE_WIDTH,
  LINK_POINTER_LENGTH,
  LINK_STROKE_WIDTH,
  linkPoints,
  linkRight,
} from "./dependencyLineGeometry";

function n(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function pairs(points: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < points.length; i += 2) {
    out.push(`${n(points[i])},${n(points[i + 1])}`);
  }
  return out.join(" ");
}

export function renderHtmlDependencyMarkers(
  okFill: string,
  brokenFill: string,
): string {
  return `<marker id="arrow" markerWidth="${LINK_POINTER_LENGTH}" markerHeight="${LINK_POINTER_LENGTH}" refX="${LINK_POINTER_LENGTH - 1}" refY="${LINK_POINTER_LENGTH / 2}" orient="auto">
      <path d="M0,0 L${LINK_POINTER_LENGTH},${LINK_POINTER_LENGTH / 2} L0,${LINK_POINTER_LENGTH} Z" fill="${okFill}"/>
    </marker>
    <marker id="arrow-broken" markerWidth="${LINK_POINTER_LENGTH}" markerHeight="${LINK_POINTER_LENGTH}" refX="${LINK_POINTER_LENGTH - 1}" refY="${LINK_POINTER_LENGTH / 2}" orient="auto">
      <path d="M0,0 L${LINK_POINTER_LENGTH},${LINK_POINTER_LENGTH / 2} L0,${LINK_POINTER_LENGTH} Z" fill="${brokenFill}"/>
    </marker>`;
}

export function renderHtmlDependencyLinks(
  visibleRows: readonly VisibleRow[],
  links: readonly DependencyLink[],
  bodyTop: number,
  rowHeight: number,
  barHeight: number,
  dateToX: (d: Date) => number,
  linkOk: string,
  linkBroken: string,
): string {
  const byId = new Map<
    ScheduleId,
    { x: number; right: number; y: number }
  >();
  for (const row of visibleRows) {
    if (row.type !== "task") continue;
    const x = dateToX(parseDate(row.task.start));
    const right = linkRight(x, dateToX(taskBarExclusiveEnd(row.task)));
    byId.set(row.task.id, {
      x,
      right,
      y:
        bodyTop +
        contentYToViewportY(row.y, 0) +
        rowHeight / 2,
    });
  }
  return links
    .flatMap((link) => {
      const from = byId.get(link.fromId);
      const to = byId.get(link.toId);
      if (!from || !to) return [];
      const color = link.broken ? linkBroken : linkOk;
      const marker = link.broken ? "arrow-broken" : "arrow";
      const strokeWidth = link.broken
        ? LINK_BROKEN_STROKE_WIDTH
        : LINK_STROKE_WIDTH;
      return [
        `<polyline points="${pairs(linkPoints(from.right, from.y, to.x, to.y, barHeight))}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" marker-end="url(#${marker})"/>`,
      ];
    })
    .join("\n  ");
}