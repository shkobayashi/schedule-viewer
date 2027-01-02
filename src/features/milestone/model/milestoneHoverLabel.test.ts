import { describe, expect, it } from "vitest";
import { isoDate } from "../../../shared/date/utcDays";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import * as fixture from "../../../shared/chart-space/chartSpaceFixture";
import { layoutMilestoneBand, MILESTONE_LABEL_GAP } from "./milestoneBandLayout";
import type { Milestone } from "../../../core/schedule/types";
import { layoutMilestoneHoverLabel, resolveMilestoneHover } from "./milestoneHoverLabel";

const MS_A = "00000000-0000-4000-8000-0000000000a1";
const MS_B = "00000000-0000-4000-8000-0000000000b1";
const GRP = "e1000001-0000-4000-8000-000000000001";

function milestone(
  overrides: Partial<Milestone> & Pick<Milestone, "id" | "name" | "date">,
): Milestone {
  return {
    confidence: "committed",
    groupId: GRP,
    ...overrides,
  };
}

describe("resolveMilestoneHover", () => {
  // feature: VIEW-04
  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("places labelX on chart viewport x after subtracting scrollX", () => {
    const milestoneFontSize = 11;
    const milestoneLaneHeight = 26;
    const milestoneDiamondSize = 11;
    const longName = "あ".repeat(30);
    const bandLayout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [
        milestone({
          id: MS_A,
          name: longName,
          date: isoDate(fixture.date),
        }),
      ],
      new Set([GRP]),
      40,
      milestoneFontSize,
      milestoneFontSize,
      milestoneLaneHeight,
      "screen",
    );
    const space = createChartSpace({
      origin: fixture.origin,
      pxPerDay: fixture.pxPerDay,
      scrollX: fixture.scrollX,
    });
    const viewportX = space.dateToViewportX(fixture.date);
    expect(viewportX).toBe(18);
    const resolved = resolveMilestoneHover(
      MS_A,
      bandLayout,
      milestoneLaneHeight,
      milestoneDiamondSize,
      milestoneFontSize,
      space.dateToViewportX,
    );
    expect(resolved).not.toBeNull();
    const radius = milestoneDiamondSize / 2;
    expect(resolved!.labelX).toBe(viewportX + radius + MILESTONE_LABEL_GAP);
    expect(resolved!.labelX).toBe(28.5);
    expect(resolved!.labelTopY).toBe(7.5);
    expect(space.dateToContentX(fixture.date)).toBe(119);
    expect(resolved!.labelX).not.toBe(
      space.dateToContentX(fixture.date) + radius + MILESTONE_LABEL_GAP,
    );
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("returns the full name when the band display label is empty", () => {
    const milestoneFontSize = 22;
    const milestoneLaneHeight = 52;
    const milestoneDiamondSize = 22;
    const fullName = "要件確定";
    const bandLayout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [
        milestone({
          id: MS_A,
          name: fullName,
          date: "2026-10-02",
        }),
        milestone({
          id: MS_B,
          name: "設計レビュー完了",
          date: "2026-10-03",
        }),
      ],
      new Set([GRP]),
      40,
      milestoneFontSize,
      milestoneDiamondSize,
      milestoneLaneHeight,
      "screen",
    );
    expect(bandLayout.displayLabels.get(MS_A)).toBe("");
    const resolved = resolveMilestoneHover(
      MS_A,
      bandLayout,
      milestoneLaneHeight,
      milestoneDiamondSize,
      milestoneFontSize,
      () => 40,
    );
    expect(resolved).not.toBeNull();
    expect(resolved!.fullName).toBe(fullName);
    expect(resolved!.labelX).toBe(40 + milestoneDiamondSize / 2 + MILESTONE_LABEL_GAP);
  });
});

describe("layoutMilestoneHoverLabel", () => {
  // feature: VIEW-04
  // spec: VIEW-04-BAND-HOVER-FULL-NAME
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

  // feature: VIEW-04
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

  // feature: VIEW-04
  // spec: VIEW-04-BAND-HOVER-FULL-NAME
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
