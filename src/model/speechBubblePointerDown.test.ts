// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { speechBubblePointerDownDecision } from "./speechBubblePointerDown";

const BUBBLE_ID = "b1";

function baseInput(
  overrides: Partial<Parameters<typeof speechBubblePointerDownDecision>[0]> = {},
) {
  return {
    target: null,
    button: 0,
    bubbleId: BUBBLE_ID,
    editingBubbleId: null,
    linkMode: false,
    canEditDocument: true,
    bubbleCollapsed: false,
    bubbleSelected: false,
    allowMove: true,
    allowResize: true,
    listener: "edge" as const,
    ...overrides,
  };
}

describe("speechBubblePointerDownDecision", () => {
  it("speechBubblePointerDownDecision_shellCapturesEdgeWithoutMove", () => {
    const box = document.createElement("div");
    box.className = "sidebar-bubble";
    box.setAttribute("data-bubble-id", BUBBLE_ID);
    document.body.appendChild(box);
    try {
      expect(
        speechBubblePointerDownDecision(
          baseInput({ target: box, bubbleSelected: false, listener: "shell" }),
        ),
      ).toEqual({ kind: "capture", region: "edge" });
    } finally {
      box.remove();
    }
  });

  it("speechBubblePointerDownDecision_selectedEdgeResizes", () => {
    const right = document.createElement("div");
    right.className = "sidebar-bubble-edge-hit";
    right.setAttribute("data-bubble-edge", "right");
    right.setAttribute("data-bubble-id", BUBBLE_ID);
    document.body.appendChild(right);
    try {
      expect(
        speechBubblePointerDownDecision(
          baseInput({ target: right, bubbleSelected: true }),
        ),
      ).toEqual({ kind: "resize", widthEdge: "right" });
    } finally {
      right.remove();
    }
  });

  it("speechBubblePointerDownDecision_unselectedEdgeMoves", () => {
    const right = document.createElement("div");
    right.className = "sidebar-bubble-edge-hit";
    right.setAttribute("data-bubble-edge", "right");
    right.setAttribute("data-bubble-id", BUBBLE_ID);
    document.body.appendChild(right);
    try {
      expect(
        speechBubblePointerDownDecision(
          baseInput({ target: right, bubbleSelected: false }),
        ),
      ).toEqual({ kind: "move", region: "edge" });
    } finally {
      right.remove();
    }
  });

  it("speechBubblePointerDownDecision_topEdgeMoves", () => {
    const top = document.createElement("div");
    top.className = "sidebar-bubble-edge-hit";
    top.setAttribute("data-bubble-edge", "top");
    top.setAttribute("data-bubble-id", BUBBLE_ID);
    document.body.appendChild(top);
    try {
      expect(
        speechBubblePointerDownDecision(
          baseInput({ target: top, bubbleSelected: true }),
        ),
      ).toEqual({ kind: "move", region: "body" });
    } finally {
      top.remove();
    }
  });

  it("speechBubblePointerDownDecision_linkModeBodyStillMoves", () => {
    const body = document.createElement("div");
    body.className = "sidebar-bubble-body";
    body.setAttribute("data-bubble-id", BUBBLE_ID);
    document.body.appendChild(body);
    try {
      expect(
        speechBubblePointerDownDecision(
          baseInput({ target: body, linkMode: true, listener: "body" }),
        ),
      ).toEqual({ kind: "move", region: "body" });
    } finally {
      body.remove();
    }
  });

  it("speechBubblePointerDownDecision_linkModeEdgeIgnores", () => {
    const top = document.createElement("div");
    top.className = "sidebar-bubble-edge-hit";
    top.setAttribute("data-bubble-edge", "top");
    top.setAttribute("data-bubble-id", BUBBLE_ID);
    document.body.appendChild(top);
    try {
      expect(
        speechBubblePointerDownDecision(
          baseInput({ target: top, linkMode: true, listener: "edge" }),
        ),
      ).toEqual({ kind: "ignore", stopPropagation: false });
    } finally {
      top.remove();
    }
  });
});