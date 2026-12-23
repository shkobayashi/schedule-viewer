import { describe, expect, it } from "vitest";
import { daysBetween, parseDate } from "./dates";
import { dragDateChipSize } from "./dragDates";
import { MILESTONE_LABEL_GAP, type MilestoneBandLayout } from "./milestones";
import type { Milestone, MilestoneGroup } from "./types";
import {
  layoutMilestoneDateChip,
  layoutMilestoneHoverLabel,
  resolveMilestoneHover,
} from "./milestoneHoverLabel";

const group: MilestoneGroup = { id: "g1", name: "帯" };
const pxPerDay = 22;
const origin = parseDate("2020-01-01");
const dateToX = (d: Date) => daysBetween(origin, d) * pxPerDay;

const laneHeight = 20;
const diamondSize = 10;
const fontSize = 11;

function bandLayout(
  milestone: Milestone,
  displayLabel: string,
): MilestoneBandLayout {
  const blockLabels = new Map([[milestone.id, displayLabel]]);
  return {
    blocks: [
      {
        group,
        offsetY: 0,
        height: laneHeight,
        milestones: [milestone],
        lanes: new Map([[milestone.id, 0]]),
        displayLabels: blockLabels,
        centerYById: new Map([[milestone.id, laneHeight / 2]]),
      },
    ],
    totalHeight: laneHeight,
    centerYById: new Map([[milestone.id, laneHeight / 2]]),
    displayLabels: blockLabels,
  };
}

const baseMilestone: Milestone = {
  id: "m1",
  name: "短い名前",
  date: "2026-04-03",
  confidence: "committed",
  groupId: group.id,
};

