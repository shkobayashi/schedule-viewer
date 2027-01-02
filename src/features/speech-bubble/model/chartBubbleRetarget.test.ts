import { describe, expect, it } from "vitest";
import { buildTimelineTaskAnchors } from "../../bar/model/timelineLiveAnchors";
import { parseDate } from "../../../shared/date/dates";
import {
  buildChartBubbleRetargetContext,
  chartBarRetargetCandidates,
  chartLinkRetargetCandidates,
  chartRetargetAnchorPointForCandidate,
  chartRetargetCommitFromCandidate,
  resolveChartRetargetSnapHighlight,
} from "./chartBubbleRetarget";
import {
  bubbleAttachPointOnBox,
  speechBubbleDxDyPreservingBoxScreenPosition,
} from "./bubbleLayout";
import type { BubbleSnapAnchor } from "./bubbleSnapAnchor";
import type { SidebarBubblePaintLayout } from "./bubbleLayout";
import type { SpeechBubble } from "../../../core/schedule/types";
import { chartBarBubbleLayoutEnvFromTimeline } from "./chartBarBubbleLayout";
import type { TimelineLinkPolyline } from "../../dependency-line/model/timelineLinkPolylines";
import {
  CHART_LINK_TASK_A,
  CHART_LINK_TASK_B,
  CHART_LINK_TASK_C,
} from "../test/chartLinkBubblesAppHarness";

const TASK_A = CHART_LINK_TASK_A;
const TASK_B = CHART_LINK_TASK_B;
const TASK_C = CHART_LINK_TASK_C;

function playgroundRows() {
  return [
    {
      type: "task" as const,
      y: 0,
      task: {
        id: TASK_A,
        name: "設計",
        start: "2026-04-01",
        end: "2026-04-05",
        assigneeIds: [],
        status: "not-started" as const,
        progress: 0,
        confidence: "committed" as const,
        predecessors: [],
        milestoneId: null,
      },
    },
    {
      type: "task" as const,
      y: 32,
      task: {
        id: TASK_B,
        name: "実装",
        start: "2026-04-06",
        end: "2026-04-12",
        assigneeIds: [],
        status: "not-started" as const,
        progress: 0,
        confidence: "committed" as const,
        predecessors: [TASK_A],
        milestoneId: null,
      },
    },
    {
      type: "task" as const,
      y: 64,
      task: {
        id: TASK_C,
        name: "検証",
        start: "2026-04-02",
        end: "2026-04-04",
        assigneeIds: [],
        status: "not-started" as const,
        progress: 0,
        confidence: "committed" as const,
        predecessors: [],
        milestoneId: null,
      },
    },
  ];
}

function linkPolylines(): TimelineLinkPolyline[] {
  return [
    {
      fromId: TASK_A,
      toId: TASK_B,
      kind: "predecessor",
      broken: false,
      points: [100, 20, 200, 20],
    },
    {
      fromId: TASK_A,
      toId: TASK_C,
      kind: "connection",
      broken: false,
      points: [10, 40, 100, 200, 50, 140, 20, 10],
    },
  ];
}

