import { describe, expect, it } from "vitest";
import { speechBubbleCollapseToggleDecision } from "./speechBubbleCollapseToggle";

describe("speechBubbleCollapseToggleDecision", () => {
  it("speechBubbleCollapseToggleDecision_clickToggles", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "click",
        collapsed: false,
        stopCollapsedMarker: false,
      }),
    ).toEqual({ kind: "toggle", stopPropagation: true });
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "click",
        collapsed: true,
        stopCollapsedMarker: false,
      }),
    ).toEqual({ kind: "toggle", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_expandedPointerDownStops", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "pointerdown",
        collapsed: false,
        stopCollapsedMarker: false,
      }),
    ).toEqual({ kind: "stop", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_collapsedPointerDownStopsWhenHostStops", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "pointerdown",
        collapsed: true,
        stopCollapsedMarker: true,
      }),
    ).toEqual({ kind: "stop", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_collapsedPointerDownPassesWhenHostDoesNotStop", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "pointerdown",
        collapsed: true,
        stopCollapsedMarker: false,
      }),
    ).toEqual({ kind: "pass", stopPropagation: false });
  });

  it("speechBubbleCollapseToggleDecision_expandedDblclickStartsEdit", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "dblclick",
        collapsed: false,
        stopCollapsedMarker: false,
      }),
    ).toEqual({ kind: "start-edit", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_collapsedDblclickStopsWhenHostStops", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "dblclick",
        collapsed: true,
        stopCollapsedMarker: true,
      }),
    ).toEqual({ kind: "stop", stopPropagation: true });
  });

  it("speechBubbleCollapseToggleDecision_collapsedDblclickPassesWhenHostDoesNotStop", () => {
    expect(
      speechBubbleCollapseToggleDecision({
        phase: "dblclick",
        collapsed: true,
        stopCollapsedMarker: false,
      }),
    ).toEqual({ kind: "pass", stopPropagation: false });
  });
});