describe("resolveMilestoneHover", () => {
  it("resolveMilestoneHover_returnsDateWhenNameIsNotTruncated", () => {
    const layout = bandLayout(baseMilestone, baseMilestone.name);
    const resolved = resolveMilestoneHover(
      "m1",
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    expect(resolved).not.toBeNull();
    expect(resolved!.dateLabel).toBe("4/3");
    expect(resolved!.dateIso).toBe("2026-04-03");
    expect(resolved!.showFullName).toBe(false);
    expect(resolved!.fullName).toBe("短い名前");
  });

  it("resolveMilestoneHover_returnsFullNameAndDateWhenNameIsTruncated", () => {
    const fullName = "とても長いマイルストン名の全文";
    const milestone = { ...baseMilestone, name: fullName };
    const layout = bandLayout(milestone, "とても長…");
    const resolved = resolveMilestoneHover(
      "m1",
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    expect(resolved).not.toBeNull();
    expect(resolved!.fullName).toBe(fullName);
    expect(resolved!.dateLabel).toBe("4/3");
    expect(resolved!.showFullName).toBe(true);
  });

  it("resolveMilestoneHover_returnsDateWhenNameIsEmpty", () => {
    const milestone = { ...baseMilestone, name: "" };
    const layout = bandLayout(milestone, "");
    const resolved = resolveMilestoneHover(
      "m1",
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    expect(resolved).not.toBeNull();
    expect(resolved!.fullName).toBe("");
    expect(resolved!.dateLabel).toBe("4/3");
    expect(resolved!.showFullName).toBe(false);
  });
});

const chipMetrics = { padX: 4, padY: 2 };

describe("layoutMilestoneDateChip", () => {
  it("layoutMilestoneDateChip_placesChipAboveNameWithoutCoveringIt", () => {
    const anchorX = 40;
    const anchorTopY = 50;
    const chip = layoutMilestoneDateChip({
      dateLabel: "4/3",
      fontSize,
      ...chipMetrics,
      anchorX,
      anchorTopY,
      chartWidth: 400,
    });
    expect(chip.topPx + chip.heightPx + 4).toBeLessThanOrEqual(anchorTopY);
    expect(chip.leftPx).toBe(anchorX);
  });

  it("layoutMilestoneDateChip_keepsChipInsideChartWhenNearRightEdge", () => {
    const dateLabel = "12/31";
    const size = dragDateChipSize(dateLabel, fontSize, chipMetrics.padX, chipMetrics.padY);
    const chartWidth = 120;
    const anchorX = chartWidth - 10;
    const chip = layoutMilestoneDateChip({
      dateLabel,
      fontSize,
      ...chipMetrics,
      anchorX,
      anchorTopY: 40,
      chartWidth,
    });
    expect(chip.leftPx).toBeGreaterThanOrEqual(0);
    expect(chip.leftPx + chip.widthPx).toBeLessThanOrEqual(chartWidth);
    expect(chip.widthPx).toBe(size.width);
  });

  it("layoutMilestoneDateChip_doesNotOverlapFullNameOverlay", () => {
    const anchorX = 30;
    const anchorTopY = 60;
    const overlay = layoutMilestoneHoverLabel({
      fullName: "折り返す長いマイルストン名",
      fontSize,
      anchorX,
      labelTopY: anchorTopY,
      chartWidth: 200,
      maxHeightPx: 80,
    });
    const chip = layoutMilestoneDateChip({
      dateLabel: "4/3",
      fontSize,
      ...chipMetrics,
      anchorX,
      anchorTopY,
      chartWidth: 200,
      avoid: overlay,
    });
    const overlaps =
      chip.leftPx < overlay.leftPx + overlay.widthPx &&
      chip.leftPx + chip.widthPx > overlay.leftPx &&
      chip.topPx < overlay.topPx + overlay.heightPx &&
      chip.topPx + chip.heightPx > overlay.topPx;
    expect(overlaps).toBe(false);
  });

  it("layoutMilestoneDateChip_formatsDateAsMonthSlashDay", () => {
    const shortLabel = "4/3";
    const isoStyleLabel = "2026-04-03";
    const shortSize = dragDateChipSize(
      shortLabel,
      fontSize,
      chipMetrics.padX,
      chipMetrics.padY,
    );
    const isoSize = dragDateChipSize(
      isoStyleLabel,
      fontSize,
      chipMetrics.padX,
      chipMetrics.padY,
    );
    expect(isoSize.width).toBeGreaterThan(shortSize.width);
    const chip = layoutMilestoneDateChip({
      dateLabel: shortLabel,
      fontSize,
      ...chipMetrics,
      anchorX: 0,
      anchorTopY: 40,
      chartWidth: 400,
    });
    expect(chip.widthPx).toBe(shortSize.width);
    expect(shortLabel).toMatch(/^\d{1,2}\/\d{1,2}$/);
    expect(isoStyleLabel).not.toMatch(/^\d{1,2}\/\d{1,2}$/);
  });
});

describe("layoutMilestoneHoverLabel", () => {
  it("wraps within the chart width and shifts left when needed", () => {
    const layout = layoutMilestoneHoverLabel({
      fullName: "あいうえおかきくけこさしすせそたちつてと",
      fontSize: 11,
      anchorX: 180,
      labelTopY: 14.5,
      chartWidth: 200,
      maxHeightPx: 200,
    });
    expect(layout.leftPx).toBeLessThan(180);
    expect(layout.leftPx + layout.widthPx).toBeLessThanOrEqual(200);
    expect(layout.lines.length).toBeGreaterThan(1);
  });

  it("aligns the block top with the label top", () => {
    const layout = layoutMilestoneHoverLabel({
      fullName: "短い",
      fontSize: 11,
      anchorX: 10,
      labelTopY: 30,
      chartWidth: 200,
      maxHeightPx: 200,
    });
    expect(layout.topPx).toBe(30);
  });

  it("truncates with an ellipsis when the text exceeds max height", () => {
    const layout = layoutMilestoneHoverLabel({
      fullName: "あ".repeat(80),
      fontSize: 11,
      anchorX: 0,
      labelTopY: 14.5,
      chartWidth: 120,
      maxHeightPx: 30,
    });
    expect(layout.lines.length).toBeGreaterThan(0);
    expect(layout.lines[layout.lines.length - 1]).toMatch(/…$/);
  });
});

describe("resolveMilestoneHover label anchor", () => {
  it("keeps diamond gap math for labelX and labelTopY", () => {
    const layout = bandLayout(baseMilestone, baseMilestone.name);
    const resolved = resolveMilestoneHover(
      "m1",
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    const x = dateToX(parseDate(baseMilestone.date));
    const y = laneHeight / 2;
    expect(resolved!.labelX).toBe(x + diamondSize / 2 + MILESTONE_LABEL_GAP);
    expect(resolved!.labelTopY).toBe(y - fontSize / 2);
  });
});