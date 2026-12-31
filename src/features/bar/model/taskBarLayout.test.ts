import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import type { Task } from "../../../core/schedule/types";
import {
  clipTaskBarRectToDate,
  taskBarAnchorInBody,
  taskBarRectInBody,
} from "./taskBarLayout";

const task = (start: string, end: string): Task => ({
  id: "t1",
  name: "t1",
  start,
  end,
  assigneeIds: [],
  status: "not-started",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
  tags: [],
});

/** TaskBar / ResizeHandles が taskBarRectInBody に渡すのと同じ引数。 */
function rendererTaskBarLayout(input: {
  task: Task;
  viewportRowTop: number;
  rowHeight: number;
  barHeight: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  barLeft?: number;
  barWidth?: number;
}) {
  return taskBarRectInBody(input);
}

/** Timeline の taskAnchors が taskBarAnchorInBody に渡すのと同じ引数。 */
function rendererTaskAnchor(input: {
  task: Task;
  viewportRowTop: number;
  rowHeight: number;
  barHeight: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  barLeft?: number;
  barWidth?: number;
}) {
  return taskBarAnchorInBody(input);
}

describe("taskBarLayout matches renderer calls", () => {
  const timelineStart = parseDate("2026-01-01");
  const cases = [
    { uiScale: 1, pxPerDay: 8, rowHeight: 26, barHeight: 14 },
    { uiScale: 1, pxPerDay: 40, rowHeight: 26, barHeight: 14 },
    { uiScale: 1.5, pxPerDay: 8, rowHeight: 32, barHeight: 16 },
    { uiScale: 1.5, pxPerDay: 40, rowHeight: 32, barHeight: 16 },
  ] as const;

  for (const { pxPerDay, rowHeight, barHeight } of cases) {
    it(`task bar rect pxPerDay=${pxPerDay} rowHeight=${rowHeight}`, () => {
      const scrollX = 0;
      const dateToX = (d: Date) =>
        Math.floor((d.getTime() - timelineStart.getTime()) / 86400000) *
          pxPerDay -
        scrollX;
      const viewportRowTop = 52;
      const sample = task("2026-01-05", "2026-01-10");
      const layout = {
        task: sample,
        viewportRowTop,
        rowHeight,
        barHeight,
        pxPerDay,
        dateToX,
      };
      const rect = rendererTaskBarLayout(layout);
      const anchor = rendererTaskAnchor(layout);
      expect(rect.y + barHeight / 2).toBe(anchor.y);
      expect(rect.x).toBe(anchor.x);
      expect(rect.x + rect.width).toBe(anchor.right);
      expect(rect.height).toBe(barHeight);
    });
  }
});

describe("clipTaskBarRectToDate", () => {
  const origin = parseDate("2026-04-01");
  const pxPerDay = 10;
  const dateToX = (d: Date) =>
    Math.floor((d.getTime() - origin.getTime()) / 86400000) * pxPerDay;

  // feature: VIEW-02
  // spec: VIEW-02-CLIP-TO-DATE
  it("clips a 15px bar to the remainder of 2026-04-02 starting at x 10", () => {
    const bar = { x: 0, y: 14, width: 15, height: 16 };
    expect(bar.width).toBe(15);
    const clipped = clipTaskBarRectToDate(
      bar,
      "2026-04-02",
      dateToX,
      pxPerDay,
    );
    expect(clipped.x).toBe(10);
    expect(clipped.width).toBe(5);
    expect(clipped.y).toBe(14);
    expect(clipped.height).toBe(16);
  });

  // feature: VIEW-02
  // spec: VIEW-02-CLIP-TO-DATE
  it("clips a 25px bar to the remainder of 2026-04-03 starting at x 20", () => {
    const bar = { x: 0, y: 14, width: 25, height: 16 };
    expect(bar.width).toBe(25);
    const clipped = clipTaskBarRectToDate(
      bar,
      "2026-04-03",
      dateToX,
      pxPerDay,
    );
    expect(clipped.x).toBe(20);
    expect(clipped.width).toBe(5);
    expect(clipped.y).toBe(14);
    expect(clipped.height).toBe(16);
  });
});
