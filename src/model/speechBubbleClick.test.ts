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
    const tail = document.createElement("div");
    tail.className = "sidebar-bubble-tail-hit";
    tail.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: tail,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("select");
    expect(
      speechBubbleClickDecision({
        target: tail,
        clickCount: 2,
        linkMode: true,
      }),
    ).toBe("none");
  });

  it("speechBubbleClickDecision_doubleClickOnRetargetHandleSelectsLikeClick", () => {
    const handle = document.createElement("div");
    handle.className = "sidebar-bubble-retarget-handle";
    handle.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: handle,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("select");
    expect(
      speechBubbleClickDecision({
        target: handle,
        clickCount: 2,
        linkMode: true,
      }),
    ).toBe("none");
  });

  it("speechBubbleClickDecision_doubleClickOutsideSelectsLikeClick", () => {
    const outside = document.createElement("div");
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

  it("speechBubbleClickDecision_quadrupleClickOnTailStartsEdit", () => {
    const tail = document.createElement("div");
    tail.className = "sidebar-bubble-tail-hit";
    tail.setAttribute("data-bubble-id", "b1");
    expect(
      speechBubbleClickDecision({
        target: tail,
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
    const textSpan = document.createElement("span");
    textSpan.className = "sidebar-bubble-text";
    textSpan.setAttribute("data-bubble-id", "b1");
    const textNode = document.createTextNode("hello");
    textSpan.appendChild(textNode);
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