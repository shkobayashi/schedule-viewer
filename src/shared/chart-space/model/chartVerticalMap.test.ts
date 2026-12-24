import { describe, expect, it } from "vitest";
import {
  contentYToViewportY,
  viewportYToContentY,
  stageYToTimelineY,
} from "./chartVerticalMap";
import { scaledChartHeaderHeight } from "./chartLayoutTokens";

describe("chartVerticalMap", () => {
  it("subtracts scrollY once for viewport y", () => {
    expect(contentYToViewportY(100, 32)).toBe(68);
    expect(contentYToViewportY(100, 32)).not.toBe(36);
  });

  it("round-trips content and viewport y through scrollY", () => {
    const scrollY = 48;
    const contentY = 200;
    const viewportY = contentYToViewportY(contentY, scrollY);
    expect(viewportY).toBe(152);
    expect(viewportYToContentY(viewportY, scrollY)).toBe(contentY);
  });

  it("places band stage y below the scaled header", () => {
    const headerHeight = scaledChartHeaderHeight(1);
    const stageY = 10;
    expect(stageYToTimelineY("band", stageY, headerHeight, 0)).toBe(50);
    expect(stageYToTimelineY("band", stageY, headerHeight, 0)).not.toBe(58);
  });

  it("places body stage y below header and band", () => {
    const headerHeight = scaledChartHeaderHeight(1);
    const milestoneBandHeight = 26;
    const stageY = 8;
    expect(
      stageYToTimelineY("body", stageY, headerHeight, milestoneBandHeight),
    ).toBe(40 + 26 + 8);
  });

  it("fails band timeline y when header height stays 48 at uiScale 1", () => {
    const wrongHeader = 48;
    const stageY = 10;
    expect(stageYToTimelineY("band", stageY, wrongHeader, 0)).toBe(58);
    const headerHeight = scaledChartHeaderHeight(1);
    expect(stageYToTimelineY("band", stageY, headerHeight, 0)).toBe(50);
    expect(stageYToTimelineY("band", stageY, wrongHeader, 0)).not.toBe(50);
  });
});