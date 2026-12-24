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

const firstGroupLane0Local = milestoneGroupLocalYFromLane(2, laneHeight);
const firstGroupLaterLaneLocal = milestoneGroupLocalYFromLane(3, laneHeight);
const secondGroupLane0Local = milestoneGroupLocalYFromLane(2, laneHeight);
const secondGroupLaterLaneLocal = milestoneGroupLocalYFromLane(3, laneHeight);

describe("milestoneBandY conversions", () => {
  it("converts group-local y to band stage y for first and later groups", () => {
    expect(
      milestoneGroupLocalYToBandStageY(firstGroupLane0Local, firstGroupOffset),
    ).toBe(71);
    expect(
      milestoneGroupLocalYToBandStageY(
        firstGroupLaterLaneLocal,
        firstGroupOffset,
      ),
    ).toBe(95);
    expect(
      milestoneGroupLocalYToBandStageY(secondGroupLane0Local, secondGroupOffset),
    ).toBe(118);
    expect(
      milestoneGroupLocalYToBandStageY(
        secondGroupLaterLaneLocal,
        secondGroupOffset,
      ),
    ).toBe(142);
  });

  it("converts band stage y back to group-local y for first and later groups", () => {
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(71),
        firstGroupOffset,
      ),
    ).toBe(60);
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(95),
        firstGroupOffset,
      ),
    ).toBe(84);
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(118),
        secondGroupOffset,
      ),
    ).toBe(60);
    expect(
      milestoneBandStageYToGroupLocalY(
        milestoneBandStageYFromAccumulated(142),
        secondGroupOffset,
      ),
    ).toBe(84);
  });
});