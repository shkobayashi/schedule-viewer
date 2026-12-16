import { describe, expect, it } from "vitest";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
  speechBubblePointerModifiers,
  speechBubbleSelectionAction,
} from "./speechBubbleSelection";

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

const selectionActionBase = {
  button: 0,
  wasSelectedAtDown: false,
  region: "body" as const,
  linkMode: false,
};

describe("speechBubbleSelectionAction modifiers on move and up", () => {
  it("speechBubbleSelectionAction move at 3px with shift still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "move",
        distancePx: 3,
        modifiers: { shift: true, ctrl: false, meta: false },
      }),
    ).toBe("select-single");
  });

  it("speechBubbleSelectionAction move at 3px with ctrl still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "move",
        distancePx: 3,
        modifiers: { shift: false, ctrl: true, meta: false },
      }),
    ).toBe("select-single");
  });

  it("speechBubbleSelectionAction move at 3px with meta still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "move",
        distancePx: 3,
        modifiers: { shift: false, ctrl: false, meta: true },
      }),
    ).toBe("select-single");
  });

  it("speechBubbleSelectionAction up at 2px with shift still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        modifiers: { shift: true, ctrl: false, meta: false },
      }),
    ).toBe("select-single");
  });

  it("speechBubbleSelectionAction up at 2px with ctrl still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        modifiers: { shift: false, ctrl: true, meta: false },
      }),
    ).toBe("select-single");
  });

  it("speechBubbleSelectionAction up at 2px with meta still select-single", () => {
    expect(
      speechBubbleSelectionAction({
        ...selectionActionBase,
        phase: "up",
        distancePx: 2,
        modifiers: { shift: false, ctrl: false, meta: true },
      }),
    ).toBe("select-single");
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
  it("singleBubbleActionAllowed([]) is false", () => {
    expect(singleBubbleActionAllowed([])).toBe(false);
  });

  it('singleBubbleActionAllowed(["bubble-1"]) is true', () => {
    expect(singleBubbleActionAllowed(["bubble-1"])).toBe(true);
  });

  it('singleBubbleActionAllowed(["bubble-1", "bubble-2"]) is false', () => {
    expect(singleBubbleActionAllowed(["bubble-1", "bubble-2"])).toBe(false);
  });
});