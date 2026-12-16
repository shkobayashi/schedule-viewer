import { describe, expect, it } from "vitest";
import { speechBubbleSelectionAction } from "./speechBubbleSelection";

describe("speechBubbleSelectionAction", () => {
  it("speechBubbleSelectionAction_modifiersStillSelectSingle", () => {
    const modifiers = { shift: true, ctrl: false, meta: false };
    expect(
      speechBubbleSelectionAction({
        phase: "down",
        button: 0,
        wasSelectedAtDown: false,
        region: "body",
        distancePx: 0,
        linkMode: false,
        modifiers,
      }),
    ).toBe("none");
    expect(
      speechBubbleSelectionAction({
        phase: "click",
        button: 0,
        wasSelectedAtDown: false,
        region: "body",
        distancePx: 0,
        linkMode: false,
        modifiers,
      }),
    ).toBe("select-single");
  });
});