import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { BUILTIN_STATUS_ITEMS } from "../../../core/catalog/statusCatalog";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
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
  // spec: VIEW-07-POLY-START-END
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
  // spec: VIEW-07-VIEWPORT-Y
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

  // feature: VIEW-07
  // spec: VIEW-07-POLY-NOT-STARTED-X
  it("folds not-started in-period row to start date x", () => {
    const todayDate = parseDate("2026-04-02");
    const dateToX = (d: Date) =>
      ((d.getTime() - parseDate("2026-04-01").getTime()) / 86400000) * 10;
    const notStartedTask: Task = { ...task, status: "not-started" };
    const rows: VisibleRow[] = [
      { type: "task", task: notStartedTask, y: 20 },
    ];
    const points = buildTimelineLightningPolyline({
      visibleRows: rows,
      scrollY: 0,
      rowHeight: 24,
      bodyHeight: 200,
      today: "2026-04-02",
      todayDate,
      statuses: BUILTIN_STATUS_ITEMS,
      dateToX,
    });
    expect(points).toEqual([10, 0, 0, 32, 10, 200]);
  });

  // feature: VIEW-07
  // spec: VIEW-07-POLY-GROUP-TODAY
  it("keeps group row on today x", () => {
    const todayDate = parseDate("2026-04-02");
    const dateToX = (d: Date) =>
      ((d.getTime() - parseDate("2026-04-01").getTime()) / 86400000) * 10;
    const rows: VisibleRow[] = [
      {
        type: "group",
        id: "00000000-0000-4000-8000-000000000002",
        categoryId: "00000000-0000-4000-8000-000000000003",
        category: "cat",
        label: "G",
        y: 20,
        collapsed: false,
        summary: null,
        rollupPercent: null,
      },
    ];
    const points = buildTimelineLightningPolyline({
      visibleRows: rows,
      scrollY: 0,
      rowHeight: 24,
      bodyHeight: 200,
      today: "2026-04-02",
      todayDate,
      statuses: BUILTIN_STATUS_ITEMS,
      dateToX,
    });
    expect(points[2]).toBe(10);
    expect(points[4]).toBe(10);
  });

  // feature: VIEW-07
  // spec: VIEW-07-POLY-SKIP-TRIAL
  it("skips explanation trial rows on screen", () => {
    const todayDate = parseDate("2026-04-02");
    const dateToX = (d: Date) =>
      ((d.getTime() - parseDate("2026-04-01").getTime()) / 86400000) * 10;
    const rows: VisibleRow[] = [
      { type: "task", task, y: 20 },
      {
        type: "task",
        task,
        y: 48,
        explanationTrial: { patternId: "trial-1", color: "#336699" },
      },
    ];
    const points = buildTimelineLightningPolyline({
      visibleRows: rows,
      scrollY: 0,
      rowHeight: 24,
      bodyHeight: 200,
      today: "2026-04-02",
      todayDate,
      statuses: BUILTIN_STATUS_ITEMS,
      dateToX,
    });
    expect(points.length).toBe(6);
  });
});
