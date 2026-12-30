import { describe, expect, it } from "vitest";
import { parseDate } from "../../../model/dates";
import type { Task, VisibleRow } from "../../../model/types";
import { contentYToViewportY } from "../../../shared/chart-space/model/chartVerticalMap";
import { buildTimelineLightningPolyline } from "./lightningPolyline";

const task: Task = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "A",
  start: "2026-04-01",
  end: "2026-04-03",
  assigneeIds: [],
  status: "in-progress",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
  note: "",
};

describe("buildTimelineLightningPolyline", () => {
  // feature: VIEW-07
  it("starts and ends on today x at top and body bottom", () => {
    const todayDate = parseDate("2026-04-01");
    const dateToX = (d: Date) =>
      ((d.getTime() - todayDate.getTime()) / 86400000) * 10;
    const rows: VisibleRow[] = [{ type: "task", task, y: 20 }];
    const points = buildTimelineLightningPolyline({
      visibleRows: rows,
      scrollY: 0,
      rowHeight: 24,
      bodyHeight: 200,
      today: "2026-04-01",
      todayDate,
      statuses: [],
      dateToX,
    });
    expect(points[0]).toBe(0);
    expect(points[1]).toBe(0);
    expect(points[points.length - 2]).toBe(0);
    expect(points[points.length - 1]).toBe(200);
  });

  // feature: VIEW-07
  it("keeps viewport y equal to content y minus scroll plus half row height", () => {
    const todayDate = parseDate("2026-04-01");
    const dateToX = (d: Date) =>
      ((d.getTime() - todayDate.getTime()) / 86400000) * 10;
    const rows: VisibleRow[] = [{ type: "task", task, y: 20 }];
    const points = buildTimelineLightningPolyline({
      visibleRows: rows,
      scrollY: 8,
      rowHeight: 24,
      bodyHeight: 200,
      today: "2026-04-01",
      todayDate,
      statuses: [],
      dateToX,
    });
    expect(points[3]).toBe(24);
    expect(points[3]).toBe(contentYToViewportY(20, 8) + 24 / 2);
    expect(points[3]).not.toBe(32);
  });
});
