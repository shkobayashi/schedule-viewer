import { describe, expect, it } from "vitest";
import type { TextObstacleRect } from "../../../model/chartTextMetrics";
import {
  connectionArcLabelFontSize,
  layoutConnectionArcLabel,
  layoutConnectionArcLabelsInOrder,
} from "./connectionArcLabelLayout";

describe("connectionArcLabelFontSize", () => {
  // feature: VIEW-04
  // spec: VIEW-04-LABEL-FONT-MIN
  it("scales with bar height and keeps a readable minimum", () => {
    expect(connectionArcLabelFontSize(20)).toBe(11);
    expect(connectionArcLabelFontSize(8)).toBe(10);
  });

  // feature: VIEW-04
  // spec: VIEW-04-LABEL-FONT-24-16
  it("uses font size 13 at bar height 24 and 10 at bar height 16", () => {
    expect(connectionArcLabelFontSize(24)).toBe(13);
    expect(connectionArcLabelFontSize(16)).toBe(10);
  });
});

describe("layoutConnectionArcLabel", () => {
  const fontSize = 11;

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-DEFAULT
  it("keeps default position when nothing overlaps", () => {
    const layout = layoutConnectionArcLabel(100, 80, "離れた関係", fontSize, [], 0);
    expect(layout).toEqual({ x: 100, y: 80, offsetX: layout.offsetX });
    expect(layout.offsetX).toBeGreaterThan(0);
  });

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-SHIFT-UP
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
  // spec: VIEW-15-LABEL-SHIFT-LEFT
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
  // spec: VIEW-15-LABEL-SHIFT-RIGHT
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
  // spec: VIEW-15-LABEL-KEEP-ALL-OVERLAP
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
  // spec: VIEW-15-LABEL-SKIP-UP-BODY-TOP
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
  // spec: VIEW-15-LABEL-AVOID-EARLIER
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

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-DEFAULT-OFFSET
  it("keeps default label position and offset 13.5 when nothing overlaps", () => {
    const layout = layoutConnectionArcLabel(140, 88, "関係", 12, [], 16);
    expect(layout).toEqual({ x: 140, y: 88, offsetX: 13.5 });
  });

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-UP-Y-76
  it("shifts label up to y 76 when only the default overlaps", () => {
    const defaultBlock: TextObstacleRect = {
      left: 132,
      top: 90,
      right: 148,
      bottom: 104,
    };
    const layout = layoutConnectionArcLabel(
      140,
      88,
      "関係",
      12,
      [defaultBlock],
      16,
    );
    expect(layout).toEqual({ x: 140, y: 76, offsetX: 13.5 });
  });

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-LEFT-X-116
  it("shifts label left to x 116 when default and up overlap", () => {
    const defaultBlock: TextObstacleRect = {
      left: 132,
      top: 90,
      right: 148,
      bottom: 104,
    };
    const upBlock: TextObstacleRect = {
      left: 126,
      top: 74,
      right: 154,
      bottom: 86,
    };
    const layout = layoutConnectionArcLabel(
      140,
      88,
      "関係",
      12,
      [defaultBlock, upBlock],
      16,
    );
    expect(layout).toEqual({ x: 116, y: 88, offsetX: 13.5 });
  });

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-RIGHT-X-164
  it("shifts label right to x 164 when default up and left overlap", () => {
    const defaultBlock: TextObstacleRect = {
      left: 132,
      top: 90,
      right: 148,
      bottom: 104,
    };
    const upBlock: TextObstacleRect = {
      left: 126,
      top: 74,
      right: 154,
      bottom: 86,
    };
    const leftBlock: TextObstacleRect = {
      left: 100,
      top: 90,
      right: 124,
      bottom: 104,
    };
    const layout = layoutConnectionArcLabel(
      140,
      88,
      "関係",
      12,
      [defaultBlock, upBlock, leftBlock],
      16,
    );
    expect(layout).toEqual({ x: 164, y: 88, offsetX: 13.5 });
  });

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-KEEP-WIDE-RECT
  it("keeps default label position when all four candidates overlap a wide rect", () => {
    const defaultBlock: TextObstacleRect = {
      left: 132,
      top: 90,
      right: 148,
      bottom: 104,
    };
    const upBlock: TextObstacleRect = {
      left: 126,
      top: 74,
      right: 154,
      bottom: 86,
    };
    const leftBlock: TextObstacleRect = {
      left: 100,
      top: 90,
      right: 124,
      bottom: 104,
    };
    const rightBlock: TextObstacleRect = {
      left: 156,
      top: 90,
      right: 180,
      bottom: 104,
    };
    const empty = layoutConnectionArcLabel(140, 88, "関係", 12, [], 16);
    expect(empty).toEqual({ x: 140, y: 88, offsetX: 13.5 });
    const layout = layoutConnectionArcLabel(
      140,
      88,
      "関係",
      12,
      [defaultBlock, upBlock, leftBlock, rightBlock],
      16,
    );
    expect(layout).toEqual({ x: 140, y: 88, offsetX: 13.5 });
  });

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-SKIP-UP-TOP-40
  it("skips the up candidate above body top 40 and shifts left to x 116", () => {
    const empty = layoutConnectionArcLabel(140, 48, "関係", 12, [], 40);
    expect(empty).toEqual({ x: 140, y: 48, offsetX: 13.5 });
    const block: TextObstacleRect = {
      left: 132,
      top: 50,
      right: 148,
      bottom: 64,
    };
    const layout = layoutConnectionArcLabel(140, 48, "関係", 12, [block], 40);
    expect(layout).toEqual({ x: 116, y: 48, offsetX: 13.5 });
  });

  // feature: VIEW-15
  // spec: VIEW-15-LABEL-LATER-X-116
  it("places the later short label at x 116 after the earlier label stays at 140", () => {
    const one = layoutConnectionArcLabelsInOrder(
      [{ labelX: 140, labelY: 88, label: "先" }],
      [],
      12,
      16,
    );
    expect(one).toEqual([{ x: 140, y: 88, offsetX: 7.5 }]);
    const both = layoutConnectionArcLabelsInOrder(
      [
        { labelX: 140, labelY: 88, label: "先" },
        { labelX: 140, labelY: 88, label: "後" },
      ],
      [],
      12,
      16,
    );
    expect(both[0]).toEqual({ x: 140, y: 88, offsetX: 7.5 });
    expect(both[1]).toEqual({ x: 116, y: 88, offsetX: 7.5 });
  });
});