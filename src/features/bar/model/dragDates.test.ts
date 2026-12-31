import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { addDays } from "../../../shared/date/utcDays";
import {
  datesMovedBy,
  datesResizedFromEnd,
  datesResizedFromStart,
  dragDateRectsClear,
  dragMoveDeltaDays,
  layoutDragDateChips,
  buildMoveDragPreviews,
  previewDatesForDrag,
  previewLinkBroken,
  previewLinkBrokenWithOverrides,
  resizeEndIso,
  type Rect,
} from "./dragDates";

const gap = 4;

function assertClearOfBar(start: Rect, end: Rect, bar: Rect) {
  expect(dragDateRectsClear(start, end, gap)).toBe(true);
  expect(dragDateRectsClear(start, bar, gap)).toBe(true);
  expect(dragDateRectsClear(end, bar, gap)).toBe(true);
}

function assertInside(
  box: Rect,
  viewport: { width: number; height: number },
) {
  expect(box.x).toBeGreaterThanOrEqual(-0.01);
  expect(box.y).toBeGreaterThanOrEqual(-0.01);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 0.01);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 0.01);
}

describe("layoutDragDateChips", () => {
  const viewport = { width: 400, height: 300 };
  const chip = { width: 40, height: 16 };

  // feature: EDIT-02, EDIT-03
  // spec: EDIT-02-DATE-CHIPS
  it("places both dates above the ends when the bar is long enough", () => {
    const bar = { x: 80, y: 90, width: 160, height: 20 };
    const layout = layoutDragDateChips({
      bar,
      start: chip,
      end: chip,
      viewport,
      gap,
    });
    assertClearOfBar(layout.start, layout.end, bar);
    assertInside(layout.start, viewport);
    assertInside(layout.end, viewport);
    expect(layout.start.x + layout.start.width / 2).toBeCloseTo(bar.x, 0);
    expect(layout.end.x + layout.end.width / 2).toBeCloseTo(bar.x + bar.width, 0);
    expect(layout.start.y + layout.start.height + gap).toBeLessThanOrEqual(bar.y + 0.01);
    expect(layout.end.y + layout.end.height + gap).toBeLessThanOrEqual(bar.y + 0.01);
  });

  // feature: EDIT-02, EDIT-03
  // spec: EDIT-02-DATE-CHIPS
  it("separates the chips when the bar is shorter than the labels", () => {
    const bar = { x: 180, y: 100, width: 8, height: 20 };
    const wide = { width: 80, height: 30 };
    const layout = layoutDragDateChips({
      bar,
      start: wide,
      end: wide,
      viewport,
      gap: 8,
    });
    expect(dragDateRectsClear(layout.start, layout.end, 8)).toBe(true);
    expect(dragDateRectsClear(layout.start, bar, 8)).toBe(true);
    expect(dragDateRectsClear(layout.end, bar, 8)).toBe(true);
    assertInside(layout.start, viewport);
    assertInside(layout.end, viewport);
  });

  // feature: EDIT-02
  // spec: EDIT-02-DATE-CHIPS
  it("shifts a chip inward when the end is at the screen edge", () => {
    const bar = { x: 150, y: 80, width: 40, height: 20 };
    const narrow = { width: 200, height: 300 };
    const layout = layoutDragDateChips({
      bar,
      start: chip,
      end: chip,
      viewport: narrow,
      gap,
    });
    assertClearOfBar(layout.start, layout.end, bar);
    assertInside(layout.start, narrow);
    assertInside(layout.end, narrow);
  });

  // feature: EDIT-02
  // spec: EDIT-02-DATE-CHIPS
  it("moves dates off the bar when the row is at the top of the chart", () => {
    const bar = { x: 120, y: 2, width: 80, height: 20 };
    const layout = layoutDragDateChips({
      bar,
      start: chip,
      end: chip,
      viewport,
      gap,
    });
    assertClearOfBar(layout.start, layout.end, bar);
    assertInside(layout.start, viewport);
    assertInside(layout.end, viewport);
    expect(layout.start.y + layout.start.height).toBeGreaterThan(bar.y);
  });

  // feature: EDIT-03
  // spec: EDIT-03-CHIP-AVOID
  it("keeps chips off the handle padding", () => {
    const bar = { x: 120, y: 0, width: 80, height: 20 };
    const avoid = { x: 116, y: 0, width: 88, height: 20 };
    const layout = layoutDragDateChips({
      bar,
      avoid,
      start: chip,
      end: { width: 36, height: 16 },
      viewport,
      gap,
    });
    expect(dragDateRectsClear(layout.start, avoid, gap)).toBe(true);
    expect(dragDateRectsClear(layout.end, avoid, gap)).toBe(true);
    expect(dragDateRectsClear(layout.start, layout.end, gap)).toBe(true);
    assertInside(layout.start, viewport);
    assertInside(layout.end, viewport);
  });

  // feature: EDIT-02
  // spec: EDIT-02-DATE-CHIPS
  it("avoids another bar when a clear slot exists", () => {
    const bar = { x: 100, y: 80, width: 120, height: 20 };
    const obstacle = { x: 40, y: 40, width: 240, height: 24 };
    const layout = layoutDragDateChips({
      bar,
      start: chip,
      end: chip,
      viewport,
      gap,
      obstacles: [obstacle],
    });
    assertClearOfBar(layout.start, layout.end, bar);
    expect(dragDateRectsClear(layout.start, obstacle, gap)).toBe(true);
    expect(dragDateRectsClear(layout.end, obstacle, gap)).toBe(true);
    expect(layout.start.x + layout.start.width + gap).toBeLessThanOrEqual(bar.x + 0.01);
    expect(layout.end.x).toBeGreaterThanOrEqual(bar.x + bar.width - 0.01);
  });
});

