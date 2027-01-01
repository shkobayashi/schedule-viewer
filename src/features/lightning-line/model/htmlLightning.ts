// 責務: HTML と SVG の書き出し用にイナズマ線の polyline を組み立てる。
import { parseDate } from "../../../shared/date/dates";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import type { VisibleRow } from "../../row/model/visibleRow";
import { buildLightningPolyline } from "./lightningPolyline";

function pairs(points: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < points.length; i += 2) {
    out.push(`${n(points[i])},${n(points[i + 1])}`);
  }
  return out.join(" ");
}

function n(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function renderHtmlLightning(
  visibleRows: readonly VisibleRow[],
  today: string,
  statuses: readonly StatusItem[],
  rowHeight: number,
  bodyTop: number,
  contentHeight: number,
  dateToX: (d: Date) => number,
  stroke: string,
): string {
  if (contentHeight <= 0) return "";
  const todayX = dateToX(parseDate(today));
  const points = buildLightningPolyline({
    visibleRows,
    originY: bodyTop,
    scrollY: 0,
    rowHeight,
    endY: bodyTop + contentHeight,
    today,
    statuses,
    dateToX,
    skipTrialRows: false,
    todayX,
  });
  return `<polyline points="${pairs(points)}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-opacity="0.55" stroke-linejoin="round" stroke-linecap="round"/>`;
}