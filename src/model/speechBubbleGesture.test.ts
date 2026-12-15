// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  BUBBLE_MOVE_THRESHOLD_PX,
  clearsSpeechBubbleSelectionOnOutsidePointerDown,
  hitTest,
  normalizePointer,
  selectsUnselectedBubble,
} from "./speechBubbleGesture";

describe("speechBubbleGesture", () => {
  it("hitTest treats chart collapsed plus as collapse toggle not outside", () => {
    const plus = document.createElement("button");
    plus.className = "sidebar-bubble-toggle sidebar-bubble-collapsed-marker";
    plus.setAttribute("data-bubble-id", "bubble-1");
    document.body.appendChild(plus);
    try {
      expect(hitTest({ target: plus })).toEqual({
        kind: "hit",
        bubbleId: "bubble-1",
        region: "collapseToggle",
      });
    } finally {
      plus.remove();
    }
  });

  it("clearsSpeechBubbleSelectionOnOutsidePointerDown keeps selection on detached retarget and tail hits", () => {
    for (const className of [
      "sidebar-bubble-retarget-hit",
      "sidebar-bubble-tail-hit",
      "sidebar-bubble-retarget-handle",
    ]) {
      const el = document.createElement("div");
      el.className = className;
      document.body.appendChild(el);
      try {
        expect(
          clearsSpeechBubbleSelectionOnOutsidePointerDown(el),
        ).toBe(false);
      } finally {
        el.remove();
      }
    }
  });

  it("clearsSpeechBubbleSelectionOnOutsidePointerDown clears on retarget candidate and plain div", () => {
    const candidate = document.createElement("div");
    candidate.className = "sidebar-bubble-retarget-candidate";
    document.body.appendChild(candidate);
    try {
      expect(
        clearsSpeechBubbleSelectionOnOutsidePointerDown(candidate),
      ).toBe(true);
    } finally {
      candidate.remove();
    }

    const plain = document.createElement("div");
    document.body.appendChild(plain);
    try {
      expect(clearsSpeechBubbleSelectionOnOutsidePointerDown(plain)).toBe(
        true,
      );
    } finally {
      plain.remove();
    }
  });

  it("selectsUnselectedBubble_neverSelectsOnDownOrNonLeft", () => {
    expect(
      selectsUnselectedBubble({
        phase: "down",
        button: 0,
        wasSelectedAtDown: false,
        region: "body",
        distancePx: 0,
      }),
    ).toBe(false);
    expect(
      selectsUnselectedBubble({
        phase: "up",
        button: 2,
        wasSelectedAtDown: false,
        region: "body",
        distancePx: 0,
      }),
    ).toBe(false);
  });

  it("selectsUnselectedBubble_selectsOnUpUnder3pxAndOnMoveAtOrAbove", () => {
    expect(
      selectsUnselectedBubble({
        phase: "up",
        button: 0,
        wasSelectedAtDown: false,
        region: "tail",
        distancePx: 2,
      }),
    ).toBe(true);
    expect(
      selectsUnselectedBubble({
        phase: "up",
        button: 0,
        wasSelectedAtDown: false,
        region: "text",
        distancePx: 3,
      }),
    ).toBe(false);
    expect(
      selectsUnselectedBubble({
        phase: "move",
        button: 0,
        wasSelectedAtDown: false,
        region: "edge",
        distancePx: 3,
      }),
    ).toBe(true);
    expect(
      selectsUnselectedBubble({
        phase: "move",
        button: 0,
        wasSelectedAtDown: true,
        region: "body",
        distancePx: 10,
      }),
    ).toBe(false);
  });

  it("normalizePointer uses 3px drag threshold", () => {
    expect(BUBBLE_MOVE_THRESHOLD_PX).toBe(3);
    expect(
      normalizePointer({
        distancePx: 2,
        clickCount: 1,
        region: "body",
      }),
    ).toBe("click");
    expect(
      normalizePointer({
        distancePx: 3,
        clickCount: 1,
        region: "body",
      }),
    ).toBe("drag");
    expect(
      normalizePointer({
        distancePx: 0,
        clickCount: 2,
        region: "collapseToggle",
      }),
    ).toBe("click");
    expect(
      normalizePointer({
        distancePx: 0,
        clickCount: 2,
        region: "text",
      }),
    ).toBe("doubleClick");
  });
});