describe("dragMoveDeltaDays", () => {
  // feature: EDIT-02
  // spec: EDIT-02-DELTA-DATES
  it("rounds a 16px move at 10 px per day to 2 days", () => {
    expect(dragMoveDeltaDays(0, 16, 10)).toBe(2);
  });

  // feature: EDIT-02
  // spec: EDIT-02-DELTA-DATES
  it("rounds a 15px move at 10 px per day to 2 days", () => {
    expect(dragMoveDeltaDays(0, 15, 10)).toBe(2);
  });
});

describe("previewDatesForDrag", () => {
  const timelineStart = parseDate("2026-09-01");
  const xToDate = (x: number) => addDays(timelineStart, x / 10);
  const task = { start: "2026-09-14", end: "2026-09-19" };

  // feature: EDIT-02
  // spec: EDIT-02-DELTA-DATES
  it("moves start and end by the same rounded day count", () => {
    expect(dragMoveDeltaDays(0, 20, 10)).toBe(2);
    expect(datesMovedBy(task, 2)).toEqual({
      start: "2026-09-16",
      end: "2026-09-21",
    });
    expect(
      previewDatesForDrag(
        task,
        { kind: "move", barLeft: 20, barWidth: 50, originX: 0 },
        timelineStart,
        xToDate,
        10,
      ),
    ).toEqual({ start: "2026-09-16", end: "2026-09-21" });
  });

  // feature: EDIT-03
  // spec: EDIT-03-MIN-DAY-DATES
  it("snaps a resized end to the inclusive day and stops at the start", () => {
    expect(resizeEndIso(timelineStart, xToDate, 0, 30)).toBe("2026-09-03");
    expect(
      datesResizedFromEnd(task, timelineStart, xToDate, 130, 40),
    ).toEqual({ start: "2026-09-14", end: "2026-09-17" });
    expect(
      datesResizedFromEnd(
        { start: "2026-09-10" },
        timelineStart,
        xToDate,
        0,
        10,
      ),
    ).toEqual({ start: "2026-09-10", end: "2026-09-10" });
  });

  // feature: EDIT-03
  // spec: EDIT-03-MIN-DAY-DATES
  it("stops a resized start from passing the end", () => {
    expect(
      datesResizedFromStart({ end: "2026-09-03" }, timelineStart, xToDate, 50),
    ).toEqual({ start: "2026-09-06", end: "2026-09-06" });
  });
});

