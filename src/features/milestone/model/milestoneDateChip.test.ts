import { describe, expect, it } from "vitest";
import { dragDateChipSize } from "../../../model/dragDates";
import { monthHeaderLabelWidth } from "../../../model/monthHeader";
import {
  formatMilestoneDateChip,
  layoutMilestoneDragDateChip,
  layoutMilestoneHoverDateChip,
  milestoneDragChipShouldShow,
  milestoneDragPreviewIsoDate,
} from "./milestoneDateChip";

const CHIP = {
  fontSize: 11,
  padX: 4,
  padY: 2,
  gap: 4,
} as const;

function chipSize(dateText: string) {
  return dragDateChipSize(
    dateText,
    CHIP.fontSize,
    CHIP.padX,
    CHIP.padY,
  );
}

type AxisRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function rectsOverlap(a: AxisRect, b: AxisRect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

function chipRect(
  leftPx: number,
  topPx: number,
  widthPx: number,
  heightPx: number,
): AxisRect {
  return { x: leftPx, y: topPx, width: widthPx, height: heightPx };
}

describe("milestoneDateChip", () => {
  // spec: VIEW-04-BAND-HOVER-DATE
  it("formats the chip with unpadded M/D", () => {
    expect(formatMilestoneDateChip("2026-05-01")).toBe("5/1");
    expect(formatMilestoneDateChip("2026-04-03")).toBe("4/3");
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("places a short-name hover chip to the right of the name", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const displayName = "MS";
    const nameWidthPx = monthHeaderLabelWidth(displayName, CHIP.fontSize);
    const nameLeftPx = 73;
    const nameTopPx = 9;
    const nameHeightPx = 11;
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth: 400,
      truncated: false,
      diamondX: 60,
      diamondY: 16,
      diamondSize: 12,
      nameLeftPx,
      nameWidthPx,
      nameTopPx,
      nameHeightPx,
      fullNameBlock: null,
    });
    expect(layout.text).toBe(dateText);
    expect(layout.widthPx).toBe(widthPx);
    expect(layout.heightPx).toBe(heightPx);
    expect(layout.leftPx).toBe(nameLeftPx + nameWidthPx + CHIP.gap);
    expect(layout.topPx).toBe(nameTopPx + (nameHeightPx - heightPx) / 2);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("places an empty-name hover chip to the right of the diamond", () => {
    const dateText = "4/3";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const diamondX = 80;
    const diamondSize = 12;
    const diamondY = 20;
    const nameLeftPx = diamondX + diamondSize / 2 + CHIP.gap;
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth: 400,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx,
      nameWidthPx: 0,
      nameTopPx: 14,
      nameHeightPx: 11,
      fullNameBlock: null,
    });
    expect(layout.leftPx).toBe(diamondX + diamondSize / 2 + CHIP.gap);
    expect(layout.topPx).toBe(
      diamondY - diamondSize / 2 + (diamondSize - heightPx) / 2,
    );
    expect(layout.widthPx).toBe(widthPx);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("clamps a hover chip inside the chart at the right edge", () => {
    const dateText = "12/31";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const chartWidth = 120;
    const nameLeftPx = 70;
    const nameWidthPx = monthHeaderLabelWidth("長め", CHIP.fontSize);
    const nameTopPx = 9;
    const nameHeightPx = 11;
    const diamondX = 55;
    const diamondY = 16;
    const diamondSize = 12;
    const desiredLeft = nameLeftPx + nameWidthPx + CHIP.gap;
    expect(desiredLeft + widthPx).toBeGreaterThan(chartWidth);
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx,
      nameWidthPx,
      nameTopPx,
      nameHeightPx,
      fullNameBlock: null,
    });
    expect(layout.leftPx).toBeGreaterThanOrEqual(0);
    expect(layout.leftPx + layout.widthPx).toBeLessThanOrEqual(chartWidth);
    const chip = chipRect(layout.leftPx, layout.topPx, widthPx, heightPx);
    const nameRect = chipRect(nameLeftPx, nameTopPx, nameWidthPx, nameHeightPx);
    const diamondRect = chipRect(
      diamondX - diamondSize / 2,
      diamondY - diamondSize / 2,
      diamondSize,
      diamondSize,
    );
    expect(rectsOverlap(chip, nameRect)).toBe(false);
    expect(rectsOverlap(chip, diamondRect)).toBe(false);
    expect(layout.leftPx).not.toBe(chartWidth - widthPx);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("keeps an empty-name hover chip off the diamond at the right edge", () => {
    const dateText = "12/31";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const chartWidth = 100;
    const diamondX = 88;
    const diamondY = 16;
    const diamondSize = 12;
    const diamondRect = chipRect(
      diamondX - diamondSize / 2,
      diamondY - diamondSize / 2,
      diamondSize,
      diamondSize,
    );
    const desiredLeft = diamondX + diamondSize / 2 + CHIP.gap;
    expect(desiredLeft + widthPx).toBeGreaterThan(chartWidth);
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx: desiredLeft,
      nameWidthPx: 0,
      nameTopPx: 9,
      nameHeightPx: 11,
      fullNameBlock: null,
    });
    expect(layout.leftPx).toBeGreaterThanOrEqual(0);
    expect(layout.leftPx + widthPx).toBeLessThanOrEqual(chartWidth);
    const chip = chipRect(layout.leftPx, layout.topPx, widthPx, heightPx);
    expect(rectsOverlap(chip, diamondRect)).toBe(false);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("places a first-lane truncated-name hover chip below a full-width full-name block", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const chartWidth = 110;
    const fullNameBlock = {
      leftPx: 0,
      topPx: 7.5,
      widthPx: chartWidth,
      heightPx: 28,
    };
    const nameLeftPx = 41;
    const nameWidthPx = monthHeaderLabelWidth("あ…", CHIP.fontSize);
    const aboveTop = fullNameBlock.topPx - CHIP.gap - heightPx;
    expect(aboveTop).toBeLessThan(0);
    expect(
      fullNameBlock.leftPx + fullNameBlock.widthPx + CHIP.gap + widthPx,
    ).toBeGreaterThan(chartWidth);
    expect(fullNameBlock.leftPx - CHIP.gap - widthPx).toBeLessThan(0);
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth,
      truncated: true,
      diamondX: 30,
      diamondY: 16,
      diamondSize: 12,
      nameLeftPx,
      nameWidthPx,
      nameTopPx: 9,
      nameHeightPx: 11,
      fullNameBlock,
    });
    expect(layout.leftPx).toBeGreaterThanOrEqual(0);
    expect(layout.leftPx + widthPx).toBeLessThanOrEqual(chartWidth);
    const chip = chipRect(layout.leftPx, layout.topPx, widthPx, heightPx);
    const blockRect = chipRect(
      fullNameBlock.leftPx,
      fullNameBlock.topPx,
      fullNameBlock.widthPx,
      fullNameBlock.heightPx,
    );
    expect(rectsOverlap(chip, blockRect)).toBe(false);
    expect(layout.topPx).toBe(
      fullNameBlock.topPx + fullNameBlock.heightPx + CHIP.gap,
    );
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("keeps a truncated-name hover chip from overlapping the full-name block on the right", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const fullNameBlock = {
      leftPx: 80,
      topPx: 9,
      widthPx: 48,
      heightPx: 28,
    };
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth: 300,
      truncated: true,
      diamondX: 60,
      diamondY: 16,
      diamondSize: 12,
      nameLeftPx: 73,
      nameWidthPx: monthHeaderLabelWidth("あい…", CHIP.fontSize),
      nameTopPx: 9,
      nameHeightPx: 11,
      fullNameBlock,
    });
    const chipLeft = layout.leftPx;
    const chipRight = chipLeft + widthPx;
    expect(chipLeft).toBe(fullNameBlock.leftPx + fullNameBlock.widthPx + CHIP.gap);
    expect(chipLeft).toBeGreaterThan(fullNameBlock.leftPx + fullNameBlock.widthPx);
    expect(chipRight + CHIP.gap).toBeLessThanOrEqual(300);
    expect(layout.topPx).toBe(9 + (11 - heightPx) / 2);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("places a truncated-name hover chip above the full-name block when the right side does not fit", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const chartWidth = 140;
    const fullNameBlock = {
      leftPx: 55,
      topPx: 20,
      widthPx: 70,
      heightPx: 28,
    };
    const nameLeftPx = 61;
    const nameWidthPx = monthHeaderLabelWidth("長…", CHIP.fontSize);
    const baseLeft = nameLeftPx + nameWidthPx + CHIP.gap;
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth,
      truncated: true,
      diamondX: 48,
      diamondY: 16,
      diamondSize: 12,
      nameLeftPx,
      nameWidthPx,
      nameTopPx: 9,
      nameHeightPx: 11,
      fullNameBlock,
    });
    expect(layout.topPx).toBe(fullNameBlock.topPx - CHIP.gap - heightPx);
    expect(layout.leftPx).toBe(clampRight(baseLeft, widthPx, chartWidth));
    expect(layout.leftPx + widthPx).toBeLessThanOrEqual(chartWidth);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("places a truncated-name hover chip to the left of the full-name block when right and above do not fit", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const fullNameBlock = {
      leftPx: 50,
      topPx: 8,
      widthPx: 140,
      heightPx: 30,
    };
    const nameLeftPx = 41;
    const nameWidthPx = monthHeaderLabelWidth("あ…", CHIP.fontSize);
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth: 200,
      truncated: true,
      diamondX: 30,
      diamondY: 16,
      diamondSize: 12,
      nameLeftPx,
      nameWidthPx,
      nameTopPx: 9,
      nameHeightPx: 11,
      fullNameBlock,
    });
    expect(layout.leftPx).toBe(fullNameBlock.leftPx - CHIP.gap - widthPx);
    expect(layout.leftPx + widthPx + CHIP.gap).toBeLessThanOrEqual(
      fullNameBlock.leftPx,
    );
    expect(layout.topPx).toBe(9 + (11 - heightPx) / 2);
  });

  // spec: EDIT-07-BAND-DRAG-DATE
  it("rounds the drag preview date with the same half-day rule as commit", () => {
    const origin = "2026-05-01";
    const pxPerDay = 10;
    expect(milestoneDragPreviewIsoDate(origin, 100, 114, pxPerDay)).toBe(
      "2026-05-02",
    );
    expect(milestoneDragPreviewIsoDate(origin, 100, 115, pxPerDay)).toBe(
      "2026-05-03",
    );
    expect(milestoneDragPreviewIsoDate(origin, 100, 89, pxPerDay)).toBe(
      "2026-04-30",
    );
  });

  // spec: EDIT-07-BAND-DRAG-DATE
  it("hides the drag chip when the pointer has not moved horizontally", () => {
    expect(milestoneDragChipShouldShow(0)).toBe(false);
  });

  // spec: EDIT-07-BAND-DRAG-DATE
  it("shows the drag chip after a nonzero horizontal move", () => {
    expect(milestoneDragChipShouldShow(1)).toBe(true);
    expect(milestoneDragChipShouldShow(-1)).toBe(true);
  });

  // spec: EDIT-07-BAND-DRAG-DATE
  it("follows the moving diamond with the drag chip", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const diamondX = 105;
    const diamondY = 40;
    const diamondSize = 12;
    const layout = layoutMilestoneDragDateChip({
      dateText,
      ...CHIP,
      chartWidth: 400,
      diamondX,
      diamondY,
      diamondSize,
    });
    expect(layout.text).toBe(dateText);
    expect(layout.widthPx).toBe(widthPx);
    expect(layout.topPx).toBe(
      diamondY - diamondSize / 2 - CHIP.gap - heightPx,
    );
    expect(layout.leftPx).toBe(diamondX - widthPx / 2);
  });
});

function clampRight(leftPx: number, widthPx: number, chartWidth: number): number {
  if (chartWidth <= widthPx) return 0;
  return Math.min(Math.max(0, leftPx), chartWidth - widthPx);
}