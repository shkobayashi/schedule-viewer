import { describe, expect, it } from "vitest";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
  speechBubblePointerModifiers,
  speechBubbleSelectionAction,
} from "./speechBubbleSelection";

const selectionActionBase = {
  button: 0,
  wasSelectedAtDown: false,
  region: "body" as const,
  linkMode: false,
  commandKey: false,
};

describe("speechBubblePointerModifiers", () => {
  it("speechBubblePointerModifiers maps shift only", () => {
    expect(
      speechBubblePointerModifiers({
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
      }),
    ).toEqual({ shift: true, ctrl: false, meta: false });
  });

  it("speechBubblePointerModifiers maps ctrl only", () => {
    expect(
      speechBubblePointerModifiers({
        shiftKey: false,
        ctrlKey: true,
        metaKey: false,
      }),
    ).toEqual({ shift: false, ctrl: true, meta: false });
  });

  it("speechBubblePointerModifiers maps meta only", () => {
    expect(
      speechBubblePointerModifiers({
        shiftKey: false,
        ctrlKey: false,
        metaKey: true,
      }),
    ).toEqual({ shift: false, ctrl: false, meta: true });
  });
});

describe("speechBubbleSelectionAction", () => {
  it("speechBubbleSelectionAction_clickIsNone", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "click",
        distancePx: 0,
        modifiers: { shift: false, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "none" });
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "click",
        distancePx: 0,
        linkMode: true,
        modifiers: { shift: true, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "none" });
  });

  it("speechBubbleSelectionAction_upUnder3pxShiftOnUnselected_adds", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        modifiers: { shift: true, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "add" });
  });

  it("speechBubbleSelectionAction_upUnder3pxShiftOnSelected_removes", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        wasSelectedAtDown: true,
        modifiers: { shift: true, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "remove" });
  });

  it("speechBubbleSelectionAction_upUnder3pxMetaOnMac_toggles", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        commandKey: true,
        modifiers: { shift: false, ctrl: false, meta: true },
      }),
    ).toEqual({ kind: "add" });
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        wasSelectedAtDown: true,
        commandKey: true,
        modifiers: { shift: false, ctrl: false, meta: true },
      }),
    ).toEqual({ kind: "remove" });
  });

  it("speechBubbleSelectionAction_upUnder3pxCtrlOnMac_selectSingleWithoutClearOther", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        commandKey: true,
        modifiers: { shift: false, ctrl: true, meta: false },
      }),
    ).toEqual({ kind: "select-single", clearOther: false });
  });

  it("speechBubbleSelectionAction_upUnder3pxCtrlOffMac_toggles", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        commandKey: false,
        modifiers: { shift: false, ctrl: true, meta: false },
      }),
    ).toEqual({ kind: "add" });
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        wasSelectedAtDown: true,
        commandKey: false,
        modifiers: { shift: false, ctrl: true, meta: false },
      }),
    ).toEqual({ kind: "remove" });
  });

  it("speechBubbleSelectionAction_plainUp_selectSingleClearsOther", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        modifiers: { shift: false, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "select-single", clearOther: true });
  });

  it("speechBubbleSelectionAction_moveAt3pxWithShiftWhenUnselected_selectSingle", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "move",
        distancePx: 3,
        modifiers: { shift: true, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "select-single", clearOther: false });
  });

  it("speechBubbleSelectionAction_moveAt3pxWhenAlreadySelected_none", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "move",
        distancePx: 3,
        wasSelectedAtDown: true,
        modifiers: { shift: false, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "none" });
  });

  it("speechBubbleSelectionAction_upAt3px_none", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 3,
        modifiers: { shift: true, ctrl: false, meta: false },
      }),
    ).toEqual({ kind: "none" });
  });
});

describe("speechBubbleSelectionAction modifiers on move", () => {
  it("speechBubbleSelectionAction move at 3px with ctrl still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "move",
        distancePx: 3,
        modifiers: { shift: false, ctrl: true, meta: false },
      }),
    ).toEqual({ kind: "select-single", clearOther: false });
  });

  it("speechBubbleSelectionAction move at 3px with meta still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "move",
        distancePx: 3,
        modifiers: { shift: false, ctrl: false, meta: true },
      }),
    ).toEqual({ kind: "select-single", clearOther: false });
  });
});

describe("soleSelectedBubbleId", () => {
  it("soleSelectedBubbleId([]) is null", () => {
    expect(soleSelectedBubbleId([])).toBe(null);
  });

  it('soleSelectedBubbleId(["bubble-1"]) is "bubble-1"', () => {
    expect(soleSelectedBubbleId(["bubble-1"])).toBe("bubble-1");
  });

  it('soleSelectedBubbleId(["bubble-1", "bubble-2"]) is null', () => {
    expect(soleSelectedBubbleId(["bubble-1", "bubble-2"])).toBe(null);
  });
});

describe("singleBubbleActionAllowed", () => {
  it("singleBubbleActionAllowed_falseWhenAnyTaskSelected", () => {
    expect(singleBubbleActionAllowed(["bubble-1"], ["task-1"])).toBe(false);
  });

  it("singleBubbleActionAllowed_falseForTwoBubbles", () => {
    expect(singleBubbleActionAllowed(["bubble-1", "bubble-2"], [])).toBe(false);
  });

  it("singleBubbleActionAllowed_trueForOneBubbleAndNoTasks", () => {
    expect(singleBubbleActionAllowed(["bubble-1"], [])).toBe(true);
  });
});