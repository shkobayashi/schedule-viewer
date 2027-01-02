import { describe, expect, it } from "vitest";
import {
  layoutMilestoneBand,
  layoutMilestonesInGroup,
  milestoneGroupIdAtBandY,
  milestoneMarkGuideGeometry,
  MILESTONE_LABEL_GAP,
  toggleMilestoneGuideLinesForGroup,
  truncateMilestoneLabel,
} from "./milestoneBandLayout";
import type { Milestone } from "../../../core/schedule/types";
import { pxPerDay as fixturePxPerDay } from "../../../shared/chart-space/chartSpaceFixture";
import {
  milestoneBandStageYFromAccumulated,
  milestoneGroupLocalYFromLane,
} from "./milestoneBandY";

const MS_A = "00000000-0000-4000-8000-0000000000a1";
const MS_B = "00000000-0000-4000-8000-0000000000b1";
const GRP = "e1000001-0000-4000-8000-000000000001";
const GRP_B = "e1000001-0000-4000-8000-000000000002";

function milestone(
  overrides: Partial<Milestone> & Pick<Milestone, "id" | "name" | "date">,
): Milestone {
  return {
    confidence: "committed",
    groupId: GRP,
    ...overrides,
  };
}

describe("layoutMilestonesInGroup", () => {
  // feature: VIEW-04, EDIT-07
  // spec: VIEW-04-BAND-LANE-OVERLAP
  it("stacks diamonds on the same day and reuses a lane after they end", () => {
    const crowded = Array.from({ length: 8 }, (_, index) => {
      const id = `00000000-0000-4000-8000-0000000001${index.toString(16)}`;
      return milestone({ id, name: "MS", date: "2026-04-01" });
    });
    const later = milestone({
      id: "00000000-0000-4000-8000-0000000001f1",
      name: "後",
      date: "2026-06-01",
    });
    const lanes = layoutMilestonesInGroup(
      [...crowded, later],
      12,
      13,
      14,
      "screen",
    );
    const used = crowded.map((item) => lanes.get(item.id));
    expect(new Set(used).size).toBe(crowded.length);
    expect(Math.min(...used.map((lane) => lane ?? 99))).toBe(0);
    expect(lanes.get(later.id)).toBe(0);
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LANE-OVERLAP
  it("keeps a long name on one lane when the diamonds do not overlap", () => {
    const lanes = layoutMilestonesInGroup(
      [
        milestone({
          id: MS_A,
          name: "あいうえおかきくけこ",
          date: "2026-04-01",
        }),
        milestone({ id: MS_B, name: "次", date: "2026-04-02" }),
      ],
      40,
      11,
      11,
      "screen",
    );
    expect(lanes.get(MS_A)).toBe(0);
    expect(lanes.get(MS_B)).toBe(0);
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LANE-OVERLAP
  it("splits a lane when diamonds overlap", () => {
    const lanes = layoutMilestonesInGroup(
      [
        milestone({ id: MS_A, name: "A", date: "2026-04-01" }),
        milestone({ id: MS_B, name: "B", date: "2026-04-02" }),
      ],
      8,
      11,
      11,
      "screen",
    );
    expect(lanes.get(MS_A)).not.toBe(lanes.get(MS_B));
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LABEL-TRUNCATE
  it("adds an export lane only when the full name runs past the next diamond", () => {
    const fit = layoutMilestonesInGroup(
      [
        milestone({ id: MS_A, name: "あい", date: "2026-04-01" }),
        milestone({ id: MS_B, name: "次", date: "2026-04-02" }),
      ],
      40,
      11,
      11,
      "export",
    );
    expect(fit.get(MS_A)).toBe(0);
    expect(fit.get(MS_B)).toBe(0);
    const overflow = layoutMilestonesInGroup(
      [
        milestone({ id: MS_A, name: "あいう", date: "2026-04-01" }),
        milestone({ id: MS_B, name: "次", date: "2026-04-02" }),
      ],
      40,
      11,
      11,
      "export",
    );
    expect(overflow.get(MS_A)).not.toBe(overflow.get(MS_B));
  });
});

describe("milestoneGroupIdAtBandY", () => {
  // feature: EDIT-07
  // spec: EDIT-07-BAND-GROUP-AT-Y
  it("returns the group for a y inside a block and null outside", () => {
    const layout = layoutMilestoneBand(
      [
        { id: GRP, name: "G" },
        { id: GRP_B, name: "H" },
      ],
      [
        milestone({ id: MS_A, name: "A", date: "2026-04-01" }),
        milestone({
          id: MS_B,
          name: "B",
          date: "2026-04-02",
          groupId: GRP_B,
        }),
      ],
      new Set([GRP, GRP_B]),
      40,
      11,
      11,
      26,
      "screen",
    );
    const first = layout.blocks[0]!;
    const second = layout.blocks[1]!;
    expect(milestoneGroupIdAtBandY(layout.blocks, first.offsetY)).toBe(GRP);
    expect(
      milestoneGroupIdAtBandY(
        layout.blocks,
        milestoneBandStageYFromAccumulated(first.offsetY + first.height - 1),
      ),
    ).toBe(GRP);
    expect(milestoneGroupIdAtBandY(layout.blocks, second.offsetY)).toBe(GRP_B);
    expect(
      milestoneGroupIdAtBandY(
        layout.blocks,
        milestoneBandStageYFromAccumulated(-1),
      ),
    ).toBeNull();
    expect(
      milestoneGroupIdAtBandY(
        layout.blocks,
        milestoneBandStageYFromAccumulated(layout.totalHeight),
      ),
    ).toBeNull();
  });
});

describe("truncateMilestoneLabel", () => {
  // feature: VIEW-04
  // spec: VIEW-04-BAND-LABEL-TRUNCATE
  it("keeps the ellipsis when its estimated width equals maxWidthPx", () => {
    const fontSize = 22;
    expect(truncateMilestoneLabel("あいうえお", 22, fontSize)).toBe("…");
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LABEL-TRUNCATE
  it("returns an empty string when the ellipsis is 1px wider than maxWidthPx", () => {
    const fontSize = 22;
    expect(truncateMilestoneLabel("あいうえお", 21, fontSize)).toBe("");
  });
});

describe("layoutMilestoneBand", () => {
  const other = GRP_B;

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LABEL-TRUNCATE
  it("truncates a lone screen label at the 24 full-width character cap", () => {
    const longName = "あ".repeat(30);
    const layout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [milestone({ id: MS_A, name: longName, date: "2026-04-01" })],
      new Set([GRP]),
      40,
      11,
      11,
      26,
      "screen",
    );
    const label = layout.displayLabels.get(MS_A);
    expect(label).toMatch(/…$/);
    expect(label!.length).toBeLessThan(longName.length);
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LABEL-TRUNCATE
  it("hides the first screen label when one day apart at fixture pxPerDay", () => {
    const layout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [
        milestone({ id: MS_A, name: "あいうえお", date: "2026-04-01" }),
        milestone({ id: MS_B, name: "次", date: "2026-04-02" }),
      ],
      new Set([GRP]),
      fixturePxPerDay,
      11,
      11,
      26,
      "screen",
    );
    expect(layout.displayLabels.get(MS_A)).toBe("");
    expect(layout.displayLabels.get(MS_B)).toBe("次");
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LABEL-TRUNCATE
  it("hides the first screen label when the next diamond is one day away at 200 percent day view", () => {
    const layout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [
        milestone({ id: MS_A, name: "要件確定", date: "2026-10-02" }),
        milestone({ id: MS_B, name: "設計レビュー完了", date: "2026-10-03" }),
      ],
      new Set([GRP]),
      40,
      22,
      22,
      52,
      "screen",
    );
    expect(layout.displayLabels.get(MS_A)).toBe("");
    expect(layout.displayLabels.get(MS_B)).toBe("設計レビュー完了");
  });

  // feature: VIEW-04
  // spec: VIEW-04-BAND-LABEL-TRUNCATE
  it("cuts a screen label before the next diamond on the same lane", () => {
    const layout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [
        milestone({ id: MS_A, name: "あいうえお", date: "2026-04-01" }),
        milestone({ id: MS_B, name: "次", date: "2026-04-02" }),
      ],
      new Set([GRP]),
      40,
      11,
      11,
      26,
      "screen",
    );
    expect(layout.displayLabels.get(MS_A)).toBe("あ…");
    expect(layout.displayLabels.get(MS_B)).toBe("次");
  });

  // feature: VIEW-04, FILTER-11
  // spec: VIEW-04-BAND-GROUP-STACK FILTER-11-GROUP-VISIBILITY
  it("skips empty groups and hidden groups", () => {
    const layout = layoutMilestoneBand(
      [
        { id: GRP, name: "G" },
        { id: other, name: "H" },
        { id: "e1000001-0000-4000-8000-000000000003", name: "空" },
      ],
      [
        milestone({ id: MS_A, name: "見", date: "2026-04-01" }),
        milestone({
          id: MS_B,
          name: "隠",
          date: "2026-04-02",
          groupId: other,
        }),
      ],
      new Set([GRP]),
      40,
      11,
      11,
      26,
      "screen",
    );
    expect(layout.blocks.map((block) => block.group.name)).toEqual(["G"]);
    expect(layout.totalHeight).toBe(26);
  });

  // feature: FILTER-13
  // spec: FILTER-13-HIDE-MARK-BAND
  it("skips milestones hidden by FILTER-13", () => {
    const layout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [
        milestone({ id: MS_A, name: "見", date: "2026-04-01" }),
        milestone({ id: MS_B, name: "隠", date: "2026-04-02" }),
      ],
      new Set([GRP]),
      40,
      11,
      11,
      26,
      "screen",
      new Set([MS_B]),
    );
    expect(layout.blocks[0]?.milestones.map((m) => m.id)).toEqual([MS_A]);
  });
});

describe("toggleMilestoneGuideLinesForGroup", () => {
  const OTHER = "00000000-0000-4000-8000-000000000099";

  // feature: VIEW-04
  // spec: VIEW-04-GUIDE-GROUP-TOGGLE
  it("turns on every id in the group when none are on", () => {
    const prev = new Set<string>([OTHER]);
    const next = toggleMilestoneGuideLinesForGroup(prev, [MS_A, MS_B]);
    expect(next.has(MS_A)).toBe(true);
    expect(next.has(MS_B)).toBe(true);
    expect(next.has(OTHER)).toBe(true);
  });

  // feature: VIEW-04
  // spec: VIEW-04-GUIDE-GROUP-TOGGLE
  it("turns off every id in the group when any are on", () => {
    const prev = new Set([MS_A, OTHER]);
    const next = toggleMilestoneGuideLinesForGroup(prev, [MS_A, MS_B]);
    expect(next.has(MS_A)).toBe(false);
    expect(next.has(MS_B)).toBe(false);
    expect(next.has(OTHER)).toBe(true);
  });

  // feature: VIEW-04
  // spec: VIEW-04-GUIDE-GROUP-TOGGLE
  it("turns off every id in the group when all are on", () => {
    const prev = new Set([MS_A, MS_B]);
    const next = toggleMilestoneGuideLinesForGroup(prev, [MS_A, MS_B]);
    expect(next.size).toBe(0);
  });

  // feature: VIEW-04
  it("returns the same set when the group has no milestones", () => {
    const prev = new Set([MS_A]);
    expect(toggleMilestoneGuideLinesForGroup(prev, [])).toBe(prev);
  });
});

describe("milestoneMarkGuideGeometry", () => {
  const diamondSize = 11;
  const fontSize = 11;
  const laneHeight = 26;
  const laneCenterY = milestoneGroupLocalYFromLane(0, laneHeight);
  const blockOffsetTop = milestoneBandStageYFromAccumulated(0);

  // feature: VIEW-04
  // spec: VIEW-04-GUIDE-LINE-GEOM
  it("underlines from diamond left through label gap to visible name width", () => {
    const guide = milestoneMarkGuideGeometry(
      diamondSize,
      fontSize,
      "短い",
      laneCenterY,
      blockOffsetTop,
      laneHeight,
    );
    expect(guide.underlineX1).toBe(-diamondSize / 2);
    expect(guide.underlineX2).toBeGreaterThan(
      diamondSize / 2 + MILESTONE_LABEL_GAP,
    );
    expect(guide.underlineY).toBeGreaterThan(diamondSize / 2);
    expect(guide.bandVerticalY2).toBe(laneHeight - laneCenterY);
  });

  // feature: VIEW-04
  // spec: VIEW-04-GUIDE-LINE-GEOM
  it("extends band vertical line to the band bottom", () => {
    const bandTotal = 52;
    const blockOffset = milestoneBandStageYFromAccumulated(26);
    const guide = milestoneMarkGuideGeometry(
      diamondSize,
      fontSize,
      "下まで",
      laneCenterY,
      blockOffset,
      bandTotal,
    );
    expect(guide.bandVerticalY2).toBe(
      bandTotal - blockOffset - laneCenterY,
    );
  });

  // feature: VIEW-04
  it("keeps underline below the diamond vertex and above the lane bottom", () => {
    const guide = milestoneMarkGuideGeometry(
      diamondSize,
      fontSize,
      "短い",
      laneCenterY,
      blockOffsetTop,
      laneHeight,
    );
    expect(guide.underlineY).toBeGreaterThan(diamondSize / 2);
    expect(guide.underlineY).toBeLessThan(laneHeight - laneCenterY);
  });

  // feature: VIEW-04
  // spec: VIEW-04-GUIDE-LINE-GEOM
  it("does not extend underline past truncated display name", () => {
    const truncated = truncateMilestoneLabel(
      "あ".repeat(30),
      40,
      fontSize,
    );
    expect(truncated.endsWith("…")).toBe(true);
    const guide = milestoneMarkGuideGeometry(
      diamondSize,
      fontSize,
      truncated,
      laneCenterY,
      blockOffsetTop,
      laneHeight,
    );
    const fullGuide = milestoneMarkGuideGeometry(
      diamondSize,
      fontSize,
      "あ".repeat(30),
      laneCenterY,
      blockOffsetTop,
      laneHeight,
    );
    expect(guide.underlineX2).toBeLessThan(fullGuide.underlineX2);
  });

  // feature: VIEW-04
  it("uses diamond width only when the display name is empty", () => {
    const guide = milestoneMarkGuideGeometry(
      diamondSize,
      fontSize,
      "",
      laneCenterY,
      blockOffsetTop,
      laneHeight,
    );
    expect(guide.underlineX1).toBe(-diamondSize / 2);
    expect(guide.underlineX2).toBe(diamondSize / 2);
  });
});