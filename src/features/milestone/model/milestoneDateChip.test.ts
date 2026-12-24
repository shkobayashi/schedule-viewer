import { describe, expect, it } from "vitest";
import { dragDateChipSize } from "../../../model/dragDates";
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

function diamondRect(
  diamondX: number,
  diamondY: number,
  diamondSize: number,
): AxisRect {
  return chipRect(
    diamondX - diamondSize / 2,
    diamondY - diamondSize / 2,
    diamondSize,
    diamondSize,
  );
}

function expectedAboveDiamondTop(
  diamondY: number,
  diamondSize: number,
  gap: number,
  heightPx: number,
): number {
  return diamondY - diamondSize / 2 - gap - heightPx;
}

const hoverBaseInput = {
  dateText: "5/1",
  ...CHIP,
  chartWidth: 400,
  truncated: false as boolean,
  diamondX: 80,
  diamondY: 20,
  diamondSize: 12,
  nameLeftPx: 0,
  nameWidthPx: 0,
  nameTopPx: 0,
  nameHeightPx: 0,
  fullNameBlock: null as {
    leftPx: number;
    topPx: number;
    widthPx: number;
    heightPx: number;
  } | null,
};

describe("milestoneDateChip", () => {
  // spec: VIEW-04-BAND-HOVER-DATE
  it("formats the chip with unpadded M/D", () => {
    expect(formatMilestoneDateChip("2026-05-01")).toBe("5/1");
    expect(formatMilestoneDateChip("2026-04-03")).toBe("4/3");
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("places a hover chip centered above the diamond", () => {
    const dateText = hoverBaseInput.dateText;
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const { diamondX, diamondY, diamondSize, gap } = {
      ...hoverBaseInput,
      gap: CHIP.gap,
    };
    const layout = layoutMilestoneHoverDateChip({ ...hoverBaseInput });
    expect(layout.text).toBe(dateText);
    expect(layout.widthPx).toBe(widthPx);
    expect(layout.heightPx).toBe(heightPx);
    expect(layout.leftPx + widthPx / 2).toBe(diamondX);
    expect(layout.topPx).toBe(
      expectedAboveDiamondTop(diamondY, diamondSize, gap, heightPx),
    );
    expect(layout.topPx + heightPx).toBeLessThan(diamondY - diamondSize / 2);
    const chip = chipRect(layout.leftPx, layout.topPx, widthPx, heightPx);
    const diamond = diamondRect(diamondX, diamondY, diamondSize);
    expect(rectsOverlap(chip, diamond)).toBe(false);

    const withTruncated = layoutMilestoneHoverDateChip({
      ...hoverBaseInput,
      truncated: true,
      fullNameBlock: {
        leftPx: 0,
        topPx: 7,
        widthPx: 200,
        heightPx: 28,
      },
    });
    expect(withTruncated.leftPx).toBe(layout.leftPx);
    expect(withTruncated.topPx).toBe(layout.topPx);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("clamps a hover chip horizontally at the right edge without moving it vertically", () => {
    const dateText = "12/31";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const chartWidth = 90;
    const diamondX = chartWidth - 4;
    const diamondY = 20;
    const diamondSize = 12;
    const rawLeft = diamondX - widthPx / 2;
    expect(rawLeft + widthPx).toBeGreaterThan(chartWidth);
    const unclampedTop = expectedAboveDiamondTop(
      diamondY,
      diamondSize,
      CHIP.gap,
      heightPx,
    );
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx: 0,
      nameWidthPx: 0,
      nameTopPx: 0,
      nameHeightPx: 0,
      fullNameBlock: null,
    });
    expect(layout.leftPx).toBe(chartWidth - widthPx);
    expect(layout.topPx).toBe(unclampedTop);
    expect(layout.leftPx + widthPx).toBeLessThanOrEqual(chartWidth);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("clamps a hover chip horizontally at the left edge without moving it vertically", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const chartWidth = 400;
    const diamondX = 5;
    const diamondY = 20;
    const diamondSize = 12;
    const rawLeft = diamondX - widthPx / 2;
    expect(rawLeft).toBeLessThan(0);
    const unclampedTop = expectedAboveDiamondTop(
      diamondY,
      diamondSize,
      CHIP.gap,
      heightPx,
    );
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx: 0,
      nameWidthPx: 0,
      nameTopPx: 0,
      nameHeightPx: 0,
      fullNameBlock: null,
    });
    expect(layout.leftPx).toBe(0);
    expect(layout.topPx).toBe(unclampedTop);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("keeps a first-lane hover chip above the diamond even when top is negative", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const diamondY = 13;
    const diamondSize = 11;
    const diamondX = 80;
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth: 400,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx: 0,
      nameWidthPx: 0,
      nameTopPx: 0,
      nameHeightPx: 0,
      fullNameBlock: null,
    });
    const diamondTop = diamondY - diamondSize / 2;
    const expectedTop = expectedAboveDiamondTop(
      diamondY,
      diamondSize,
      CHIP.gap,
      heightPx,
    );
    expect(expectedTop).toBeLessThan(0);
    expect(layout.topPx).toBeLessThan(0);
    expect(layout.topPx).toBe(expectedTop);
    expect(layout.topPx + heightPx).toBeLessThan(diamondTop);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("does not overlap the diamond with a centered hover chip", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const diamondX = 120;
    const diamondY = 24;
    const diamondSize = 14;
    const layout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth: 400,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx: 73,
      nameWidthPx: 20,
      nameTopPx: 9,
      nameHeightPx: 11,
      fullNameBlock: null,
    });
    const chip = chipRect(layout.leftPx, layout.topPx, widthPx, heightPx);
    const diamond = diamondRect(diamondX, diamondY, diamondSize);
    expect(rectsOverlap(chip, diamond)).toBe(false);
  });

  // spec: EDIT-07-BAND-DRAG-DATE
  it("places a drag chip centered above the diamond", () => {
    const dateText = "5/1";
    const { width: widthPx, height: heightPx } = chipSize(dateText);
    const diamondX = 80;
    const diamondY = 20;
    const diamondSize = 12;
    const hoverLayout = layoutMilestoneHoverDateChip({
      dateText,
      ...CHIP,
      chartWidth: 400,
      truncated: false,
      diamondX,
      diamondY,
      diamondSize,
      nameLeftPx: 0,
      nameWidthPx: 0,
      nameTopPx: 0,
      nameHeightPx: 0,
      fullNameBlock: null,
    });
    const dragLayout = layoutMilestoneDragDateChip({
      dateText,
      ...CHIP,
      chartWidth: 400,
      diamondX,
      diamondY,
      diamondSize,
    });
    expect(dragLayout.leftPx).toBe(hoverLayout.leftPx);
    expect(dragLayout.topPx).toBe(hoverLayout.topPx);
    expect(dragLayout.leftPx + widthPx / 2).toBe(diamondX);
    expect(dragLayout.topPx).toBe(
      expectedAboveDiamondTop(diamondY, diamondSize, CHIP.gap, heightPx),
    );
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
    const diamondTop = diamondY - diamondSize / 2;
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
    expect(layout.heightPx).toBe(heightPx);
    expect(layout.leftPx).toBe(diamondX - widthPx / 2);
    expect(layout.topPx).toBe(diamondY - diamondSize / 2 - CHIP.gap - heightPx);
    expect(layout.topPx + heightPx).toBeLessThan(diamondTop);
    const chip = chipRect(layout.leftPx, layout.topPx, widthPx, heightPx);
    const diamond = diamondRect(diamondX, diamondY, diamondSize);
    expect(rectsOverlap(chip, diamond)).toBe(false);
  });
});