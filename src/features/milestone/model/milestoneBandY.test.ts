import { describe, expect, it } from "vitest";
import {
  milestoneBandStageYFromAccumulated,
  milestoneBandStageYToGroupLocalY,
  milestoneDiamondTopY,
  milestoneGroupLocalYFromLane,
  milestoneGroupLocalYToBandStageY,
} from "./milestoneBandY";

const laneHeight = 24;
const diamondSize = 10;
const firstGroupOffset = milestoneBandStageYFromAccumulated(11);
const secondGroupOffset = milestoneBandStageYFromAccumulated(58);

const firstGroupLane0Local = milestoneGroupLocalYFromLane(0, laneHeight);
const firstGroupLaterLaneLocal = milestoneGroupLocalYFromLane(1, laneHeight);
const secondGroupLane0Local = milestoneGroupLocalYFromLane(0, laneHeight);
const secondGroupLaterLaneLocal = milestoneGroupLocalYFromLane(1, laneHeight);

describe("milestoneBandY conversions", () => {
  // feature: VIEW-04
  it("converts group-local y to band stage y for first and later groups", () => {
    expect(
      milestoneGroupLocalYToBandStageY(firstGroupLane0Local, firstGroupOffset),
    ).toBe(23);
    expect(
      milestoneGroupLocalYToBandStageY(
        firstGroupLaterLaneLocal,
        firstGroupOffset,
      ),
    ).toBe(47);
    expect(
      milestoneGroupLocalYToBandStageY(secondGroupLane0Local, secondGroupOffset),
    ).toBe(70);
    expect(
      milestoneGroupLocalYToBandStageY(
        secondGroupLaterLaneLocal,
        secondGroupOffset,
      ),
    ).toBe(94);
  });

  // feature: VIEW-04
  it("converts band stage y back to group-local y for first and later groups", () => {
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(23),
        firstGroupOffset,
      ),
    ).toBe(12);
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(47),
        firstGroupOffset,
      ),
    ).toBe(36);
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(70),
        secondGroupOffset,
      ),
    ).toBe(12);
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(94),
        secondGroupOffset,
      ),
    ).toBe(36);
  });
});

describe("milestoneDiamondTopY", () => {
  // feature: VIEW-04
  it("returns diamond top in band stage y for each group and lane", () => {
    const firstGroupLane0Center = milestoneGroupLocalYToBandStageY(
      firstGroupLane0Local,
      firstGroupOffset,
    );
    const firstGroupLaterLaneCenter = milestoneGroupLocalYToBandStageY(
      firstGroupLaterLaneLocal,
      firstGroupOffset,
    );
    const secondGroupLane0Center = milestoneGroupLocalYToBandStageY(
      secondGroupLane0Local,
      secondGroupOffset,
    );
    const secondGroupLaterLaneCenter = milestoneGroupLocalYToBandStageY(
      secondGroupLaterLaneLocal,
      secondGroupOffset,
    );

    expect(milestoneDiamondTopY(firstGroupLane0Center, diamondSize)).toBe(18);
    expect(milestoneDiamondTopY(firstGroupLaterLaneCenter, diamondSize)).toBe(
      42,
    );
    expect(milestoneDiamondTopY(secondGroupLane0Center, diamondSize)).toBe(65);
    expect(
      milestoneDiamondTopY(secondGroupLaterLaneCenter, diamondSize),
    ).toBe(89);
    expect(milestoneDiamondTopY(firstGroupLane0Center, diamondSize)).not.toBe(
      firstGroupLane0Center,
    );
    expect(
      milestoneDiamondTopY(
        milestoneBandStageYFromAccumulated(12),
        diamondSize,
      ),
    ).toBe(7);
    expect(
      milestoneDiamondTopY(
        milestoneBandStageYFromAccumulated(12),
        diamondSize,
      ),
    ).not.toBe(18);
  });
});