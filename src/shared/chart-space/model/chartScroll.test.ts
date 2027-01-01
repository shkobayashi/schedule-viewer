import { describe, expect, it } from "vitest";
import { parseDate } from "../../date/dates";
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

  it("returns max scroll when today is the first day after the range and the viewport is narrower than the header", () => {
    expect(scrollXForToday("2026-05-01", start, 30, pxPerDay, 20)).toBe(640);
  });

  it("returns max scroll when today is past the range and a narrow viewport would otherwise clamp short", () => {
    expect(scrollXForToday("2026-05-02", start, 30, 8, 20)).toBe(220);
  });

  it("returns zero when the viewport is wider than the timeline", () => {
    expect(scrollXForToday("2026-04-15", start, 5, pxPerDay, 500)).toBe(0);
  });

  it("returns zero when pxPerDay is negative", () => {
    expect(scrollXForToday("2026-04-10", start, 30, -3, width)).toBe(0);
  });

  it("returns zero when pxPerDay is zero", () => {
    expect(scrollXForToday("2026-04-10", start, 30, 0, width)).toBe(0);
  });

  it("returns zero when the timeline fits without scrolling even for a mid-range day", () => {
    expect(scrollXForToday("2026-04-08", start, 10, pxPerDay, 400)).toBe(0);
  });

  it("scrolls for an in-range day before the right clamp", () => {
    expect(scrollXForToday("2026-04-11", start, 30, pxPerDay, width)).toBe(
      10 * pxPerDay - 40,
    );
  });

  it("clamps today inside the left margin", () => {
    expect(scrollXForToday("2026-04-02", start, 30, pxPerDay, width)).toBe(0);
  });
});

describe("visibleBarSpanInChart", () => {
  // feature: EDIT-01
  it("returns null when the chart has no width", () => {
    expect(visibleBarSpanInChart(10, 200, 0, 0)).toBeNull();
  });

  it("returns null when the chart width is negative", () => {
    expect(visibleBarSpanInChart(10, 200, 0, -2)).toBeNull();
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

  it("returns null when overlap is thinner than one micro pixel", () => {
    expect(visibleBarSpanInChart(12, 12 + 1e-7, 0, 400)).toBeNull();
  });

  it("returns null when overlap equals one micro pixel", () => {
    expect(visibleBarSpanInChart(0, 1e-6, 0, 400)).toBeNull();
  });

  it("returns a span when overlap is barely wider than one micro pixel", () => {
    expect(visibleBarSpanInChart(12, 12 + 2e-6, 0, 400)).toEqual({
      visLeft: 12,
      visRight: 12 + 2e-6,
    });
  });

  it("returns a span when the chart is only one pixel wide", () => {
    expect(visibleBarSpanInChart(0, 100, 0, 1)).toEqual({
      visLeft: 0,
      visRight: 1,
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

  it("aligns the right edge when the span exactly matches the narrowed chart", () => {
    expect(scrollXToPreserveVisibleBarSpan(220, 275, 180, 55, maxScrollX)).toBe(220);
  });

  it("uses the fit-right branch when span width equals narrowed width plus one micro pixel", () => {
    expect(
      scrollXToPreserveVisibleBarSpan(130, 185.000001, 88, 55, maxScrollX),
    ).toBe(130);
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

  it("scrolls when the bar ends exactly at the viewport left edge", () => {
    const taskStart = parseDate("2026-04-05");
    const barWidth = 4 * pxPerDay;
    const barLeft = 4 * pxPerDay;
    const scrollX = barLeft + barWidth;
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
    ).toBe(barLeft - 40);
  });

  it("scrolls when the bar starts exactly at the viewport right edge", () => {
    const taskStart = parseDate("2026-04-12");
    const barWidth = 2 * pxPerDay;
    const barLeft = 11 * pxPerDay;
    const scrollX = barLeft - width;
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
    ).toBe(barLeft - 40);
  });

  it("returns zero when the viewport covers the whole timeline", () => {
    const taskStart = parseDate("2026-04-20");
    expect(
      scrollXToRevealTask(
        taskStart,
        3 * pxPerDay,
        50,
        start,
        8,
        pxPerDay,
        500,
      ),
    ).toBe(0);
  });

  it("returns zero when pxPerDay is negative", () => {
    expect(
      scrollXToRevealTask(
        parseDate("2026-04-10"),
        44,
        12,
        start,
        30,
        -5,
        width,
      ),
    ).toBe(0);
  });

  it("returns zero when pxPerDay is zero", () => {
    expect(
      scrollXToRevealTask(
        parseDate("2026-04-10"),
        44,
        12,
        start,
        30,
        0,
        width,
      ),
    ).toBe(0);
  });

  it("keeps scroll when the bar barely crosses the viewport interior", () => {
    const taskStart = parseDate("2026-04-06");
    const barWidth = 4 * pxPerDay;
    const barLeft = 5 * pxPerDay;
    const scrollX = barLeft + barWidth - 1;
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
});
