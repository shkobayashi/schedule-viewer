import { describe, expect, it } from "vitest";
import {
  type ChartTextMeasure,
  layoutTaskBarInsideLabel,
} from "./taskBarInsideLabelLayout";

function measureFromTable(
  fontSize: number,
  table: Record<string, number>,
): ChartTextMeasure {
  return (text: string, size: number) => {
    if (size !== fontSize) {
      throw new Error(`unexpected fontSize ${size}, expected ${fontSize}`);
    }
    if (!(text in table)) {
      throw new Error(`unexpected text: ${text}`);
    }
    return table[text]!;
  };
}

describe("layoutTaskBarInsideLabel", () => {
  // feature: VIEW-12
  it("lays out a tentative inside label knockout from the measured text width", () => {
    const measureText = measureFromTable(13, { "要件整理 35%": 51 });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 96,
      barHeight: 23,
      insideText: "要件整理 35%",
      measureText,
    });
    expect(result.fontSize).toBe(13);
    expect(result.drawnText).toBe("要件整理 35%");
    expect(result.textX).toBe(6);
    expect(result.textY).toBe(5);
    expect(result.textWidth).toBe(51);
    expect(result.maxTextWidth).toBe(84);
    expect(result.knockout).toEqual({ x: 4, y: 3, width: 55, height: 17 });

    const committed = layoutTaskBarInsideLabel({
      confidence: "committed",
      barWidthPx: 96,
      barHeight: 23,
      insideText: "要件整理 35%",
      measureText,
    });
    expect(committed.drawnText).toBe("要件整理 35%");
    expect(committed.textWidth).toBe(51);
    expect(committed.knockout).toBeNull();
  });

  // feature: VIEW-12
  it("omits the knockout on a committed bar and still returns the fitting text", () => {
    const measureText = measureFromTable(19, { "確定側の名前": 47 });
    const tentative = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 102,
      barHeight: 35,
      insideText: "確定側の名前",
      measureText,
    });
    expect(tentative.fontSize).toBe(19);
    expect(tentative.drawnText).toBe("確定側の名前");
    expect(tentative.textX).toBe(6);
    expect(tentative.textY).toBe(8);
    expect(tentative.textWidth).toBe(47);
    expect(tentative.maxTextWidth).toBe(90);
    expect(tentative.knockout).toEqual({ x: 2, y: 4, width: 55, height: 27 });

    const result = layoutTaskBarInsideLabel({
      confidence: "committed",
      barWidthPx: 102,
      barHeight: 35,
      insideText: "確定側の名前",
      measureText,
    });
    expect(result.fontSize).toBe(19);
    expect(result.drawnText).toBe("確定側の名前");
    expect(result.textX).toBe(6);
    expect(result.textY).toBe(8);
    expect(result.textWidth).toBe(47);
    expect(result.maxTextWidth).toBe(90);
    expect(result.knockout).toBeNull();
  });

  // feature: VIEW-12
  it("pads by ten percent of bar height rounded with a 2px floor", () => {
    const measureText = measureFromTable(10, { "短い名": 28 });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 88,
      barHeight: 14,
      insideText: "短い名",
      measureText,
    });
    expect(result.fontSize).toBe(10);
    expect(result.drawnText).toBe("短い名");
    expect(result.textY).toBe(2);
    expect(result.knockout).toEqual({ x: 4, y: 0, width: 32, height: 14 });
  });

  // feature: VIEW-12
  it("truncates the inside label with an ellipsis to the measured width", () => {
    const measureText = measureFromTable(11, {
      "日程調整の下書き 15%": 94,
      "日\u2026": 22,
      "日程\u2026": 33,
      "日程調\u2026": 40,
      "日程調整\u2026": 44,
      "日程調整の\u2026": 55,
      "日程調整の下\u2026": 68,
      "\u2026": 12,
    });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 79,
      barHeight: 20,
      insideText: "日程調整の下書き 15%",
      measureText,
    });
    expect(result.fontSize).toBe(11);
    expect(result.drawnText).toBe("日程調整の…");
    expect(result.textWidth).toBe(55);
    expect(result.textY).toBe(4.5);
    expect(result.maxTextWidth).toBe(67);
    expect(result.knockout).toEqual({ x: 4, y: 2.5, width: 59, height: 15 });
  });

  // feature: VIEW-12
  it("drops the drawn text and the knockout when the ellipsis does not fit", () => {
    const measureText = measureFromTable(12, {
      "幅が足りない": 40,
      "\u2026": 9,
    });
    const fitting = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 80,
      barHeight: 22,
      insideText: "幅が足りない",
      measureText,
    });
    expect(fitting.fontSize).toBe(12);
    expect(fitting.drawnText).toBe("幅が足りない");
    expect(fitting.textWidth).toBe(40);
    expect(fitting.maxTextWidth).toBe(68);
    expect(fitting.knockout).toEqual({ x: 4, y: 3, width: 44, height: 16 });

    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 19,
      barHeight: 22,
      insideText: "幅が足りない",
      measureText,
    });
    expect(result.fontSize).toBe(12);
    expect(result.drawnText).toBe("");
    expect(result.textWidth).toBe(0);
    expect(result.maxTextWidth).toBe(7);
    expect(result.knockout).toBeNull();
  });

  // feature: VIEW-12
  it("returns no knockout when the inside label is absent", () => {
    const presentMeasure = measureFromTable(16, { "内側の名": 36 });
    const present = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 111,
      barHeight: 29,
      insideText: "内側の名",
      measureText: presentMeasure,
    });
    expect(present.fontSize).toBe(16);
    expect(present.drawnText).toBe("内側の名");
    expect(present.textX).toBe(6);
    expect(present.textY).toBe(6.5);
    expect(present.textWidth).toBe(36);
    expect(present.maxTextWidth).toBe(99);
    expect(present.knockout).toEqual({ x: 3, y: 3.5, width: 42, height: 22 });

    const measureText: ChartTextMeasure = () => {
      throw new Error("measureText must not be called");
    };
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 111,
      barHeight: 29,
      insideText: null,
      measureText,
    });
    expect(result.fontSize).toBe(16);
    expect(result.textX).toBe(6);
    expect(result.textY).toBe(6.5);
    expect(result.maxTextWidth).toBe(99);
    expect(result.drawnText).toBeNull();
    expect(result.textWidth).toBe(0);
    expect(result.knockout).toBeNull();
  });

  // feature: VIEW-12
  it("clamps the knockout to the bar when the pad crosses the left edge", () => {
    const measureText = measureFromTable(44, { "左端": 20 });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 40,
      barHeight: 80,
      insideText: "左端",
      measureText,
    });
    expect(result.fontSize).toBe(44);
    expect(result.drawnText).toBe("左端");
    expect(result.textY).toBe(18);
    expect(result.textWidth).toBe(20);
    expect(result.maxTextWidth).toBe(28);
    expect(result.knockout).toEqual({ x: 0, y: 10, width: 34, height: 60 });
  });

  // feature: VIEW-12
  it("clamps the knockout to the bar when the pad crosses the top and bottom edges", () => {
    const measureText = measureFromTable(10, { "短い": 20 });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 96,
      barHeight: 12,
      insideText: "短い",
      measureText,
    });
    expect(result.fontSize).toBe(10);
    expect(result.drawnText).toBe("短い");
    expect(result.textY).toBe(1);
    expect(result.textWidth).toBe(20);
    expect(result.maxTextWidth).toBe(84);
    expect(result.knockout).toEqual({ x: 4, y: 0, width: 24, height: 12 });
  });

  // feature: VIEW-12
  it("clamps the knockout to the bar when the pad crosses the right edge", () => {
    const measureText = measureFromTable(44, { "満杯の名前です": 60 });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 72,
      barHeight: 80,
      insideText: "満杯の名前です",
      measureText,
    });
    expect(result.fontSize).toBe(44);
    expect(result.drawnText).toBe("満杯の名前です");
    expect(result.textY).toBe(18);
    expect(result.textWidth).toBe(60);
    expect(result.maxTextWidth).toBe(60);
    expect(result.knockout).toEqual({ x: 0, y: 10, width: 72, height: 60 });
  });

  // feature: VIEW-12
  it("keeps the full inside label when the measured width equals the limit", () => {
    const measureText = measureFromTable(12, {
      "同幅": 67,
      "同\u2026": 24,
      "\u2026": 12,
    });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 79,
      barHeight: 22,
      insideText: "同幅",
      measureText,
    });
    expect(result.fontSize).toBe(12);
    expect(result.drawnText).toBe("同幅");
    expect(result.textY).toBe(5);
    expect(result.textWidth).toBe(67);
    expect(result.maxTextWidth).toBe(67);
    expect(result.knockout).toEqual({ x: 4, y: 3, width: 71, height: 16 });
  });

  // feature: VIEW-12
  it("keeps a truncated candidate whose measured width equals the limit", () => {
    const measureText = measureFromTable(12, {
      "長すぎる名前": 80,
      "長\u2026": 24,
      "長す\u2026": 36,
      "長すぎ\u2026": 48,
      "長すぎる\u2026": 60,
      "長すぎる名\u2026": 67,
      "長すぎる名前\u2026": 80,
      "\u2026": 12,
    });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 79,
      barHeight: 22,
      insideText: "長すぎる名前",
      measureText,
    });
    expect(result.fontSize).toBe(12);
    expect(result.drawnText).toBe("長すぎる名…");
    expect(result.textY).toBe(5);
    expect(result.textWidth).toBe(67);
    expect(result.maxTextWidth).toBe(67);
    expect(result.knockout).toEqual({ x: 4, y: 3, width: 71, height: 16 });
  });

  // feature: VIEW-12
  it("keeps the ellipsis when its measured width equals the limit", () => {
    const measureText = measureFromTable(12, {
      "幅": 20,
      "幅\u2026": 28,
      "\u2026": 12,
    });
    const result = layoutTaskBarInsideLabel({
      confidence: "tentative",
      barWidthPx: 24,
      barHeight: 22,
      insideText: "幅",
      measureText,
    });
    expect(result.fontSize).toBe(12);
    expect(result.drawnText).toBe("…");
    expect(result.textY).toBe(5);
    expect(result.textWidth).toBe(12);
    expect(result.maxTextWidth).toBe(12);
    expect(result.knockout).toEqual({ x: 4, y: 3, width: 16, height: 16 });
  });
});
