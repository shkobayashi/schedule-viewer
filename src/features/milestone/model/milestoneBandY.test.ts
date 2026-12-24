import { describe, expect, it } from "vitest";
import {
  milestoneBandStageYFromAccumulated,
  milestoneBandStageYToGroupLocalY,
  milestoneGroupLocalYFromLane,
  milestoneGroupLocalYToBandStageY,
} from "./milestoneBandY";

const laneHeight = 24;
const firstGroupOffset = milestoneBandStageYFromAccumulated(11);
const secondGroupOffset = milestoneBandStageYFromAccumulated(58);

const firstGroupLane0Local = milestoneGroupLocalYFromLane(0, laneHeight);
const firstGroupLaterLaneLocal = milestoneGroupLocalYFromLane(1, laneHeight);
const secondGroupLane0Local = milestoneGroupLocalYFromLane(0, laneHeight);
const secondGroupLaterLaneLocal = milestoneGroupLocalYFromLane(1, laneHeight);

describe("milestoneBandY conversions", () => {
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