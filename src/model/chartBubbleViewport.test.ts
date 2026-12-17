import { describe, expect, it } from "vitest";
import { chartBubbleViewportX } from "./chartBubbleViewport";

describe("chartBubbleViewport", () => {
  it("chartBubbleViewportX_viewportReturnsX", () => {
    expect(chartBubbleViewportX(120, 80, "viewport")).toBe(120);
  });

  it("chartBubbleViewportX_contentSubtractsScrollXOnce", () => {
    expect(chartBubbleViewportX(200, 80, "content")).toBe(120);
  });
});