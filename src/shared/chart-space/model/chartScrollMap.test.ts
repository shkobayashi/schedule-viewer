import { describe, expect, it } from "vitest";
import { parseDate } from "../../../model/dates";
import {
  chartDayIndexAtViewportX,
  contentXToViewportX,
  isoDateAtChartX,
  timelineHeaderScrollAnchorDay,
  viewportXToContentX,
  visibleDayIndexRange,
} from "./chartScrollMap";

const timelineStart = parseDate("2026-01-01");

describe("chartScrollMap", () => {
  it("content and viewport x round-trip through scrollX", () => {
    const scrollValues = [0, 120, 47];
    for (const scrollX of scrollValues) {
      const contentX = 400;
      const viewportX = contentXToViewportX(contentX, scrollX);
      expect(viewportX).toBe(contentX - scrollX);
      expect(viewportXToContentX(viewportX, scrollX)).toBe(contentX);
    }
  });

  it("keeps day left edge on the same calendar day when pxPerDay does not divide evenly", () => {
    const pxPerDay = 22 * 1.4 * 1.4;
    const index = 3;
    const left = index * pxPerDay;
    const nextLeft = (index + 1) * pxPerDay;
    expect(isoDateAtChartX(timelineStart, 0, pxPerDay, left, 40)).toBe(
      "2026-01-04",
    );
    expect(isoDateAtChartX(timelineStart, 0, pxPerDay, nextLeft - 0.01, 40)).toBe(
      "2026-01-04",
    );
    expect(isoDateAtChartX(timelineStart, 0, pxPerDay, nextLeft, 40)).toBe(
      "2026-01-05",
    );
    expect(chartDayIndexAtViewportX(0, pxPerDay, left)).toBe(index);
    expect(chartDayIndexAtViewportX(0, pxPerDay, nextLeft - 0.01)).toBe(index);
    expect(chartDayIndexAtViewportX(0, pxPerDay, nextLeft)).toBe(index + 1);
  });

  it("returns null from chartDayIndexAtViewportX when pxPerDay is not positive", () => {
    expect(chartDayIndexAtViewportX(0, 0, 10)).toBeNull();
    expect(chartDayIndexAtViewportX(0, -5, 10)).toBeNull();
  });

  it("returns null from chartDayIndexAtViewportX when coordinates are not finite", () => {
    expect(chartDayIndexAtViewportX(Number.NaN, 40, 0)).toBeNull();
    expect(chartDayIndexAtViewportX(0, 40, Number.POSITIVE_INFINITY)).toBeNull();
    expect(chartDayIndexAtViewportX(Number.NaN, 40, 10)).toBeNull();
  });

  it("adds scrollX when mapping viewport x to a day index", () => {
    expect(chartDayIndexAtViewportX(80, 40, 0)).toBe(2);
    expect(chartDayIndexAtViewportX(80, 40, 40)).toBe(3);
  });

  it("returns the first timeline day at chart x zero", () => {
    expect(isoDateAtChartX(timelineStart, 0, 10, 0, 10)).toBe("2026-01-01");
  });

  it("returns null from isoDateAtChartX when chartX is not finite", () => {
    expect(isoDateAtChartX(timelineStart, 0, 10, Number.NaN, 10)).toBeNull();
    expect(
      isoDateAtChartX(timelineStart, 0, 10, Number.POSITIVE_INFINITY, 10),
    ).toBeNull();
  });

  it("returns null from isoDateAtChartX before the first day and at or past totalDays", () => {
    expect(isoDateAtChartX(timelineStart, 0, 10, -0.1, 10)).toBeNull();
    expect(isoDateAtChartX(timelineStart, 0, 10, 100, 10)).toBeNull();
    expect(isoDateAtChartX(timelineStart, 0, 10, 99.999, 10)).toBe("2026-01-10");
  });

  it("returns null from isoDateAtChartX when scrollX is not finite", () => {
    expect(isoDateAtChartX(timelineStart, Number.NaN, 10, 0, 10)).toBeNull();
  });

  it("returns null from isoDateAtChartX when pxPerDay is not positive", () => {
    expect(isoDateAtChartX(timelineStart, 0, 0, 5, 10)).toBeNull();
    expect(isoDateAtChartX(timelineStart, 0, -2, 5, 10)).toBeNull();
  });

  it("returns null from isoDateAtChartX when chartDayIndexAtViewportX cannot resolve a day", () => {
    expect(isoDateAtChartX(timelineStart, 0, 0, 25, 10)).toBeNull();
    expect(isoDateAtChartX(timelineStart, 0, 10, Number.NaN, 10)).toBeNull();
    expect(isoDateAtChartX(timelineStart, Number.NaN, 10, 0, 10)).toBeNull();
  });

  it("resolves iso dates along a scrolled chart x", () => {
    expect(isoDateAtChartX(timelineStart, 25, 10, 4.999, 10)).toBe("2026-01-03");
    expect(isoDateAtChartX(timelineStart, 25, 10, 5, 10)).toBe("2026-01-04");
  });

  it("floors scroll offset into timelineHeaderScrollAnchorDay range", () => {
    expect(timelineHeaderScrollAnchorDay(0, 10, 30)).toBe(0);
    expect(timelineHeaderScrollAnchorDay(25, 10, 30)).toBe(2);
    expect(timelineHeaderScrollAnchorDay(500, 10, 30)).toBe(29);
  });

  it("clamps timelineHeaderScrollAnchorDay when pxPerDay is zero", () => {
    expect(timelineHeaderScrollAnchorDay(100, 0, 10)).toBe(9);
  });

  it("derives visibleDayIndexRange from scroll width and margin", () => {
    expect(visibleDayIndexRange(200, 40, 400, 30)).toEqual({
      start: 2,
      end: 18,
    });
  });

  it("returns the full day span from visibleDayIndexRange when pxPerDay is not positive", () => {
    expect(visibleDayIndexRange(200, 0, 400, 30)).toEqual({
      start: 0,
      end: 30,
    });
    expect(visibleDayIndexRange(200, -5, 400, 30)).toEqual({
      start: 0,
      end: 30,
    });
  });
});