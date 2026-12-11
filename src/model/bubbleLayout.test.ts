import { describe, expect, it } from "vitest";
import {
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
} from "./bubbles";
import { anchorToAttach } from "./bubbleAttach";
import {
  bubbleAnchorFraction,
  bubbleAnchorPointInViewport,
  bubbleAttachPointInViewport,
  bubbleRowViewportPlacement,
  layoutSidebarBubblePaint,
  pointerDeltaToUnscaled,
  sidebarBubbleCollapsedMarkerBox,
  SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE,
} from "./bubbleLayout";
import type { VisibleRow } from "./types";

const taskRow = (id: string, y: number): VisibleRow => ({
  type: "task",
  task: {
    id,
    name: id,
    start: "2026-01-01",
    end: "2026-01-02",
    assigneeIds: [],
    status: "notStarted",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  },
  y,
});

describe("bubbleLayout", () => {
  it("bubbleAnchorFraction_e_isRightEdgeCenter", () => {
    expect(bubbleAnchorFraction("e")).toEqual([1, 0.5]);
    const point = bubbleAnchorPointInViewport({
      rowViewportTop: 100,
      rowHeight: 26,
      sidebarWidth: 240,
      scale: 1,
      anchor: "e",
    });
    expect(point).toEqual({ x: 0, y: 113 });
  });

  it("pointerDeltaToUnscaled_dividesByScale", () => {
    expect(pointerDeltaToUnscaled(20, 2)).toBe(10);
  });

  it("sidebarBubbleCollapsedMarkerBox_placesLeftEdgeOnEastAnchor", () => {
    const anchor = { x: 0, y: 48 };
    const scale = 2;
    const box = sidebarBubbleCollapsedMarkerBox(anchor, scale);
    expect(box.width).toBe(SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE * scale);
    expect(box.height).toBe(SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE * scale);
    expect(box.left).toBe(anchor.x);
    expect(
      box.left - (anchor.x - (SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE / 2) * scale),
    ).toBe((SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE / 2) * scale);
  });

  it("bubbleRowViewportPlacement_returnsNullWhenRowIsOutsideCullWindow", () => {
    const rows = [taskRow("a", 500)];
    const placement = bubbleRowViewportPlacement({
      rows,
      rowIndex: 0,
      scrollY: 0,
      viewportHeight: 200,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
    });
    expect(placement).toBeNull();
  });

  function expectDefaultBubbleLeftGapFromChart(scale: number): void {
    const rows = [taskRow("a", 40)];
    const sidebarWidth = 280;
    const layout = layoutSidebarBubblePaint({
      bubble: {
        id: "b1",
        target: { kind: "row", id: "a" },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: SPEECH_BUBBLE_DEFAULT_WIDTH,
        text: "吹き出し",
      },
      rows,
      scrollY: 0,
      viewportHeight: 400,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth,
      scale,
      measuredHeight: 32 * scale,
    });
    expect(layout).not.toBeNull();
    expect(layout!.box.left).toBe(SPEECH_BUBBLE_DEFAULT_DX * scale);
    expect(layout!.box.width).toBe(SPEECH_BUBBLE_DEFAULT_WIDTH * scale);
  }

  it("layoutSidebarBubblePaint_defaultBubbleLeftGapFromChart_atScale1", () => {
    expectDefaultBubbleLeftGapFromChart(1);
  });

  it("layoutSidebarBubblePaint_defaultBubbleLeftGapFromChart_atScale2", () => {
    expectDefaultBubbleLeftGapFromChart(2);
  });

  it("layoutSidebarBubblePaint_scrollYMovesTopWithRow_notScrollX", () => {
    const rows = [taskRow("a", 120)];
    const base = layoutSidebarBubblePaint({
      bubble: {
        id: "b1",
        target: { kind: "row", id: "a" },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: SPEECH_BUBBLE_DEFAULT_WIDTH,
        text: "吹き出し",
      },
      rows,
      scrollY: 0,
      viewportHeight: 400,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
      measuredHeight: 32,
    });
    const scrolledY = layoutSidebarBubblePaint({
      bubble: {
        id: "b1",
        target: { kind: "row", id: "a" },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: SPEECH_BUBBLE_DEFAULT_WIDTH,
        text: "吹き出し",
      },
      rows,
      scrollY: 40,
      viewportHeight: 400,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
      measuredHeight: 32,
    });
    expect(base).not.toBeNull();
    expect(scrolledY).not.toBeNull();
    expect(scrolledY!.box.top - base!.box.top).toBe(-40);
    expect(scrolledY!.box.left).toBe(base!.box.left);
  });

  it("layoutSidebarBubblePaint_returnsNullWhenTargetRowAbsentFromVisibleRows", () => {
    const rows = [taskRow("visible", 0)];
    const layout = layoutSidebarBubblePaint({
      bubble: {
        id: "b1",
        target: { kind: "row", id: "hidden" },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: -40,
        width: SPEECH_BUBBLE_DEFAULT_WIDTH,
        text: "吹き出し",
      },
      rows,
      scrollY: 0,
      viewportHeight: 400,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
      measuredHeight: 32,
    });
    expect(layout).toBeNull();
  });

  it("layoutSidebarBubblePaint_returnsNullWhenRowCulled", () => {
    const rows = [taskRow("a", 500)];
    const layout = layoutSidebarBubblePaint({
      bubble: {
        id: "b1",
        target: { kind: "row", id: "a" },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: -40,
        width: SPEECH_BUBBLE_DEFAULT_WIDTH,
        text: "吹き出し",
      },
      rows,
      scrollY: 0,
      viewportHeight: 200,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
      measuredHeight: 32,
    });
    expect(layout).toBeNull();
  });

  it("layoutSidebarBubblePaint_rowAttachMatchesLegacyAnchor", () => {
    const rows = [taskRow("a", 40)];
    const base = {
      id: "b1",
      target: { kind: "row" as const, id: "a" },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: SPEECH_BUBBLE_DEFAULT_DY,
      width: SPEECH_BUBBLE_DEFAULT_WIDTH,
      text: "memo",
    };
    const legacyAnchors = ["e", "w", "n", "s", "ne", "se", "nw", "sw"] as const;
    for (const anchor of legacyAnchors) {
      const attach = anchorToAttach(anchor);
      const layout = layoutSidebarBubblePaint({
        bubble: { ...base, attach },
        rows,
        scrollY: 0,
        viewportHeight: 400,
        rowHeight: 26,
        hiddenIndexes: [],
        stickyDraws: [],
        sidebarWidth: 280,
        scale: 1,
        measuredHeight: 40,
      });
      expect(layout).not.toBeNull();
      const legacyPoint = bubbleAnchorPointInViewport({
        rowViewportTop: 40,
        rowHeight: 26,
        sidebarWidth: 280,
        scale: 1,
        anchor,
      });
      expect(layout!.anchorPoint).toEqual(legacyPoint);
    }
  });

  it("layoutSidebarBubblePaint_usesRatioAlongRightSide", () => {
    const rows = [taskRow("a", 40)];
    const common = {
      id: "b1",
      target: { kind: "row" as const, id: "a" },
      dx: 0,
      dy: 0,
      width: 100,
      text: "memo",
    };
    const top = layoutSidebarBubblePaint({
      bubble: { ...common, attach: { side: "right" as const, ratio: 0 } },
      rows,
      scrollY: 0,
      viewportHeight: 400,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
      measuredHeight: 32,
    });
    const bottom = layoutSidebarBubblePaint({
      bubble: { ...common, attach: { side: "right" as const, ratio: 1 } },
      rows,
      scrollY: 0,
      viewportHeight: 400,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
      measuredHeight: 32,
    });
    expect(top!.anchorPoint.y).toBe(40);
    expect(bottom!.anchorPoint.y).toBe(66);
    expect(top!.anchorPoint.x).toBe(bottom!.anchorPoint.x);
    expect(bubbleAttachPointInViewport({
      rowViewportTop: 40,
      rowHeight: 26,
      sidebarWidth: 200,
      scale: 1,
      attach: { side: "right", ratio: 0.25 },
    }).y).toBe(46.5);
  });

  it("bubbleRowViewportPlacement_usesStickyTopInsteadOfScrollOffset", () => {
    const rows = [taskRow("a", 500)];
    const placement = bubbleRowViewportPlacement({
      rows,
      rowIndex: 0,
      scrollY: 480,
      viewportHeight: 200,
      rowHeight: 26,
      hiddenIndexes: [0],
      stickyDraws: [
        { index: 0, top: 12, clipTop: 0, clipBottom: 26 },
      ],
    });
    expect(placement).toEqual({ rowViewportTop: 12 });
  });
});