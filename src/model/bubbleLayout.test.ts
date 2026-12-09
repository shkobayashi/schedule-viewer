import { describe, expect, it } from "vitest";
import {
  SIDEBAR_COLUMN_RESIZER_WIDTH_PX,
  speechBubbleDefaultDxForEastAnchorInsideSidebar,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
} from "./bubbles";
import {
  bubbleAnchorFraction,
  bubbleAnchorPointInViewport,
  bubbleRowViewportPlacement,
  layoutSidebarBubblePaint,
  pointerDeltaToUnscaled,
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
    expect(point).toEqual({ x: 240, y: 113 });
  });

  it("pointerDeltaToUnscaled_dividesByScale", () => {
    expect(pointerDeltaToUnscaled(20, 2)).toBe(10);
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

  it("layoutSidebarBubblePaint_defaultDxKeepsBubbleCenterInsideSidebar", () => {
    const rows = [taskRow("a", 40)];
    const sidebarWidth = 280;
    const dx = speechBubbleDefaultDxForEastAnchorInsideSidebar();
    const layout = layoutSidebarBubblePaint({
      bubble: {
        id: "b1",
        target: { kind: "row", id: "a" },
        anchor: "e",
        dx,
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
      scale: 1,
      measuredHeight: 32,
    });
    expect(layout).not.toBeNull();
    const box = layout!.box;
    const boxRight = box.left + box.width;
    expect(boxRight).toBeLessThanOrEqual(
      sidebarWidth - SIDEBAR_COLUMN_RESIZER_WIDTH_PX,
    );
    expect(box.left).toBeGreaterThanOrEqual(0);
    const centerX = box.left + box.width / 2;
    expect(centerX).toBeLessThanOrEqual(sidebarWidth);
    expect(centerX).toBeGreaterThan(0);
  });

  it.each([2, 0.5] as const)(
    "layoutSidebarBubblePaint_defaultDxRespectsScaledSidebarWidth_atScale%i",
    (scale) => {
      const rows = [taskRow("a", 40)];
      const sidebarWidth = 260;
      const dx = speechBubbleDefaultDxForEastAnchorInsideSidebar();
      const layout = layoutSidebarBubblePaint({
        bubble: {
          id: "b1",
          target: { kind: "row", id: "a" },
          anchor: "e",
          dx,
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
      const box = layout!.box;
      const listWidthOnScreen = sidebarWidth * scale;
      const boxRight = box.left + box.width;
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(boxRight).toBeLessThanOrEqual(
        listWidthOnScreen - SIDEBAR_COLUMN_RESIZER_WIDTH_PX,
      );
    },
  );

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