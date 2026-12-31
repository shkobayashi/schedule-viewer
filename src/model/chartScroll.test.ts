import { describe, expect, it } from "vitest";
import { parseDate } from "../shared/date/dates";
import {
  scrollXForToday,
  scrollXToPreserveVisibleBarSpan,
  scrollXToRevealTask,
  visibleBarSpanInChart,
} from "./chartScroll";

describe("scrollXForToday", () => {
  const start = parseDate("2026-04-01");
  const pxPerDay = 22;
  const width = 200;

  it("scrolls so today sits near the left margin", () => {
    const x = scrollXForToday("2026-04-10", start, 30, pxPerDay, width);
    expect(x).toBe(9 * pxPerDay - 40);
  });

  it("clamps when today is before the range", () => {
    expect(scrollXForToday("2026-03-01", start, 30, pxPerDay, width)).toBe(0);
  });

  it("clamps when today is after the range", () => {
    const max = 30 * pxPerDay - width;
    expect(scrollXForToday("2026-05-15", start, 30, pxPerDay, width)).toBe(max);
  });
});

describe("visibleBarSpanInChart", () => {
  // feature: EDIT-01
  it("returns null when the chart has no width", () => {
    expect(visibleBarSpanInChart(10, 200, 0, 0)).toBeNull();
  });

  // feature: EDIT-01
  it("returns null when the bar is entirely off screen", () => {
    expect(visibleBarSpanInChart(500, 600, 0, 400)).toBeNull();
  });

  // feature: EDIT-01
  it("returns the intersection when the bar overlaps the viewport", () => {
    expect(visibleBarSpanInChart(350, 520, 100, 400)).toEqual({
      visLeft: 350,
      visRight: 500,
    });
  });

  // feature: EDIT-01
  it("uses the viewport left and bar right when the left end was off-screen", () => {
    const scrollX = 120;
    const chartWidth = 400;
    expect(visibleBarSpanInChart(40, 380, scrollX, chartWidth)).toEqual({
      visLeft: scrollX,
      visRight: 380,
    });
  });

  // feature: EDIT-01
  it("uses the bar left and viewport right when the right end was off-screen", () => {
    const scrollX = 0;
    const chartWidth = 400;
    expect(visibleBarSpanInChart(80, 900, scrollX, chartWidth)).toEqual({
      visLeft: 80,
      visRight: scrollX + chartWidth,
    });
  });
});

describe("scrollXToPreserveVisibleBarSpan", () => {
  const maxScrollX = 5000;
  const chartBefore = 480;

  // feature: EDIT-01
  it("does not scroll when the narrowed chart is wider than the visible span", () => {
    const scrollX = 50;
    expect(
      scrollXToPreserveVisibleBarSpan(350, 400, scrollX, 500, maxScrollX),
    ).toBe(scrollX);
  });

  // feature: EDIT-01
  it("scrolls the minimum amount when the span would be clipped on the right", () => {
    const visLeft = 350;
    const visRight = 400;
    const scrollX = 50;
    const narrowedWidth = 200;
    expect(
      scrollXToPreserveVisibleBarSpan(
        visLeft,
        visRight,
        scrollX,
        narrowedWidth,
        maxScrollX,
      ),
    ).toBe(200);
  });

  // feature: EDIT-01
  it("keeps scroll when both ends were off-screen and the bar filled the chart", () => {
    const scrollX = 120;
    const span = visibleBarSpanInChart(0, 3000, scrollX, chartBefore)!;
    expect(
      scrollXToPreserveVisibleBarSpan(
        span.visLeft,
        span.visRight,
        scrollX,
        280,
        maxScrollX,
      ),
    ).toBe(scrollX);
  });

  // feature: EDIT-01
  it("does not scroll when the left end was off and the span does not fit the narrowed chart", () => {
    const scrollX = 80;
    const span = visibleBarSpanInChart(20, 420, scrollX, chartBefore)!;
    expect(span).toEqual({ visLeft: 80, visRight: 420 });
    expect(
      scrollXToPreserveVisibleBarSpan(
        span.visLeft,
        span.visRight,
        scrollX,
        300,
        maxScrollX,
      ),
    ).toBe(scrollX);
  });

  // feature: EDIT-01
  it("scrolls right when the left end was off and the span fits the narrowed chart", () => {
    const scrollX = 0;
    const span = visibleBarSpanInChart(10, 355, scrollX, chartBefore)!;
    expect(span).toEqual({ visLeft: 10, visRight: 355 });
    expect(
      scrollXToPreserveVisibleBarSpan(
        span.visLeft,
        span.visRight,
        scrollX,
        350,
        maxScrollX,
      ),
    ).toBe(5);
  });

  // feature: EDIT-01
  it("does not scroll when the right end was off and the span does not fit the narrowed chart", () => {
    const scrollX = 0;
    const span = visibleBarSpanInChart(50, 900, scrollX, chartBefore)!;
    expect(span).toEqual({ visLeft: 50, visRight: 480 });
    expect(
      scrollXToPreserveVisibleBarSpan(
        span.visLeft,
        span.visRight,
        scrollX,
        350,
        maxScrollX,
      ),
    ).toBe(0);
  });

  // feature: EDIT-01
  it("scrolls minimally when the right end was off and the span fits the narrowed chart", () => {
    const scrollX = 0;
    const span = visibleBarSpanInChart(50, 900, scrollX, chartBefore)!;
    expect(
      scrollXToPreserveVisibleBarSpan(
        span.visLeft,
        span.visRight,
        scrollX,
        450,
        maxScrollX,
      ),
    ).toBe(30);
  });

  // feature: EDIT-01
  it("does not scroll when the bar was fully visible but wider than the narrowed chart", () => {
    const scrollX = 0;
    const span = visibleBarSpanInChart(40, 500, scrollX, chartBefore)!;
    expect(span.visRight - span.visLeft).toBeGreaterThan(320);
    expect(
      scrollXToPreserveVisibleBarSpan(
        span.visLeft,
        span.visRight,
        scrollX,
        320,
        maxScrollX,
      ),
    ).toBe(0);
  });

  // feature: EDIT-01
  it("leaves scroll unchanged when the narrowed chart has no width", () => {
    expect(scrollXToPreserveVisibleBarSpan(10, 90, 140, 0, maxScrollX)).toBe(140);
  });

  // feature: EDIT-01
  it("keeps the left end one pixel inside when the span does not fit and would otherwise leave the chart", () => {
    expect(scrollXToPreserveVisibleBarSpan(400, 900, 0, 50, maxScrollX)).toBe(351);
  });
});

describe("scrollXToRevealTask", () => {
  const start = parseDate("2026-04-01");
  const pxPerDay = 22;
  const width = 200;
  const totalDays = 30;

  it("keeps scroll when the bar intersects the viewport", () => {
    const taskStart = parseDate("2026-04-05");
    const barWidth = 5 * pxPerDay;
    const scrollX = 2 * pxPerDay;
    expect(
      scrollXToRevealTask(
        taskStart,
        barWidth,
        scrollX,
        start,
        totalDays,
        pxPerDay,
        width,
      ),
    ).toBe(scrollX);
  });

  it("scrolls toward the start when the bar is off screen", () => {
    const taskStart = parseDate("2026-04-20");
    const barWidth = 3 * pxPerDay;
    const scrollX = 0;
    expect(
      scrollXToRevealTask(
        taskStart,
        barWidth,
        scrollX,
        start,
        totalDays,
        pxPerDay,
        width,
      ),
    ).toBe(19 * pxPerDay - 40);
  });
});
