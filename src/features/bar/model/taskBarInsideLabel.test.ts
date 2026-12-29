import { describe, expect, it } from "vitest";
import {
  type ChartTextWidthMeasure,
  ellipsizeChartText,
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
});