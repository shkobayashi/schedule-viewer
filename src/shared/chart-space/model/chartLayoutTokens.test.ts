import { describe, expect, it } from "vitest";
import {
  CHART_HEADER_HEIGHT,
  CHART_HEADER_HEIGHT_CSS_VAR,
  scaledChartHeaderHeight,
} from "./chartLayoutTokens";

describe("chartLayoutTokens", () => {
  it("uses 40px as the unscaled chart header height", () => {
    expect(CHART_HEADER_HEIGHT).toBe(40);
    expect(CHART_HEADER_HEIGHT_CSS_VAR).toBe("--chart-header-height");
  });

  it("rounds the header height at 100 percent to 40", () => {
    expect(scaledChartHeaderHeight(1)).toBe(40);
  });

  it("rounds the header height at 200 percent to 80", () => {
    expect(scaledChartHeaderHeight(2)).toBe(80);
  });

  it("rounds the header height at 150 percent to 60", () => {
    expect(scaledChartHeaderHeight(1.5)).toBe(60);
  });

  it("rounds the header height at 125 percent to 50", () => {
    expect(scaledChartHeaderHeight(1.25)).toBe(50);
  });
});