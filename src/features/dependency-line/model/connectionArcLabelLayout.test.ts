import { describe, expect, it } from "vitest";
import type { TextObstacleRect } from "../../../model/chartTextMetrics";
import {
  connectionArcLabelFontSize,
  layoutConnectionArcLabel,
  layoutConnectionArcLabelsInOrder,
} from "./connectionArcLabelLayout";

describe("connectionArcLabelFontSize", () => {
  // feature: VIEW-04
  it("scales with bar height and keeps a readable minimum", () => {
    expect(connectionArcLabelFontSize(20)).toBe(11);
    expect(connectionArcLabelFontSize(8)).toBe(10);
  });
});

describe("layoutConnectionArcLabel", () => {
  const fontSize = 11;

  // feature: VIEW-15
  it("keeps default position when nothing overlaps", () => {
    const layout = layoutConnectionArcLabel(100, 80, "離れた関係", fontSize, [], 0);
    expect(layout).toEqual({ x: 100, y: 80, offsetX: layout.offsetX });
    expect(layout.offsetX).toBeGreaterThan(0);
  });

  // feature: VIEW-15
  it("shifts up when default overlaps", () => {
    const defaultBlock: TextObstacleRect = {
      left: 60,
      top: 102,
      right: 140,
      bottom: 114,
    };
    const layout = layoutConnectionArcLabel(
      100,
      100,
      "重なり",
      fontSize,
      [defaultBlock],
      0,
    );
    expect(layout.y).toBe(100 - fontSize);
    expect(layout.x).toBe(100);
  });

  // feature: VIEW-15
  it("shifts left when default and up overlap", () => {
    const obstacles: TextObstacleRect[] = [
      { left: 108, top: 96, right: 150, bottom: 108 },
      { left: 85, top: 78, right: 115, bottom: 90 },
    ];
    const layout = layoutConnectionArcLabel(100, 100, "重なり", fontSize, obstacles, 0);
    expect(layout.x).toBe(100 - fontSize * 2);
    expect(layout.y).toBe(100);
  });

  // feature: VIEW-15
  it("shifts right when other candidates overlap", () => {
    const obstacles: TextObstacleRect[] = [
      { left: 88, top: 96, right: 102, bottom: 108 },
      { left: 85, top: 78, right: 115, bottom: 90 },
      { left: 52, top: 96, right: 70, bottom: 108 },
    ];
    const layout = layoutConnectionArcLabel(100, 100, "重なり", fontSize, obstacles, 0);
    expect(layout.x).toBe(100 + fontSize * 2);
  });

  // feature: VIEW-15
  it("keeps default when all four candidates overlap", () => {
    const wide: TextObstacleRect = { left: 0, top: 0, right: 200, bottom: 200 };
    const layout = layoutConnectionArcLabel(100, 100, "塞がる", fontSize, [wide], 0);
    expect(layout).toEqual({
      x: 100,
      y: 100,
      offsetX: layout.offsetX,
    });
  });

  // feature: VIEW-15
  it("skips up candidate above chart body top", () => {
    const block: TextObstacleRect = {
      left: 60,
      top: 4,
      right: 140,
      bottom: 16,
    };
    const layout = layoutConnectionArcLabel(100, 8, "上端", fontSize, [block], 0);
    expect(layout.y).not.toBe(8 - fontSize);
    expect(layout.y).toBeGreaterThanOrEqual(0);
  });

  // feature: VIEW-15
  it("later labels avoid earlier connection labels", () => {
    const block: TextObstacleRect = {
      left: 108,
      top: 96,
      right: 150,
      bottom: 108,
    };
    const both = layoutConnectionArcLabelsInOrder(
      [
        { labelX: 100, labelY: 100, label: "先" },
        { labelX: 100, labelY: 100, label: "後" },
      ],
      [block],
      fontSize,
      0,
    );
    expect(both[0]!.x).toBe(100 - fontSize * 2);
    expect(both[1]!.x).toBe(100);
  });
});