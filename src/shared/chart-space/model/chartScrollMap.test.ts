import { describe, expect, it } from "vitest";
import { parseDate } from "../../../model/dates";
import {
  chartDayIndexAtViewportX,
  contentXToViewportX,
  isoDateAtChartX,
  viewportXToContentX,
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
  });
});