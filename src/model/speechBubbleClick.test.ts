// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { speechBubbleClickDecision } from "./speechBubbleClick";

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

  it("speechBubbleClickDecision_doubleClickStartsEditOnEdge", () => {
    const edge = document.createElement("div");
    edge.className = "sidebar-bubble-edge-hit";
    expect(
      speechBubbleClickDecision({
        target: edge,
        clickCount: 2,
        linkMode: false,
      }),
    ).toBe("start-edit");
    expect(
      speechBubbleClickDecision({
        target: edge,
        clickCount: 2,
        linkMode: true,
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
});