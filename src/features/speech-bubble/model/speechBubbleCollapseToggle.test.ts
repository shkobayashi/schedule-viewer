import { describe, expect, it } from "vitest";
import { speechBubbleCollapseToggleDecision } from "./speechBubbleCollapseToggle";

describe("speechBubbleCollapseToggleDecision", () => {
  it("speechBubbleCollapseToggleDecision_clickWithin2pxToggles", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "click",
        collapsed: false,
        distancePx: 2,
      }),
    ).toEqual({ kind: "toggle", stopPropagation: true });
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "click",
        collapsed: true,
        distancePx: 2,
      }),
    ).toEqual({ kind: "toggle", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_clickAt3pxStops", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "click",
        collapsed: false,
        distancePx: 3,
      }),
    ).toEqual({ kind: "stop", stopPropagation: true });
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "click",
        collapsed: false,
        distancePx: 4,
      }),
    ).toEqual({ kind: "stop", stopPropagation: true });
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "click",
        collapsed: true,
        distancePx: 0,
      }),
    ).toEqual({ kind: "toggle", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_pointerDownStopsExpandedAndCollapsed", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "pointerdown",
        collapsed: false,
        distancePx: 0,
      }),
    ).toEqual({ kind: "stop", stopPropagation: true });
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "pointerdown",
        collapsed: true,
        distancePx: 0,
      }),
    ).toEqual({ kind: "stop", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_dblclickStopsExpandedAndCollapsed", () => {
    const expanded = speechBubbleCollapseToggleDecision({
      phase: "dblclick",
      collapsed: false,
      distancePx: 0,
    });
    expect(expanded).toEqual({ kind: "stop", stopPropagation: true });
    expect(expanded).not.toEqual({ kind: "start-edit", stopPropagation: true });

    const collapsed = speechBubbleCollapseToggleDecision({
      phase: "dblclick",
      collapsed: true,
      distancePx: 0,
    });
    expect(collapsed).toEqual({ kind: "stop", stopPropagation: true });
    expect(collapsed).not.toEqual({ kind: "start-edit", stopPropagation: true });
  });
});