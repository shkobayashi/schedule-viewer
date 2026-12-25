// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  layoutTaskBarInsideLabel,
  measureChartLabelWidth,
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

  it("lists knockout literals for density, scale, scheme, ellipsis, scroll, and screen versus export", () => {
    type Knockout = { x: number; y: number; width: number; height: number };
    type CaseRow = {
      insideText: string;
      barWidth: number;
      barHeight: number;
      tentative: boolean;
      drawnText: string;
      textWidth: number;
      knockout: Knockout;
      colorScheme?: "light" | "dark";
      scrollX?: number;
      barLeft?: number;
      barTop?: number;
    };

    const standardKnockout: Knockout = { x: 4, y: 2.5, width: 24, height: 15 };
    const cases: CaseRow[] = [
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 20,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: standardKnockout,
      },
      {
        insideText: "あいうえおかきくけこさしすせそ",
        barWidth: 80,
        barHeight: 20,
        tentative: true,
        drawnText: "あいうえお…",
        textWidth: 60,
        knockout: { x: 4, y: 2.5, width: 64, height: 15 },
      },
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 16,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: { x: 4, y: 1, width: 24, height: 14 },
      },
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 40,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: { x: 2, y: 5, width: 28, height: 30 },
      },
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 20,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: standardKnockout,
        colorScheme: "light",
      },
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 20,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: standardKnockout,
        colorScheme: "dark",
      },
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 20,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: standardKnockout,
        scrollX: 240,
      },
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 20,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: standardKnockout,
      },
      {
        insideText: "設計",
        barWidth: 120,
        barHeight: 20,
        tentative: true,
        drawnText: "設計",
        textWidth: 20,
        knockout: { x: 136, y: 48.5, width: 24, height: 15 },
        barLeft: 132,
        barTop: 46,
      },
    ];

    const rowNotes = [
      "標準・短い名前",
      "省略",
      "密度コンパクト",
      "倍率で高さ 40",
      "ライト（幾何はスキーム非依存）",
      "ダーク（幾何はスキーム非依存）",
      "横スクロールしてもバー内座標は同じ",
      "画面のバー内座標",
      "書き出しの絶対座標（バー左 132、バー上 46 を足す）",
    ];

    cases.forEach((row, index) => {
      void row.colorScheme;
      void row.scrollX;
      const result = layoutTaskBarInsideLabel({
        insideText: row.insideText,
        barWidth: row.barWidth,
        barHeight: row.barHeight,
        tentative: row.tentative,
        measureWidth: testMeasure,
      });
      expect(result.drawnText, rowNotes[index]).toBe(row.drawnText);
      expect(result.textWidth, rowNotes[index]).toBe(row.textWidth);
      if (row.barLeft != null && row.barTop != null) {
        expect(result.knockout, rowNotes[index]).not.toBeNull();
        expect(
          {
            x: result.knockout!.x + row.barLeft,
            y: result.knockout!.y + row.barTop,
            width: result.knockout!.width,
            height: result.knockout!.height,
          },
          rowNotes[index],
        ).toEqual(row.knockout);
      } else {
        expect(result.knockout, rowNotes[index]).toEqual(row.knockout);
      }
    });
  });

  it("uses canvas measureText for chart label width", () => {
    const canvasWidth = 17.3;
    const measureText = vi.fn(() => ({ width: canvasWidth }));
    const ctx = {
      font: "",
      measureText,
    };
    const createElement = document.createElement.bind(document);
    const createElementSpy = vi
      .spyOn(document, "createElement")
      .mockImplementation((tagName, options) => {
        if (tagName === "canvas") {
          return {
            getContext: () => ctx,
          } as unknown as HTMLCanvasElement;
        }
        return createElement(tagName, options);
      });

    try {
      const text = "設計";
      const fontSize = 10;
      const width = measureChartLabelWidth(text, fontSize);

      expect(measureText).toHaveBeenCalledWith(text);
      expect(width).toBe(Math.ceil(canvasWidth));
      expect(width).not.toBe([...text].length * fontSize);
    } finally {
      createElementSpy.mockRestore();
    }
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