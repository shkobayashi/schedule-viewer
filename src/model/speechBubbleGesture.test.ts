// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  BUBBLE_MIN_WIDTH,
  BUBBLE_MOVE_THRESHOLD_PX,
  clearsSpeechBubbleSelectionOnOutsidePointerDown,
  hitTest,
  normalizePointer,
  resizeBubbleWidth,
  selectsUnselectedBubble,
  speechBubbleDragIsActive,
  speechBubbleEdgeHitInlineStyle,
  speechBubbleEditPointerAction,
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

  it("resizeBubbleWidth clamps at 72 and adjusts dx on left edge", () => {
    expect(BUBBLE_MIN_WIDTH).toBe(72);
    expect(
      resizeBubbleWidth({
        widthEdge: "right",
        startWidth: 160,
        startDx: 12,
        deltaXScreenPx: 10,
        scale: 1,
      }),
    ).toEqual({ width: 170, dx: 12 });
    expect(
      resizeBubbleWidth({
        widthEdge: "left",
        startWidth: 160,
        startDx: 12,
        deltaXScreenPx: 10,
        scale: 1,
      }),
    ).toEqual({ width: 150, dx: 22 });
    expect(
      resizeBubbleWidth({
        widthEdge: "left",
        startWidth: 160,
        startDx: 12,
        deltaXScreenPx: 200,
        scale: 1,
      }),
    ).toEqual({ width: 72, dx: 100 });
  });

  it("hitTest treats edge and corner hits with widthEdge or body", () => {
    const box = document.createElement("div");
    box.className = "sidebar-bubble";
    box.setAttribute("data-bubble-id", "b1");
    const right = document.createElement("div");
    right.className = "sidebar-bubble-edge-hit";
    right.setAttribute("data-bubble-edge", "right");
    right.setAttribute("data-bubble-id", "b1");
    const top = document.createElement("div");
    top.className = "sidebar-bubble-edge-hit";
    top.setAttribute("data-bubble-edge", "top");
    top.setAttribute("data-bubble-id", "b1");
    const corner = document.createElement("div");
    corner.className = "sidebar-bubble-corner-hit";
    corner.setAttribute("data-bubble-corner", "top-left");
    corner.setAttribute("data-bubble-id", "b1");
    box.append(right, top, corner);
    document.body.appendChild(box);
    try {
      expect(hitTest({ target: right })).toEqual({
        kind: "hit",
        bubbleId: "b1",
        region: "edge",
        widthEdge: "right",
      });
      expect(hitTest({ target: top })).toEqual({
        kind: "hit",
        bubbleId: "b1",
        region: "body",
      });
      expect(hitTest({ target: corner })).toEqual({
        kind: "hit",
        bubbleId: "b1",
        region: "edge",
        widthEdge: "left",
      });
    } finally {
      box.remove();
    }
  });

  it("speechBubbleEdgeHitInlineStyle uses scale1 offsets", () => {
    expect(speechBubbleEdgeHitInlineStyle("right", 1, 1).width).toBe("6px");
    expect(speechBubbleEdgeHitInlineStyle("right", 1, 1).right).toBe("-3.5px");
    expect(speechBubbleEdgeHitInlineStyle("top", 1, 1).cursor).toBe("grab");
  });

  it("speechBubbleDragIsActive separates move, width, retarget, and press", () => {
    expect(
      speechBubbleDragIsActive({
        gesture: "press",
        distancePx: 10,
        widthDragMoved: true,
        retargetActive: true,
      }),
    ).toBe(false);
    expect(
      speechBubbleDragIsActive({
        gesture: "move",
        distancePx: 2,
        widthDragMoved: false,
        retargetActive: false,
      }),
    ).toBe(false);
    expect(
      speechBubbleDragIsActive({
        gesture: "move",
        distancePx: 3,
        widthDragMoved: false,
        retargetActive: false,
      }),
    ).toBe(true);
    expect(
      speechBubbleDragIsActive({
        gesture: "width",
        distancePx: 0,
        widthDragMoved: true,
        retargetActive: false,
      }),
    ).toBe(true);
    expect(
      speechBubbleDragIsActive({
        gesture: "retarget",
        distancePx: 0,
        widthDragMoved: false,
        retargetActive: true,
      }),
    ).toBe(true);
  });

  it("speechBubbleEditPointerAction keeps the editing textarea, commits the edge, and ignores the toggle", () => {
    const editingId = "bubble-editing";
    const otherId = "bubble-other";
    const shell = document.createElement("div");
    shell.className = "sidebar-bubble";
    shell.setAttribute("data-bubble-id", editingId);
    const textarea = document.createElement("textarea");
    textarea.className = "sidebar-bubble-textarea";
    shell.appendChild(textarea);
    const edgeRight = document.createElement("div");
    edgeRight.className = "sidebar-bubble-edge-hit";
    edgeRight.setAttribute("data-bubble-edge", "right");
    edgeRight.setAttribute("data-bubble-id", editingId);
    shell.appendChild(edgeRight);
    const edgeTop = document.createElement("div");
    edgeTop.className = "sidebar-bubble-edge-hit";
    edgeTop.setAttribute("data-bubble-edge", "top");
    edgeTop.setAttribute("data-bubble-id", editingId);
    shell.appendChild(edgeTop);
    const otherShell = document.createElement("div");
    otherShell.className = "sidebar-bubble";
    otherShell.setAttribute("data-bubble-id", otherId);
    const otherBody = document.createElement("div");
    otherBody.className = "sidebar-bubble-body";
    otherShell.appendChild(otherBody);
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    toggle.setAttribute("data-bubble-id", otherId);
    document.body.append(shell, otherShell, toggle);
    try {
      expect(
        speechBubbleEditPointerAction({
          target: textarea,
          editingBubbleId: editingId,
        }),
      ).toBe("keep");
      const edgeRightEl = shell.querySelector(
        '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
      );
      expect(
        speechBubbleEditPointerAction({
          target: edgeRightEl,
          editingBubbleId: editingId,
        }),
      ).toBe("commit");
      expect(
        speechBubbleEditPointerAction({
          target: edgeTop,
          editingBubbleId: editingId,
        }),
      ).toBe("commit");
      expect(
        speechBubbleEditPointerAction({
          target: otherBody,
          editingBubbleId: editingId,
        }),
      ).toBe("commit");
      expect(
        speechBubbleEditPointerAction({
          target: toggle,
          editingBubbleId: editingId,
        }),
      ).toBe("ignore");
      expect(
        speechBubbleEditPointerAction({
          target: textarea,
          editingBubbleId: null,
        }),
      ).toBe("ignore");
    } finally {
      shell.remove();
      otherShell.remove();
      toggle.remove();
    }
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