describe("chartBubbleRetarget", () => {
  // feature: EDIT-24
  it("chartConnectionChrome_retargetDrag_showsTwentyTwoCandidatesAtLiteralPixels", () => {
    const rows = playgroundRows();
    const timelineStart = parseDate("2026-03-26");
    const pxPerDay = 22;
    const dateToX = (d: Date) =>
      Math.round(
        (d.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24),
      ) * pxPerDay;
    const liveAnchors = buildTimelineTaskAnchors({
      visibleRows: rows,
      scrollY: 0,
      rowHeight: 32,
      barHeight: 14,
      pxPerDay,
      dateToX,
    });
    const polylines = linkPolylines();
    const context = buildChartBubbleRetargetContext({
      bubbles: [],
      rows,
      scrollX: 0,
      scrollY: 0,
      viewportWidth: 800,
      viewportHeight: 400,
      rowHeight: 32,
      barHeight: 14,
      hiddenIndexes: [],
      stickyDraws: [],
      scale: 1,
      liveAnchors,
      linkPolylines: polylines,
      milestones: [],
      bandLayout: {
        blocks: [],
        totalHeight: 0,
        centerYById: new Map(),
        displayLabels: new Map(),
      },
      bandVisible: false,
      origin: timelineStart,
      pxPerDay,
      diamondSize: 12,
      collapsedBubbleIds: new Set(),
      bubblesHidden: false,
    });
    expect(context.bodyStaticCandidates.length).toBe(22);
    const barEnv = chartBarBubbleLayoutEnvFromTimeline({
      rows,
      scrollX: 0,
      scrollY: 0,
      viewportWidth: 800,
      viewportHeight: 400,
      rowHeight: 32,
      barHeight: 14,
      hiddenIndexes: [],
      stickyDraws: [],
      scale: 1,
      liveAnchors,
      measuredHeightFor: () => 32,
    });
    expect(chartBarRetargetCandidates(barEnv).length).toBe(12);
    expect(chartLinkRetargetCandidates(polylines, 0, 800).length).toBe(10);
  });

  const rowAttach = { side: "right" as const, ratio: 0.5 };
  const sharedBox = { left: 100, top: 40, width: 80, height: 40 };
  const noopMatch = () => false;

  function paintForParent(): Map<string, SidebarBubblePaintLayout> {
    const bubble: SpeechBubble = {
      id: "parent",
      target: { kind: "bubble", id: "other" },
      attach: rowAttach,
      dx: 0,
      dy: 0,
      width: 120,
      text: "",
    };
    return new Map([
      [
        "parent",
        {
          bubble,
          box: sharedBox,
          anchorPoint: { x: 180, y: 60 },
          tailEnd: { x: 180, y: 60 },
        },
      ],
    ]);
  }

  function bubbleRetargetAnchor(): BubbleSnapAnchor {
    return {
      key: "bubble-parent-right",
      x: 10,
      y: 20,
      target: { kind: "bubble", id: "parent" },
      attach: rowAttach,
      dataset: {
        "data-retarget-bubble-id": "parent",
        "data-retarget-side": "right",
      },
      matches: noopMatch,
      cycleBubbleId: "parent",
    };
  }

  function rowRetargetAnchor(): BubbleSnapAnchor {
    return {
      key: "row-task-a",
      x: 30,
      y: 40,
      target: { kind: "row", id: "task-a" },
      attach: rowAttach,
      dataset: { "data-retarget-row-id": "task-a" },
      matches: noopMatch,
      cycleBubbleId: null,
    };
  }

  // feature: EDIT-24
  it("chartRetargetCommit_movedBubbleBox_usesNewBoxForDxDy", () => {
    const point = chartRetargetAnchorPointForCandidate(
      bubbleRetargetAnchor(),
      paintForParent(),
    );
    expect(point).toEqual({ x: 180, y: 60 });
    const { dx, dy } = speechBubbleDxDyPreservingBoxScreenPosition({
      boxLeft: 200,
      boxTop: 100,
      newAnchorPoint: point!,
      scale: 1,
    });
    expect(dx).toBe(20);
    expect(dy).toBe(40);
  });

  // feature: EDIT-24
  it("chartRetargetCommit_missingBubbleBox_returnsNull", () => {
    const point = chartRetargetAnchorPointForCandidate(
      bubbleRetargetAnchor(),
      new Map(),
    );
    expect(point).toBeNull();
  });

  // feature: EDIT-24
  it("chartRetargetCommit_chartRow_addsBandOffsetWithoutRowArray", () => {
    const point = chartRetargetAnchorPointForCandidate(
      rowRetargetAnchor(),
      new Map(),
      56,
    );
    expect(point).toEqual({ x: 30, y: 96 });
  });

  // feature: EDIT-24
  it("chartRetargetHighlight_exactTie_prefersBubbleOverBarAndRowOverLink", () => {
    const dragging: SpeechBubble = {
      id: "drag",
      target: { kind: "bar", id: "task-other" },
      attach: { side: "left", ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 120,
      text: "ドラッグ",
    };
    const bubbles: SpeechBubble[] = [dragging];
    const bubbleAttach = { side: "right" as const, ratio: 0.5 };
    const barAttach = { side: "right" as const, ratio: 0.5 };
    const rowAttachBubbleOverBar = { side: "right" as const, ratio: 0.5 };

    const bubbleCandidate: BubbleSnapAnchor = {
      key: "bubble-parent-right",
      x: 100,
      y: 100,
      target: { kind: "bubble", id: "parent" },
      attach: bubbleAttach,
      dataset: {
        "data-retarget-bubble-id": "parent",
        "data-retarget-side": "right",
      },
      matches: (bubble) =>
        bubble.target.kind === "bubble" &&
        bubble.target.id === "parent" &&
        bubble.attach.side === "right" &&
        bubble.attach.ratio === 0.5,
      cycleBubbleId: "parent",
    };
    const barCandidate: BubbleSnapAnchor = {
      key: "bar-task-b-right",
      x: 100,
      y: 100,
      target: { kind: "bar", id: "task-b" },
      attach: barAttach,
      dataset: {
        "data-retarget-task-id": "task-b",
        "data-retarget-side": "right",
      },
      matches: (bubble) =>
        bubble.target.kind === "bar" &&
        bubble.target.id === "task-b" &&
        bubble.attach.side === "right" &&
        bubble.attach.ratio === 0.5,
      cycleBubbleId: null,
    };
    const snapBubbleOverBar = resolveChartRetargetSnapHighlight(
      { x: 100, y: 100 },
      [barCandidate],
      [bubbleCandidate],
      [],
      dragging,
      bubbles,
      1,
      0,
    );
    expect(snapBubbleOverBar?.key).toBe("bubble-parent-right");
    const commitBubbleOverBar =
      chartRetargetCommitFromCandidate(snapBubbleOverBar!);
    expect(commitBubbleOverBar).toEqual({
      target: { kind: "bubble", id: "parent" },
      attach: bubbleAttach,
    });

    const rowCandidate: BubbleSnapAnchor = {
      key: "row-task-a",
      x: 40,
      y: 50,
      target: { kind: "row", id: "task-a" },
      attach: rowAttachBubbleOverBar,
      dataset: { "data-retarget-row-id": "task-a" },
      matches: (bubble) =>
        bubble.target.kind === "row" &&
        bubble.target.id === "task-a" &&
        bubble.attach.side === "right" &&
        bubble.attach.ratio === 0.5,
      cycleBubbleId: null,
    };
    const linkCandidate: BubbleSnapAnchor = {
      key: "link-predecessor-a-b-0.5",
      x: 40,
      y: 50,
      target: { kind: "predecessor", id: "b", peer: "a" },
      attach: rowAttachBubbleOverBar,
      dataset: {},
      matches: (bubble) =>
        bubble.target.kind === "predecessor" &&
        bubble.target.id === "b" &&
        bubble.target.peer === "a" &&
        bubble.attach.ratio === 0.5,
      cycleBubbleId: null,
    };
    const snapRowOverLink = resolveChartRetargetSnapHighlight(
      { x: 40, y: 50 },
      [linkCandidate],
      [],
      [rowCandidate],
      dragging,
      bubbles,
      1,
      0,
    );
    expect(snapRowOverLink?.key).toBe("row-task-a");
    const commitRowOverLink = chartRetargetCommitFromCandidate(snapRowOverLink!);
    expect(commitRowOverLink).toEqual({
      target: { kind: "row", id: "task-a" },
      attach: rowAttachBubbleOverBar,
    });
  });

  // feature: EDIT-24
  // spec: EDIT-24-RET-MISS
  it("chartRetargetCommit_sidebarRowGone_returnsNull", () => {
    const otherRow: BubbleSnapAnchor = {
      key: "row-other",
      x: 0,
      y: 0,
      target: { kind: "row", id: "other" },
      attach: rowAttach,
      dataset: { "data-retarget-row-id": "other" },
      matches: noopMatch,
      cycleBubbleId: null,
    };
    const point = chartRetargetAnchorPointForCandidate(
      rowRetargetAnchor(),
      new Map(),
      0,
      [otherRow],
    );
    expect(point).toBeNull();
  });

  const MEASURED_BAR_BUBBLE_ID = "bar-bubble-measured";

  function barBubbleForMeasuredHeight(): SpeechBubble {
    return {
      id: MEASURED_BAR_BUBBLE_ID,
      target: { kind: "bar", id: TASK_A },
      attach: { side: "right", ratio: 0.5 },
      dx: 12,
      dy: -40,
      width: 160,
      text: "付け先",
    };
  }

  function contextForBarBubbleHeight(
    scale: number,
    measuredHeight: number | undefined,
  ) {
    const rows = playgroundRows();
    const timelineStart = parseDate("2026-03-26");
    const pxPerDay = 22;
    const dateToX = (d: Date) =>
      Math.round(
        (d.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24),
      ) * pxPerDay;
    const liveAnchors = buildTimelineTaskAnchors({
      visibleRows: rows,
      scrollY: 0,
      rowHeight: 32,
      barHeight: 14,
      pxPerDay,
      dateToX,
    });
    return buildChartBubbleRetargetContext({
      bubbles: [barBubbleForMeasuredHeight()],
      rows,
      scrollX: 0,
      scrollY: 0,
      viewportWidth: 800,
      viewportHeight: 400,
      rowHeight: 32,
      barHeight: 14,
      hiddenIndexes: [],
      stickyDraws: [],
      scale,
      liveAnchors,
      linkPolylines: [],
      milestones: [],
      bandLayout: {
        blocks: [],
        totalHeight: 0,
        centerYById: new Map(),
        displayLabels: new Map(),
      },
      bandVisible: false,
      origin: timelineStart,
      pxPerDay,
      diamondSize: 12,
      collapsedBubbleIds: new Set(),
      bubblesHidden: false,
      bubbleMeasuredHeights:
        measuredHeight == null
          ? undefined
          : new Map([[MEASURED_BAR_BUBBLE_ID, measuredHeight]]),
    });
  }

  function expectMeasuredBoxAnchors(
    scale: number,
    measuredHeight: number | undefined,
    expectedHeight: number,
  ) {
    const context = contextForBarBubbleHeight(scale, measuredHeight);
    const layout = context.allChartPaints.get(MEASURED_BAR_BUBBLE_ID);
    expect(layout).toBeDefined();
    expect(layout!.box.height).toBe(expectedHeight);
    expect(layout!.box.width).toBe(160 * scale);
    const bottom = bubbleAttachPointOnBox(layout!.box, {
      side: "bottom",
      ratio: 0.5,
    });
    const right = bubbleAttachPointOnBox(layout!.box, {
      side: "right",
      ratio: 0.5,
    });
    expect(bottom).toEqual({
      x: layout!.box.left + layout!.box.width / 2,
      y: layout!.box.top + expectedHeight,
    });
    expect(right).toEqual({
      x: layout!.box.left + layout!.box.width,
      y: layout!.box.top + expectedHeight / 2,
    });
    const bottomAnchor: BubbleSnapAnchor = {
      key: `bubble-${MEASURED_BAR_BUBBLE_ID}-bottom`,
      x: bottom.x,
      y: bottom.y,
      target: { kind: "bubble", id: MEASURED_BAR_BUBBLE_ID },
      attach: { side: "bottom", ratio: 0.5 },
      dataset: {
        "data-retarget-bubble-id": MEASURED_BAR_BUBBLE_ID,
        "data-retarget-side": "bottom",
      },
      matches: noopMatch,
      cycleBubbleId: MEASURED_BAR_BUBBLE_ID,
    };
    expect(
      chartRetargetAnchorPointForCandidate(
        bottomAnchor,
        context.allChartPaints,
      ),
    ).toEqual(bottom);
    const rightAnchor: BubbleSnapAnchor = {
      ...bottomAnchor,
      key: `bubble-${MEASURED_BAR_BUBBLE_ID}-right`,
      x: right.x,
      y: right.y,
      attach: { side: "right", ratio: 0.5 },
      dataset: {
        "data-retarget-bubble-id": MEASURED_BAR_BUBBLE_ID,
        "data-retarget-side": "right",
      },
    };
    expect(
      chartRetargetAnchorPointForCandidate(rightAnchor, context.allChartPaints),
    ).toEqual(right);
  }

  // feature: EDIT-24
  it("chartRetargetPaint_oneLineMeasuredHeight_placesBottomAndRightAtScale1", () => {
    expectMeasuredBoxAnchors(1, 24, 24);
  });

  // feature: EDIT-24
  it("chartRetargetPaint_multilineMeasuredHeight_placesBottomAndRightAtScale1", () => {
    expectMeasuredBoxAnchors(1, 40, 40);
  });

  // feature: EDIT-24
  it("chartRetargetPaint_oneLineMeasuredHeight_placesBottomAndRightAtScale2", () => {
    expectMeasuredBoxAnchors(2, 48, 48);
  });

  // feature: EDIT-24
  it("chartRetargetPaint_multilineMeasuredHeight_placesBottomAndRightAtScale2", () => {
    expectMeasuredBoxAnchors(2, 80, 80);
  });

  // feature: EDIT-24
  it("chartRetargetPaint_unmeasuredHeight_usesDrawingFallback", () => {
    expectMeasuredBoxAnchors(1, undefined, 24);
    expectMeasuredBoxAnchors(2, undefined, 48);
  });
});