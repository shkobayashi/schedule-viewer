import { describe, expect, it } from "vitest";
import {
  chartBubbleSpanVisibleInViewport,
  chartBubbleViewportX,
} from "./chartBubbleViewport";

describe("chartBubbleViewport", () => {
  it("chartBubbleViewportX_viewportReturnsX", () => {
    expect(chartBubbleViewportX(120, 80, "viewport")).toBe(120);
  });

  it("chartBubbleViewportX_contentSubtractsScrollXOnce", () => {
    expect(chartBubbleViewportX(200, 80, "content")).toBe(120);
  });

  it("chartBubbleSpanVisibleInViewport_trueWhenOverlapping", () => {
    expect(
      chartBubbleSpanVisibleInViewport(10, 50, 100, 0, "viewport"),
    ).toBe(true);
  });

  it("chartBubbleSpanVisibleInViewport_falseWhenFullyOutside", () => {
    expect(
      chartBubbleSpanVisibleInViewport(-100, -50, 100, 0, "viewport"),
    ).toBe(false);
    expect(
      chartBubbleSpanVisibleInViewport(150, 200, 100, 0, "viewport"),
    ).toBe(false);
  });
});