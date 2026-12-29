import { describe, expect, it } from "vitest";
import {
  type ChartTextWidthMeasure,
  ellipsizeChartText,
  taskBarLabelKnockoutRect,
} from "./taskBarInsideLabel";

function mockChartTextWidthMeasure(
  text: string,
  fontSize: number,
): number {
  if (fontSize <= 0) {
    return 0;
  }
  let width = 0;
  for (const ch of text) {
    if (ch === "…") {
      width += 12;
    } else if (ch === " ") {
      width += 5;
    } else if (ch.charCodeAt(0) > 0xff) {
      width += 14;
    } else {
      width += 8;
    }
  }
  return width;
}

const measure: ChartTextWidthMeasure = mockChartTextWidthMeasure;

describe("taskBarInsideLabel", () => {
  // feature: VIEW-12
  it("keeps a short inside label when it fits the slot", () => {
    const result = ellipsizeChartText("調査", 125, 10, measure);
    expect(result.text).toBe("調査");
    expect(result.width).toBe(28);
  });

  // feature: VIEW-12
  it("ellipsizes an inside label to the measured glyph width", () => {
    const full = "設計レビュー会";
    const result = ellipsizeChartText(full, 84, 10, measure);
    expect(result.text).toBe("設計レビュ…");
    expect(result.width).toBe(82);
    expect(result.text).not.toBe(full);
  });

  // feature: VIEW-12
  it("draws an ellipsis when the ellipsis alone is wider than the slot", () => {
    const result = ellipsizeChartText("設計", 8, 13, measure);
    expect(result.text).toBe("…");
    expect(result.width).toBe(12);
  });

  // feature: VIEW-12
  it("pads a short tentative label by 2px inside a 16px bar", () => {
    const labelWidth = ellipsizeChartText("調査", 125, 10, measure).width;
    expect(labelWidth).toBe(28);
    const knockout = taskBarLabelKnockoutRect({
      barWidth: 96,
      barHeight: 16,
      fontSize: 10,
      labelWidth,
      tentative: true,
      labelInside: true,
    });
    expect(knockout).toEqual({ x: 4, y: 1, width: 32, height: 14 });
  });

  // feature: VIEW-12
  it("pads a truncated tentative label to the drawn width", () => {
    const { width: labelWidth } = ellipsizeChartText(
      "設計レビュー会",
      84,
      10,
      measure,
    );
    expect(labelWidth).toBe(82);
    const knockout = taskBarLabelKnockoutRect({
      barWidth: 96,
      barHeight: 16,
      fontSize: 10,
      labelWidth,
      tentative: true,
      labelInside: true,
    });
    expect(knockout).toEqual({ x: 4, y: 1, width: 86, height: 14 });
  });

  // feature: VIEW-12
  it("pads a 25px bar by 3px", () => {
    const barHeight = 25;
    const fontSize = 14;
    expect(barHeight / 2 - fontSize / 2).toBe(5.5);
    const labelWidth = ellipsizeChartText("調査", 125, fontSize, measure).width;
    const knockout = taskBarLabelKnockoutRect({
      barWidth: 96,
      barHeight,
      fontSize,
      labelWidth,
      tentative: true,
      labelInside: true,
    });
    expect(knockout).toEqual({ x: 3, y: 2.5, width: 34, height: 20 });
  });

  // feature: VIEW-12
  it("clamps a 10px bar so the knockout stays inside", () => {
    const knockout = taskBarLabelKnockoutRect({
      barWidth: 96,
      barHeight: 10,
      fontSize: 10,
      labelWidth: 40,
      tentative: true,
      labelInside: true,
    });
    expect(knockout).toEqual({ x: 4, y: 0, width: 44, height: 10 });
  });

  // feature: VIEW-12
  it("returns no knockout for a committed bar", () => {
    const labelWidth = ellipsizeChartText("設計レビュー会", 84, 10, measure)
      .width;
    const knockout = taskBarLabelKnockoutRect({
      barWidth: 96,
      barHeight: 16,
      fontSize: 10,
      labelWidth,
      tentative: false,
      labelInside: true,
    });
    expect(knockout).toBeNull();
  });

  // feature: VIEW-12
  it("returns no knockout when the label is outside the bar", () => {
    const dayView = taskBarLabelKnockoutRect({
      barWidth: 30,
      barHeight: 16,
      fontSize: 10,
      labelWidth: 28,
      tentative: true,
      labelInside: false,
    });
    expect(dayView).toBeNull();

    const monthViewNoInsideLabel = taskBarLabelKnockoutRect({
      barWidth: 96,
      barHeight: 16,
      fontSize: 10,
      labelWidth: 0,
      tentative: true,
      labelInside: false,
    });
    expect(monthViewNoInsideLabel).toBeNull();
  });

  // feature: VIEW-12
  it("returns no knockout when the measured label width is 0", () => {
    const knockout = taskBarLabelKnockoutRect({
      barWidth: 96,
      barHeight: 16,
      fontSize: 10,
      labelWidth: 0,
      tentative: true,
      labelInside: true,
    });
    expect(knockout).toBeNull();
  });
});