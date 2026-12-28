import { describe, expect, it } from "vitest";
import { speechBubbleBorderPx } from "./speechBubbleBorderWidth";

describe("speechBubbleBorderWidth", () => {
  // feature: EDIT-24
  it("speechBubbleBorderPx_thinStandardThickAtScale1", () => {
    expect(speechBubbleBorderPx("thin", 1)).toEqual({ box: 1, tail: 1 });
    expect(speechBubbleBorderPx("standard", 1)).toEqual({ box: 1, tail: 1.5 });
    expect(speechBubbleBorderPx("thick", 1)).toEqual({ box: 2.5, tail: 2.5 });
  });

  // feature: EDIT-24
  it("speechBubbleBorderPx_thinAndThickScaleWithUiScale", () => {
    expect(speechBubbleBorderPx("thin", 2)).toEqual({ box: 2, tail: 2 });
    expect(speechBubbleBorderPx("thick", 2)).toEqual({ box: 5, tail: 5 });
    expect(speechBubbleBorderPx("standard", 2)).toEqual({ box: 1, tail: 1.5 });
  });
});