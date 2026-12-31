import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { DAY_MS } from "../../../shared/date/utcDays";
import {
  coveredSpanWidthPx,
  layoutSummaryBar,
  summarizeSpans,
  summaryBarCapPx,
  summaryBarHeightPx,
  summaryBarWidthPx,
} from "./summary";

describe("summarizeSpans", () => {
  // feature: VIEW-03
  // spec: VIEW-03-EMPTY-SPANS-NULL
  it("returns null when there are no child spans", () => {
    expect(summarizeSpans([])).toBeNull();
  });

  // feature: VIEW-03
  // spec: VIEW-03-MERGE-NEXT-DAY
  it("merges spans that start the day after the previous end", () => {
    const result = summarizeSpans([
      { start: "2026-01-01", end: "2026-01-01" },
      { start: "2026-01-02", end: "2026-01-02" },
    ]);
    expect(result).toEqual({
      start: "2026-01-01",
      end: "2026-01-02",
      covered: [{ start: "2026-01-01", end: "2026-01-02" }],
    });
  });

  // feature: VIEW-03
  // spec: VIEW-03-SINGLE-DAY-SPAN
  it("keeps a single day as one span", () => {
    const result = summarizeSpans([
      { start: "2026-01-01", end: "2026-01-01" },
    ]);
    expect(result).toEqual({
      start: "2026-01-01",
      end: "2026-01-01",
      covered: [{ start: "2026-01-01", end: "2026-01-01" }],
    });
  });

  // feature: VIEW-03
  // spec: VIEW-03-MERGE-OVERLAP
  it("merges overlapping spans", () => {
    const result = summarizeSpans([
      { start: "2026-01-01", end: "2026-01-05" },
      { start: "2026-01-03", end: "2026-01-04" },
    ]);
    expect(result?.covered).toEqual([
      { start: "2026-01-01", end: "2026-01-05" },
    ]);
  });

  // feature: VIEW-03
  // spec: VIEW-03-ONE-DAY-GAP
  it("leaves a one-day gap between spans", () => {
    const result = summarizeSpans([
      { start: "2026-01-01", end: "2026-01-01" },
      { start: "2026-01-03", end: "2026-01-03" },
    ]);
    expect(result?.covered).toEqual([
      { start: "2026-01-01", end: "2026-01-01" },
      { start: "2026-01-03", end: "2026-01-03" },
    ]);
  });

  // feature: VIEW-03
  // spec: VIEW-03-SINGLE-DAY-WIDTH
  it("draws a single-day summary through the exclusive end", () => {
    const origin = parseDate("2026-01-01").getTime();
    const dateToX = (date: Date) => ((date.getTime() - origin) / DAY_MS) * 10;
    expect(summaryBarWidthPx("2026-01-01", "2026-01-01", dateToX, 6)).toEqual({
      x: 0,
      width: 10,
    });
  });
});

describe("coveredSpanWidthPx", () => {
  const origin = parseDate("2026-01-01").getTime();
  const dateToX = (date: Date) => ((date.getTime() - origin) / DAY_MS) * 10;

  // feature: VIEW-03
  // spec: VIEW-03-COVERED-WIDTH
  it("returns 10 for a single covered day", () => {
    expect(coveredSpanWidthPx("2026-01-01", "2026-01-01", dateToX, 2)).toBe(10);
  });

  // feature: VIEW-03
  // spec: VIEW-03-COVERED-WIDTH
  it("returns 20 for two covered days", () => {
    expect(coveredSpanWidthPx("2026-01-03", "2026-01-04", dateToX, 2)).toBe(20);
  });
});

describe("summaryBarLayout", () => {
  // feature: VIEW-03
  // spec: VIEW-03-HEIGHT-AND-CAP
  it("keeps a minimum height and scales with bar height", () => {
    expect(summaryBarHeightPx(16)).toBe(6);
    expect(summaryBarHeightPx(4)).toBe(3);
    expect(summaryBarCapPx(summaryBarHeightPx(16))).toBe(5);
  });

  // feature: VIEW-03
  // spec: VIEW-03-SPLIT-LAYOUT
  it("places covered rects and one gap for a split summary span", () => {
    const origin = parseDate("2026-01-01").getTime();
    const dateToX = (date: Date) => ((date.getTime() - origin) / DAY_MS) * 10;
    const layout = layoutSummaryBar({
      summary: {
        start: "2026-01-01",
        end: "2026-01-04",
        covered: [
          { start: "2026-01-01", end: "2026-01-01" },
          { start: "2026-01-03", end: "2026-01-04" },
        ],
      },
      y: 10,
      rowHeight: 32,
      barHeight: 16,
      dateToX,
    });
    expect(layout.x).toBe(0);
    expect(layout.width).toBe(40);
    expect(layout.height).toBe(6);
    expect(layout.barY).toBe(23);
    expect(layout.cap).toBe(5);
    expect(layout.covered).toEqual([
      { start: "2026-01-01", end: "2026-01-01", x: 0, width: 10 },
      { start: "2026-01-03", end: "2026-01-04", x: 20, width: 20 },
    ]);
    expect(layout.gaps).toEqual([{ x: 0, width: 20 }]);
  });

  // feature: VIEW-03
  // spec: VIEW-03-CONTINUOUS-LAYOUT
  it("leaves no gap when covered spans are continuous", () => {
    const origin = parseDate("2026-01-01").getTime();
    const dateToX = (date: Date) => ((date.getTime() - origin) / DAY_MS) * 10;
    const layout = layoutSummaryBar({
      summary: {
        start: "2026-01-01",
        end: "2026-01-02",
        covered: [{ start: "2026-01-01", end: "2026-01-02" }],
      },
      y: 10,
      rowHeight: 32,
      barHeight: 16,
      dateToX,
    });
    expect(layout.x).toBe(0);
    expect(layout.width).toBe(20);
    expect(layout.height).toBe(6);
    expect(layout.barY).toBe(23);
    expect(layout.cap).toBe(5);
    expect(layout.covered).toEqual([
      { start: "2026-01-01", end: "2026-01-02", x: 0, width: 20 },
    ]);
    expect(layout.gaps).toEqual([]);
  });
});
