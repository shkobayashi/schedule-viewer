import { describe, expect, it } from "vitest";
import { parseDate } from "./dates";
import {
  scrollXForToday,
  scrollXToFitTaskBarInViewport,
  scrollXToRevealTask,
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

describe("scrollXToFitTaskBarInViewport", () => {
  const start = parseDate("2026-04-01");
  const pxPerDay = 22;
  const totalDays = 30;

  it("keeps scroll when the whole bar fits inside the viewport with margin", () => {
    const scrollX = 100;
    const width = 300;
    const barWidth = 5 * pxPerDay;
    const taskStart = parseDate("2026-04-08");
    expect(
      scrollXToFitTaskBarInViewport(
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

  it("scrolls left when the bar extends past the right inner edge", () => {
    const viewportWidth = 354;
    const margin = 40;
    const scrollX = 200;
    const barWidth = 5 * pxPerDay;
    const taskStart = parseDate("2026-04-21");
    const barLeft = 20 * pxPerDay;
    const barRight = barLeft + barWidth;
    const innerRight = scrollX + viewportWidth - margin;
    expect(barRight).toBeGreaterThan(innerRight);
    const next = scrollXToFitTaskBarInViewport(
      taskStart,
      barWidth,
      scrollX,
      start,
      totalDays,
      pxPerDay,
      viewportWidth,
      margin,
    );
    const nextInnerRight = next + viewportWidth - margin;
    expect(barRight).toBeLessThanOrEqual(nextInnerRight + 0.5);
    expect(next).not.toBe(scrollX);
  });

  it("aligns the start when the bar is wider than the viewport", () => {
    const viewportWidth = 120;
    const barWidth = 20 * pxPerDay;
    const taskStart = parseDate("2026-04-05");
    const scrollX = 0;
    expect(
      scrollXToFitTaskBarInViewport(
        taskStart,
        barWidth,
        scrollX,
        start,
        totalDays,
        pxPerDay,
        viewportWidth,
      ),
    ).toBe(4 * pxPerDay - 40);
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
