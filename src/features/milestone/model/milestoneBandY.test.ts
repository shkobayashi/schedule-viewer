import { describe, expect, it } from "vitest";
import {
  milestoneBandStageYFromAccumulated,
  milestoneBandStageYToGroupLocalY,
  milestoneGroupLocalYFromLane,
  milestoneGroupLocalYToBandStageY,
} from "./milestoneBandY";

const laneHeight = 26;
const firstGroupOffset = milestoneBandStageYFromAccumulated(0);
const secondGroupOffset = milestoneBandStageYFromAccumulated(52);

const firstGroupLane0Local = milestoneGroupLocalYFromLane(0, laneHeight);
const firstGroupLaterLaneLocal = milestoneGroupLocalYFromLane(1, laneHeight);
const secondGroupLane0Local = milestoneGroupLocalYFromLane(0, laneHeight);
const secondGroupLaterLaneLocal = milestoneGroupLocalYFromLane(1, laneHeight);

describe("milestoneBandY conversions", () => {
  // spec: VIEW-04
  it("converts group-local y to band stage y for first and later groups", () => {
    expect(
      milestoneGroupLocalYToBandStageY(firstGroupLane0Local, firstGroupOffset),
    ).toBe(13);
    expect(
      milestoneGroupLocalYToBandStageY(
        firstGroupLaterLaneLocal,
        firstGroupOffset,
      ),
    ).toBe(39);
    expect(
      milestoneGroupLocalYToBandStageY(secondGroupLane0Local, secondGroupOffset),
    ).toBe(65);
    expect(
      milestoneGroupLocalYToBandStageY(
        secondGroupLaterLaneLocal,
        secondGroupOffset,
      ),
    ).toBe(91);
  });

  // spec: VIEW-04
  it("converts band stage y back to group-local y for first and later groups", () => {
    const firstLane0Band = milestoneGroupLocalYToBandStageY(
      firstGroupLane0Local,
      firstGroupOffset,
    );
    const firstLaterBand = milestoneGroupLocalYToBandStageY(
      firstGroupLaterLaneLocal,
      firstGroupOffset,
    );
    const secondLane0Band = milestoneGroupLocalYToBandStageY(
      secondGroupLane0Local,
      secondGroupOffset,
    );
    const secondLaterBand = milestoneGroupLocalYToBandStageY(
      secondGroupLaterLaneLocal,
      secondGroupOffset,
    );

    expect(
      milestoneBandStageYToGroupLocalY(firstLane0Band, firstGroupOffset),
    ).toBe(13);
    expect(
      milestoneBandStageYToGroupLocalY(firstLaterBand, firstGroupOffset),
    ).toBe(39);
    expect(
      milestoneBandStageYToGroupLocalY(secondLane0Band, secondGroupOffset),
    ).toBe(13);
    expect(
      milestoneBandStageYToGroupLocalY(secondLaterBand, secondGroupOffset),
    ).toBe(39);
  });
});