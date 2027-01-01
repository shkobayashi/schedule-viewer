import { describe, expect, it } from "vitest";
import {
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
} from "./bubbles";
import {
  bubbleAnchorFraction,
  bubbleAnchorPointInViewport,
  bubbleAttachPointInViewport,
  bubbleRowViewportPlacement,
  estimateSidebarBubbleMeasuredHeight,
  layoutSidebarBubblePaint,
  bubbleSpeechBubbleAddOffer,
  layoutVisibleSidebarBubblePaints,
  pointerDeltaToUnscaled,
  sidebarBubbleCollapsedMarkerBox,
  sidebarBubbleLayoutEnvForVisibleRows,
  SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE,
  visibleRowRetargetCandidates,
} from "./bubbleLayout";
import { categoryCollapseKey, computeVisibleRows } from "../../row/model/rows";
import type {
  Category,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";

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

function taskInRow(id: string, y: number, name?: string) {
  const row = taskRow(id, y);
  if (row.type !== "task") throw new Error("task row expected");
  return name == null ? row.task : { ...row.task, name };
}

describe("bubbleLayout", () => {
  // feature: EDIT-24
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

  // feature: EDIT-24
  it("pointerDeltaToUnscaled_dividesByScale", () => {
    expect(pointerDeltaToUnscaled(20, 2)).toBe(10);
  });

  // feature: EDIT-24, VIEW-16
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

  // feature: EDIT-24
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

  // feature: EDIT-24
  it("bubbleRowViewportPlacement_keepsExactCullBoundariesVisible", () => {
    const base = {
      scrollY: 40,
      viewportHeight: 200,
      rowHeight: 26,
      hiddenIndexes: [] as number[],
      stickyDraws: [] as { index: number; top: number; clipTop: number; clipBottom: number }[],
    };

    expect(
      bubbleRowViewportPlacement({
        rows: [taskRow("bottom-edge", -12)],
        rowIndex: 0,
        ...base,
      }),
    ).toEqual({ rowViewportTop: -52 });

    expect(
      bubbleRowViewportPlacement({
        rows: [taskRow("below-bottom-edge", -13)],
        rowIndex: 0,
        ...base,
      }),
    ).toBeNull();

    expect(
      bubbleRowViewportPlacement({
        rows: [taskRow("top-edge", 266)],
        rowIndex: 0,
        ...base,
      }),
    ).toEqual({ rowViewportTop: 226 });

    expect(
      bubbleRowViewportPlacement({
        rows: [taskRow("above-top-edge", 267)],
        rowIndex: 0,
        ...base,
      }),
    ).toBeNull();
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

  // feature: EDIT-24
  it("layoutSidebarBubblePaint_defaultBubbleLeftGapFromChart_atScale1", () => {
    expectDefaultBubbleLeftGapFromChart(1);
  });

  // feature: EDIT-24
  it("layoutSidebarBubblePaint_defaultBubbleLeftGapFromChart_atScale2", () => {
    expectDefaultBubbleLeftGapFromChart(2);
  });

  // feature: EDIT-24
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

  // feature: EDIT-24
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

  // feature: EDIT-24
  it("layoutSidebarBubblePaint_rowAttachMatchesLegacyAnchor", () => {
    const rows = [taskRow("a", 40)];
    const rowViewportTop = 40;
    const rowHeight = 26;
    const sidebarWidth = 280;
    const scale = 1;
    const layoutParams = {
      rows,
      scrollY: 0,
      viewportHeight: 400,
      rowHeight,
      hiddenIndexes: [] as number[],
      stickyDraws: [],
      sidebarWidth,
      scale,
      measuredHeight: 40,
    };
    const base = {
      id: "b1",
      target: { kind: "row" as const, id: "a" },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: SPEECH_BUBBLE_DEFAULT_DY,
      width: SPEECH_BUBBLE_DEFAULT_WIDTH,
      text: "memo",
    };
    /** 旧 anchor と同じ取付。期待座標は行 y=40・高さ 26・左幅 280・倍率 1 から手計算。 */
    const cases = [
      {
        attach: { side: "right" as const, ratio: 0.5 },
        expected: { x: 0, y: rowViewportTop + 0.5 * rowHeight },
      },
      {
        attach: { side: "left" as const, ratio: 0.5 },
        expected: { x: -sidebarWidth * scale, y: rowViewportTop + 0.5 * rowHeight },
      },
      {
        attach: { side: "top" as const, ratio: 0.5 },
        expected: { x: -0.5 * sidebarWidth * scale, y: rowViewportTop },
      },
      {
        attach: { side: "bottom" as const, ratio: 0.5 },
        expected: { x: -0.5 * sidebarWidth * scale, y: rowViewportTop + rowHeight },
      },
      {
        attach: { side: "right" as const, ratio: 0 },
        expected: { x: 0, y: rowViewportTop },
      },
      {
        attach: { side: "right" as const, ratio: 1 },
        expected: { x: 0, y: rowViewportTop + rowHeight },
      },
      {
        attach: { side: "left" as const, ratio: 0 },
        expected: { x: -sidebarWidth * scale, y: rowViewportTop },
      },
      {
        attach: { side: "left" as const, ratio: 1 },
        expected: { x: -sidebarWidth * scale, y: rowViewportTop + rowHeight },
      },
    ] as const;
    for (const { attach, expected } of cases) {
      const layout = layoutSidebarBubblePaint({
        bubble: { ...base, attach },
        ...layoutParams,
      });
      expect(layout).not.toBeNull();
      expect(layout!.anchorPoint).toEqual(expected);
    }
  });

  // feature: EDIT-24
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

  // feature: EDIT-24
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

  // feature: EDIT-24
  it("visibleRowRetargetCandidates_omitsRowsHiddenByStickyIndexes", () => {
    const rows = [taskRow("visible", 40), taskRow("sticky-hidden", 72)];
    const candidates = visibleRowRetargetCandidates({
      rows,
      scrollY: 0,
      viewportHeight: 200,
      rowHeight: 26,
      hiddenIndexes: [1],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
    });
    expect(candidates.map((item) => item.target.id)).toEqual(["visible"]);
  });

  // feature: EDIT-24
  it("visibleRowRetargetCandidates_omitsRowsOutsideViewport", () => {
    const rows = [taskRow("visible", 40), taskRow("below-viewport", 500)];
    const candidates = visibleRowRetargetCandidates({
      rows,
      scrollY: 0,
      viewportHeight: 200,
      rowHeight: 26,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
    });
    expect(candidates.map((item) => item.target.id)).toEqual(["visible"]);
  });
});

const BUBBLE_ROW_TASK = "e1000001-0000-4000-8000-000000000001";
const BUBBLE_ROW_OTHER = "e1000001-0000-4000-8000-000000000002";
const BUBBLE_PARENT = "b1000001-0000-4000-8000-000000000001";
const BUBBLE_CHILD = "b1000002-0000-4000-8000-000000000002";

const bubbleLayoutFilters: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "",
  noteSearch: "",
};

function bubbleChainOnRow(
  taskId: string,
  rowY: number,
): { rows: VisibleRow[]; bubbles: SpeechBubble[] } {
  const rows = [taskRow(taskId, rowY)];
  const bubbles: SpeechBubble[] = [
    {
      id: BUBBLE_PARENT,
      target: { kind: "row", id: taskId },
      attach: { side: "right", ratio: 0.5 },
      dx: 12,
      dy: -40,
      width: 160,
      text: "親",
    },
    {
      id: BUBBLE_CHILD,
      target: { kind: "bubble", id: BUBBLE_PARENT },
      attach: { side: "top", ratio: 0.5 },
      dx: 8,
      dy: -16,
      width: 120,
      text: "子",
    },
  ];
  return { rows, bubbles };
}

describe("bubbleOnBubble layout", () => {
  // feature: EDIT-24
  it("bubbleOnBubble_childFollowsParent", () => {
    const { rows, bubbles } = bubbleChainOnRow(BUBBLE_ROW_TASK, 80);
    const envBefore = sidebarBubbleLayoutEnvForVisibleRows(rows, {
      scrollY: 0,
      viewportHeight: 400,
    });
    const envAfter = sidebarBubbleLayoutEnvForVisibleRows(rows, {
      scrollY: 60,
      viewportHeight: 400,
    });
    const before = layoutVisibleSidebarBubblePaints(bubbles, envBefore);
    const after = layoutVisibleSidebarBubblePaints(bubbles, envAfter);
    const parentShift =
      after.get(BUBBLE_PARENT)!.box.top - before.get(BUBBLE_PARENT)!.box.top;
    const childShift =
      after.get(BUBBLE_CHILD)!.box.top - before.get(BUBBLE_CHILD)!.box.top;
    expect(parentShift).not.toBe(0);
    expect(childShift).toBe(parentShift);
  });

  // feature: EDIT-24, SET-01
  it("bubbleOnBubble_childDxDyFromParentAttachUnscaled", () => {
    const childDx = 11;
    const childDy = -22;
    const { rows, bubbles } = bubbleChainOnRow(BUBBLE_ROW_TASK, 0);
    const child = bubbles.find((item) => item.id === BUBBLE_CHILD);
    if (child == null) throw new Error("child missing");
    child.dx = childDx;
    child.dy = childDy;
    for (const scale of [1, 2] as const) {
      const env = sidebarBubbleLayoutEnvForVisibleRows(rows, { scale });
      const paints = layoutVisibleSidebarBubblePaints(bubbles, env);
      const paintedChild = paints.get(BUBBLE_CHILD)!;
      expect(
        (paintedChild.box.left - paintedChild.anchorPoint.x) / scale,
      ).toBeCloseTo(childDx, 5);
      expect(
        (paintedChild.box.top - paintedChild.anchorPoint.y) / scale,
      ).toBeCloseTo(childDy, 5);
    }
  });

  // feature: EDIT-24, NAV-04
  it("bubbleOnBubble_childHiddenWhenParentCollapsed", () => {
    const { rows, bubbles } = bubbleChainOnRow(BUBBLE_ROW_TASK, 0);
    const env = sidebarBubbleLayoutEnvForVisibleRows(rows, {
      collapsedBubbleIds: new Set([BUBBLE_PARENT]),
    });
    const paints = layoutVisibleSidebarBubblePaints(bubbles, env);
    expect(paints.has(BUBBLE_PARENT)).toBe(true);
    expect(paints.has(BUBBLE_CHILD)).toBe(false);
    expect(bubbles).toHaveLength(2);
  });

  // feature: EDIT-24, FILTER
  it("bubbleOnBubble_childHiddenWhenParentRowFilteredOut", () => {
    const categories: Category[] = [
      {
        id: "cat-a",
        name: "A",
        groups: [
          {
            id: "grp-a",
            name: "G",
            tasks: [
              taskInRow(BUBBLE_ROW_TASK, 0, "Alpha"),
              taskInRow(BUBBLE_ROW_OTHER, 0, "Beta"),
            ],
          },
        ],
      },
    ];
    const rows = computeVisibleRows(
      categories,
      { ...bubbleLayoutFilters, search: "Beta" },
      new Set(),
      "2026-01-01",
      null,
    );
    const bubbles: SpeechBubble[] = [
      {
        id: BUBBLE_PARENT,
        target: { kind: "row", id: BUBBLE_ROW_TASK },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -40,
        width: 160,
        text: "親",
      },
      {
        id: BUBBLE_CHILD,
        target: { kind: "bubble", id: BUBBLE_PARENT },
        attach: { side: "left", ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 120,
        text: "子",
      },
    ];
    const env = sidebarBubbleLayoutEnvForVisibleRows(rows);
    const paints = layoutVisibleSidebarBubblePaints(bubbles, env);
    expect(paints.size).toBe(0);
    expect(bubbles).toHaveLength(2);
  });

  // feature: EDIT-24, NAV-04
  it("bubbleOnBubble_childHiddenWhenParentRowCollapsed", () => {
    const catVisible = "c1000001-0000-4000-8000-000000000001";
    const catCollapsed = "c1000001-0000-4000-8000-000000000002";
    const grpCollapsed = "d1000001-0000-4000-8000-000000000001";
    const categories: Category[] = [
      {
        id: catVisible,
        name: "見える",
        groups: [
          {
            id: "grp-visible",
            name: "G",
            tasks: [
              taskInRow(BUBBLE_ROW_TASK, 0, "表示"),
            ],
          },
        ],
      },
      {
        id: catCollapsed,
        name: "畳む",
        groups: [
          {
            id: grpCollapsed,
            name: "G",
            tasks: [
              taskInRow(BUBBLE_ROW_OTHER, 0, "隠れる"),
            ],
          },
        ],
      },
    ];
    const rows = computeVisibleRows(
      categories,
      bubbleLayoutFilters,
      new Set([categoryCollapseKey(catCollapsed)]),
      "2026-01-01",
      null,
    );
    expect(
      rows.some(
        (row) => row.type === "task" && row.task.id === BUBBLE_ROW_OTHER,
      ),
    ).toBe(false);
    const bubbles: SpeechBubble[] = [
      {
        id: BUBBLE_PARENT,
        target: { kind: "row", id: BUBBLE_ROW_OTHER },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -40,
        width: 160,
        text: "親",
      },
      {
        id: BUBBLE_CHILD,
        target: { kind: "bubble", id: BUBBLE_PARENT },
        attach: { side: "top", ratio: 0.5 },
        dx: 0,
        dy: -8,
        width: 120,
        text: "子",
      },
    ];
    const env = sidebarBubbleLayoutEnvForVisibleRows(rows, {
      hiddenIndexes: [],
      stickyDraws: [],
    });
    const paints = layoutVisibleSidebarBubblePaints(bubbles, env);
    expect(paints.size).toBe(0);
    expect(bubbles).toHaveLength(2);
  });

  // feature: EDIT-24
  it("bubbleOnBubble_bubblesHiddenOmitsChildPaint", () => {
    const { rows, bubbles } = bubbleChainOnRow(BUBBLE_ROW_TASK, 0);
    const env = sidebarBubbleLayoutEnvForVisibleRows(rows, { bubblesHidden: true });
    const paints = layoutVisibleSidebarBubblePaints(bubbles, env);
    expect(paints.size).toBe(0);
    expect(bubbles).toHaveLength(2);
  });

  it("bubbleSpeechBubbleAddOffer_collapsedIsRightHalf", () => {
    const bubbleId = "b1000001-0000-4000-8000-000000000001";
    const offer = bubbleSpeechBubbleAddOffer({
      bubbleId,
      collapsed: true,
      box: null,
      pointer: { x: 0, y: 0 },
    });
    expect(offer).not.toBeNull();
    if (offer == null) return;
    expect(offer.attach).toEqual({ side: "right", ratio: 0.5 });
    expect(offer.target).toEqual({ kind: "bubble", id: bubbleId });
  });

  it("bubbleSpeechBubbleAddOffer_expandedUsesNearestMidpoint", () => {
    const bubbleId = "b1000001-0000-4000-8000-000000000002";
    const box = { left: 0, top: 0, width: 100, height: 40 };
    const rightOffer = bubbleSpeechBubbleAddOffer({
      bubbleId,
      collapsed: false,
      box,
      pointer: { x: 100, y: 20 },
    });
    expect(rightOffer?.attach).toEqual({ side: "right", ratio: 0.5 });
    const topOffer = bubbleSpeechBubbleAddOffer({
      bubbleId,
      collapsed: false,
      box,
      pointer: { x: 50, y: 0 },
    });
    expect(topOffer?.attach).toEqual({ side: "top", ratio: 0.5 });
  });

  // feature: EDIT-24
  it("estimateSidebarBubbleMeasuredHeight_wrapsUsingToggleReservePad", () => {
    const wrapped = estimateSidebarBubbleMeasuredHeight("あ".repeat(11), 160, 1);
    expect(wrapped).toBe(8 + 2 * 12 * 1.35);
    const oneLine = estimateSidebarBubbleMeasuredHeight("吹き出し", 160, 1);
    expect(oneLine).toBe(Math.max(24, 8 + 12 * 1.35));
  });
});