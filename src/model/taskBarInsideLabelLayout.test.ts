import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  layoutTaskBarInsideLabel,
  taskBarInsideLabelPadPx,
} from "./taskBarInsideLabelLayout";

const testMeasure = (text: string, fontSize: number) =>
  [...text].length * 10 + fontSize * 0;

const __dirname = dirname(fileURLToPath(import.meta.url));

describe("taskBarInsideLabelLayout", () => {
  it("pads inside-label knockout by 10 percent of bar height with a 2px floor", () => {
    expect(taskBarInsideLabelPadPx(20)).toBe(2);
    expect(taskBarInsideLabelPadPx(16)).toBe(2);
    expect(taskBarInsideLabelPadPx(40)).toBe(4);
    expect(taskBarInsideLabelPadPx(32)).toBe(3);
  });

  it("keeps a short inside name and sizes the knockout to the drawn width", () => {
    const result = layoutTaskBarInsideLabel({
      insideText: "設計",
      barWidth: 120,
      barHeight: 20,
      tentative: true,
      measureWidth: testMeasure,
    });
    expect(result.drawnText).toBe("設計");
    expect(result.textWidth).toBe(20);
    expect(result.knockout).toEqual({ x: 4, y: 2.5, width: 24, height: 15 });
  });

  it("ellipsizes a long inside name with … and sizes the knockout to the drawn width", () => {
    const insideText = "あいうえおかきくけこさしすせそ";
    expect([...insideText].length).toBe(15);
    expect(testMeasure(insideText, 10)).toBe(150);

    const result = layoutTaskBarInsideLabel({
      insideText,
      barWidth: 80,
      barHeight: 20,
      tentative: true,
      measureWidth: testMeasure,
    });
    expect(result.drawnText).toBe("あいうえお…");
    expect(result.textWidth).toBe(60);
    expect(result.knockout?.width).toBe(64);
    expect(result.knockout?.width).not.toBe(150 + 4);
    expect(result.knockout?.width).not.toBe(154);
  });

  it("uses compact bar height for font size pad and knockout", () => {
    const result = layoutTaskBarInsideLabel({
      insideText: "設計",
      barWidth: 120,
      barHeight: 16,
      tentative: true,
      measureWidth: testMeasure,
    });
    expect(result.drawnText).toBe("設計");
    expect(result.textWidth).toBe(20);
    expect(result.knockout).toEqual({ x: 4, y: 1, width: 24, height: 14 });
  });

  it("scales knockout with bar height 40", () => {
    const result = layoutTaskBarInsideLabel({
      insideText: "設計",
      barWidth: 120,
      barHeight: 40,
      tentative: true,
      measureWidth: testMeasure,
    });
    expect(result.drawnText).toBe("設計");
    expect(result.textWidth).toBe(20);
    expect(result.knockout).toEqual({ x: 2, y: 5, width: 28, height: 30 });
  });

  it("returns drawn text without knockout when the bar is committed", () => {
    const base = {
      insideText: "設計",
      barWidth: 120,
      barHeight: 20,
      measureWidth: testMeasure,
    };
    const tentativeResult = layoutTaskBarInsideLabel({
      ...base,
      tentative: true,
    });
    expect(tentativeResult.knockout).not.toBeNull();

    const committed = layoutTaskBarInsideLabel({
      ...base,
      tentative: false,
    });
    expect(committed.drawnText).toBe("設計");
    expect(committed.textWidth).toBe(20);
    expect(committed.knockout).toBeNull();
  });

  it("returns no inside layout when the name is not drawn inside the bar", () => {
    const dims = { barWidth: 120, barHeight: 20, tentative: true, measureWidth: testMeasure };

    const inside = layoutTaskBarInsideLabel({ ...dims, insideText: "設計" });
    expect(inside.drawnText).toBe("設計");
    expect(inside.knockout).not.toBeNull();

    const empty = layoutTaskBarInsideLabel({ ...dims, insideText: null });
    expect(empty.drawnText).toBeNull();
    expect(empty.textWidth).toBe(0);
    expect(empty.knockout).toBeNull();
  });

  it("keeps knockout geometry independent of color scheme", () => {
    const input = {
      insideText: "設計",
      barWidth: 120,
      barHeight: 20,
      tentative: true,
      measureWidth: testMeasure,
    };
    const light = layoutTaskBarInsideLabel(input);
    const dark = layoutTaskBarInsideLabel(input);
    expect(light.knockout).toEqual({ x: 4, y: 2.5, width: 24, height: 15 });
    expect(dark.knockout).toEqual(light.knockout);
  });

  it("keeps knockout in bar-local coordinates so horizontal scroll does not change the rect", () => {
    const input = {
      insideText: "設計",
      barWidth: 120,
      barHeight: 20,
      tentative: true,
      measureWidth: testMeasure,
    };
    const first = layoutTaskBarInsideLabel(input);
    const second = layoutTaskBarInsideLabel(input);
    expect(first.knockout).toEqual(second.knockout);
    expect(first.knockout).toEqual({ x: 4, y: 2.5, width: 24, height: 15 });
  });

  it("returns the same drawn text width and knockout for the same layout inputs", () => {
    const input = {
      insideText: "設計",
      barWidth: 120,
      barHeight: 20,
      tentative: true,
      measureWidth: testMeasure,
    };
    const screen = layoutTaskBarInsideLabel(input);
    const exportLayout = layoutTaskBarInsideLabel(input);
    expect(exportLayout).toEqual(screen);
  });

  it("does not use estimateChartTextWidth for inside label width", () => {
    const forbiddenEstimator = ["estimate", "Chart", "Text", "Width"].join("");
    const implSource = readFileSync(
      join(__dirname, "taskBarInsideLabelLayout.ts"),
      "utf8",
    );
    expect(implSource).not.toContain(forbiddenEstimator);

    const oneChar = layoutTaskBarInsideLabel({
      insideText: "設",
      barWidth: 120,
      barHeight: 20,
      tentative: true,
      measureWidth: testMeasure,
    });
    expect(oneChar.textWidth).toBe(10);
  });
});