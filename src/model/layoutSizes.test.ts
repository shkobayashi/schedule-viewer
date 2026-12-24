import { describe, expect, it } from "vitest";
import { scaledChartHeaderHeight } from "../shared/chart-space/model/chartLayoutTokens";
import { LAYOUT_HEADER_HEIGHT, scaledLayoutSizes } from "./layoutSizes";

describe("layoutSizes", () => {
  it("uses 40 as the layout header height", () => {
    expect(LAYOUT_HEADER_HEIGHT).toBe(40);
  });

  it("scales the header height to 40 at uiScale 1", () => {
    expect(scaledLayoutSizes(1).headerHeight).toBe(40);
  });

  it("scales the header height to 80 at uiScale 2", () => {
    expect(scaledLayoutSizes(2).headerHeight).toBe(80);
  });

  it("matches chart-space rounded header height", () => {
    expect(scaledLayoutSizes(1.5).headerHeight).toBe(scaledChartHeaderHeight(1.5));
    expect(scaledLayoutSizes(1.5).headerHeight).toBe(60);
  });
});