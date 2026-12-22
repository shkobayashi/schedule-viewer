// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  speechBubbleClickDecision,
  speechBubbleClickTextRange,
} from "./speechBubbleClick";

describe("speechBubbleClickDecision", () => {
  it("speechBubbleClickDecision_clickSelectsWhenNotLinkMode", () => {
    expect(
      speechBubbleClickDecision({
        target: document.createElement("p"),
        clickCount: 1,
        linkMode: false,
      }),
    ).toBe("select");
  });

  it("speechBubbleClickDecision_doubleClickOnTailSelectsLikeClick", () => {
    const tailHit = document.createElement("div");
    tailHit.className = "sidebar-bubble-tail-hit";
    tailHit.setAttribute("data-bubble-id", "b1");
    for (const target of [tailHit]) {
      expect(
        speechBubbleClickDecision({
          target,
          clickCount: 2,
          linkMode: false,
        }),
      ).toBe("select");
      expect(
        speechBubbleClickDecision({
          target,
          clickCount: 2,
          linkMode: true,
        }),
      ).toBe("none");
    }
    const retargetHandle = document.createElement("div");
    retargetHandle.className = "sidebar-bubble-retarget-handle";
    retargetHandle.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: retargetHandle,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("select");
    expect(
      speechBubbleClickDecision({
        target: retargetHandle,
        clickCount: 2,
        linkMode: true,
      }),
    ).toBe("none");
  });

  it("speechBubbleClickDecision_doubleClickOutsideSelectsLikeClick", () => {
    const outside = document.createElement("p");
    expect(
      speechBubbleClickDecision({
        target: outside,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("select");
    expect(
      speechBubbleClickDecision({
        target: outside,
        clickCount: 2,
        linkMode: true,
      }),
    ).toBe("none");
  });

  it("speechBubbleClickDecision_fourthClickOnTailStartsEdit", () => {
    const tailHit = document.createElement("div");
    tailHit.className = "sidebar-bubble-tail-hit";
    tailHit.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: tailHit,
        clickCount: 4,
        linkMode: false,
      }),
    ).toBe("start-edit");
  });

  it("speechBubbleClickDecision_doubleClickOnEdgeSelectsLikeClick", () => {
    const edge = document.createElement("div");
    edge.className = "sidebar-bubble-edge-hit";
    edge.setAttribute("data-bubble-edge", "left");
    edge.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: edge,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("select");
    expect(
      speechBubbleClickDecision({
        target: edge,
        clickCount: 2,
        linkMode: true,
      }),
    ).toBe("none");
  });

  it("speechBubbleClickDecision_doubleClickOnCornerSelectsLikeClick", () => {
    const corner = document.createElement("div");
    corner.className = "sidebar-bubble-corner-hit";
    corner.setAttribute("data-bubble-corner", "top-right");
    corner.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: corner,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("select");
  });

  it("speechBubbleClickDecision_doubleClickOnTopEdgeStartsEdit", () => {
    const edge = document.createElement("div");
    edge.className = "sidebar-bubble-edge-hit";
    edge.setAttribute("data-bubble-edge", "top");
    edge.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: edge,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("start-edit");
  });

  it("speechBubbleClickDecision_linkModeClickDoesNothing", () => {
    expect(
      speechBubbleClickDecision({
        target: document.createElement("p"),
        clickCount: 1,
        linkMode: true,
      }),
    ).toBe("none");
  });

  it("speechBubbleClickDecision_tripleClickSelectsAll", () => {
    const edge = document.createElement("div");
    edge.className = "sidebar-bubble-edge-hit";
    edge.setAttribute("data-bubble-edge", "left");
    edge.setAttribute("data-bubble-id", "b1");
    const textarea = document.createElement("textarea");
    textarea.className = "sidebar-bubble-textarea";
    const textSpan = document.createElement("span");
    textSpan.className = "sidebar-bubble-text";
    for (const target of [edge, textarea, textSpan]) {
      expect(
        speechBubbleClickDecision({
          target,
          clickCount: 3,
          linkMode: false,
        }),
      ).toBe("select-all");
      expect(
        speechBubbleClickDecision({
          target,
          clickCount: 3,
          linkMode: true,
        }),
      ).toBe("select-all");
    }
    expect(
      speechBubbleClickDecision({
        target: edge,
        clickCount: 4,
        linkMode: false,
      }),
    ).toBe("start-edit");
    expect(
      speechBubbleClickDecision({
        target: textarea,
        clickCount: 4,
        linkMode: false,
      }),
    ).toBe("keep-native");
  });

  it("speechBubbleClickDecision_editDoubleClickKeepsNative", () => {
    const textarea = document.createElement("textarea");
    textarea.className = "sidebar-bubble-textarea";
    expect(
      speechBubbleClickDecision({
        target: textarea,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("keep-native");
    expect(
      speechBubbleClickDecision({
        target: textarea,
        clickCount: 2,
        linkMode: true,
      }),
    ).toBe("keep-native");
  });

  it("speechBubbleClickDecision_textSpanDoubleClickStartsEdit", () => {
    const bubble = document.createElement("div");
    bubble.className = "sidebar-bubble";
    bubble.setAttribute("data-bubble-id", "b1");
    const textSpan = document.createElement("span");
    textSpan.className = "sidebar-bubble-text";
    const textNode = document.createTextNode("hello");
    textSpan.appendChild(textNode);
    bubble.appendChild(textSpan);
    expect(
      speechBubbleClickDecision({
        target: textSpan,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("start-edit");
    expect(
      speechBubbleClickDecision({
        target: textNode,
        clickCount: 2,
        linkMode: true,
      }),
    ).toBe("start-edit");
  });

  it("speechBubbleClickTextRange_selectAll", () => {
    expect(speechBubbleClickTextRange("select-all", 12)).toEqual({
      start: 0,
      end: 12,
    });
  });
});