describe("buildMoveDragPreviews", () => {
  // feature: EDIT-02
  // spec: EDIT-02-MULTI-PREVIEW
  it("returns a preview per selected visible task", () => {
    const geometry = {
      taskId: "a",
      kind: "move" as const,
      barLeft: 120,
      barWidth: 40,
      barTop: 10,
      originX: 100,
    };
    const rows = [
      {
        task: { id: "a", start: "2026-09-01", end: "2026-09-05" },
        y: 20,
      },
      {
        task: { id: "b", start: "2026-09-10", end: "2026-09-12" },
        y: 44,
      },
    ];
    const selected = new Set(["a", "b"]);
    const pxPerDay = 10;
    const timelineOrigin = Date.UTC(2026, 8, 1);
    const dateToX = (d: Date) =>
      ((d.getTime() - timelineOrigin) / 86400000) * pxPerDay;
    const previews = buildMoveDragPreviews(
      geometry,
      rows,
      selected,
      pxPerDay,
      dateToX,
      0,
      24,
      12,
      () => 40,
    );
    expect(previews).toHaveLength(2);
    expect(previews[0].start).toBe("2026-09-03");
    expect(previews[1].start).toBe("2026-09-12");
    expect(previews[0].barLeft).toBe(120);
  });

  // feature: EDIT-02
  // spec: EDIT-02-MULTI-PREVIEW
  it("places multi-select preview barTop at 18 when scrollY is 8", () => {
    const geometry = {
      taskId: "a",
      kind: "move" as const,
      barLeft: 120,
      barWidth: 40,
      barTop: 10,
      originX: 100,
    };
    const rows = [
      {
        task: { id: "a", start: "2026-09-01", end: "2026-09-05" },
        y: 20,
      },
      {
        task: { id: "b", start: "2026-09-10", end: "2026-09-12" },
        y: 44,
      },
    ];
    const selected = new Set(["a", "b"]);
    const pxPerDay = 10;
    const timelineOrigin = Date.UTC(2026, 8, 1);
    const dateToX = (d: Date) =>
      ((d.getTime() - timelineOrigin) / 86400000) * pxPerDay;
    const previews = buildMoveDragPreviews(
      geometry,
      rows,
      selected,
      pxPerDay,
      dateToX,
      8,
      24,
      12,
      () => 40,
    );
    expect(previews).toHaveLength(2);
    expect(previews[0].barTop).toBe(18);
  });
});

describe("previewLinkBrokenWithOverrides", () => {
  // feature: VIEW-08, EDIT-02
  // spec: VIEW-08-PREVIEW-OVERRIDE
  it("recolors when either endpoint is in the override map", () => {
    const tasks = new Map([
      ["a", { start: "2026-09-01", end: "2026-09-05" }],
      ["b", { start: "2026-09-10", end: "2026-09-12" }],
    ]);
    const link = { fromId: "a", toId: "b", broken: false };
    const overrides = new Map([
      ["a", { start: "2026-09-06", end: "2026-09-11" }],
      ["b", { start: "2026-09-10", end: "2026-09-12" }],
    ]);
    expect(previewLinkBrokenWithOverrides(link, tasks, overrides)).toBe(true);
  });
});

describe("previewLinkBroken", () => {
  const tasks = new Map([
    ["a", { start: "2026-09-01", end: "2026-09-05" }],
    ["b", { start: "2026-09-10", end: "2026-09-12" }],
  ]);
  const link = { fromId: "a", toId: "b", broken: false };

  // feature: VIEW-08, EDIT-02
  // spec: VIEW-08-PREVIEW-TOUCHED
  it("recolors only the link touched by the dragged task", () => {
    expect(
      previewLinkBroken(link, tasks, {
        taskId: "a",
        start: "2026-09-06",
        end: "2026-09-10",
      }),
    ).toBe(false);
    expect(
      previewLinkBroken(link, tasks, {
        taskId: "a",
        start: "2026-09-07",
        end: "2026-09-11",
      }),
    ).toBe(true);
    expect(
      previewLinkBroken(
        { fromId: "a", toId: "b", broken: true },
        tasks,
        { taskId: "c", start: "2026-01-01", end: "2026-01-02" },
      ),
    ).toBe(true);
    expect(previewLinkBroken(link, tasks, null)).toBe(false);
  });

  // feature: VIEW-08
  // spec: VIEW-08-PREVIEW-SUCCESSOR
  it("uses the successor start when that task is dragged", () => {
    expect(
      previewLinkBroken(link, tasks, {
        taskId: "b",
        start: "2026-09-05",
        end: "2026-09-07",
      }),
    ).toBe(false);
    expect(
      previewLinkBroken(link, tasks, {
        taskId: "b",
        start: "2026-09-04",
        end: "2026-09-06",
      }),
    ).toBe(true);
  });
});
