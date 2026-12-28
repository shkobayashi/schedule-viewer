import { describe, expect, it } from "vitest";
import * as fixture from "../../../shared/chart-space/chartSpaceFixture";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import {
  chartBubbleSpanVisibleInViewport,
  chartBubbleViewportX,
} from "./chartBubbleViewport";

describe("chartBubbleViewport", () => {
  // feature: EDIT-24
  it("chartBubbleViewportX_viewportReturnsX", () => {
    expect(chartBubbleViewportX(120, 80, "viewport")).toBe(120);
  });

  // feature: EDIT-24
  it("chartBubbleViewportX_contentSubtractsScrollXOnce", () => {
    expect(chartBubbleViewportX(200, 80, "content")).toBe(120);
  });

  // feature: EDIT-24
  it("chartBubbleViewportX_distinguishesContentXFromViewportXAtConcreteScroll", () => {
    const { origin, date, pxPerDay, scrollX } = fixture;
    expect(pxPerDay).toBe(17);
    expect(scrollX).toBe(101);
    const space = createChartSpace({ origin, pxPerDay, scrollX });
    const contentX = space.dateToContentX(date);
    const viewportX = space.dateToViewportX(date);
    expect(contentX).toBe(119);
    expect(viewportX).toBe(18);
    expect(chartBubbleViewportX(contentX, scrollX, "content")).toBe(18);
    expect(chartBubbleViewportX(viewportX, scrollX, "viewport")).toBe(18);
    expect(chartBubbleViewportX(contentX, scrollX, "viewport")).toBe(119);
    expect(chartBubbleViewportX(contentX, scrollX, "viewport")).not.toBe(18);
  });

  // feature: EDIT-24
  it("chartBubbleSpanVisibleInViewport_trueWhenOverlapping", () => {
    expect(
      chartBubbleSpanVisibleInViewport(10, 50, 100, 0, "viewport"),
    ).toBe(true);
  });

  // feature: EDIT-24
  it("chartBubbleSpanVisibleInViewport_falseWhenFullyOutside", () => {
    expect(
      chartBubbleSpanVisibleInViewport(-100, -50, 100, 0, "viewport"),
    ).toBe(false);
    expect(
      chartBubbleSpanVisibleInViewport(150, 200, 100, 0, "viewport"),
    ).toBe(false);
  });
});