import { describe, expect, it } from "vitest";
import { buildTimelineTaskAnchors } from "../../../model/timelineLiveAnchors";
import { parseDate } from "../../../model/dates";
import {
  buildChartBubbleRetargetContext,
  chartBarRetargetCandidates,
  chartLinkRetargetCandidates,
  chartRetargetAnchorPointForCandidate,
  chartRetargetCommitFromCandidate,
  resolveChartRetargetSnapHighlight,
} from "./chartBubbleRetarget";
import { speechBubbleDxDyPreservingBoxScreenPosition } from "./bubbleLayout";
import type { BubbleSnapAnchor } from "./bubbleSnapAnchor";
import type { SidebarBubblePaintLayout } from "./bubbleLayout";
import type { SpeechBubble } from "../../../model/types";
import { chartBarBubbleLayoutEnvFromTimeline } from "./chartBarBubbleLayout";
import { predecessorSnapAnchors } from "./chartLinkBubbleLayout";
import type { TimelineLinkPolyline } from "../../../model/timelineLinkPolylines";
import {
  CHART_LINK_TASK_A,
  CHART_LINK_TASK_B,
  CHART_LINK_TASK_C,
} from "../../../test/chartLinkBubblesAppHarness";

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
  it("predecessorSnapAnchors_includesBrokenLine", () => {
    const polyline: TimelineLinkPolyline = {
      fromId: TASK_A,
      toId: TASK_B,
      kind: "predecessor",
      broken: true,
      points: [0, 0, 100, 0],
    };
    const anchors = predecessorSnapAnchors(polyline, 0, 200);
    expect(anchors).toHaveLength(5);
    const ratios = ["0", "0.25", "0.5", "0.75", "1"];
    const xs = [0, 25, 50, 75, 100];
    for (let i = 0; i < 5; i++) {
      expect(anchors[i].dataset["data-retarget-ratio"]).toBe(ratios[i]);
      expect(anchors[i].target).toEqual({
        kind: "predecessor",
        id: TASK_B,
        peer: TASK_A,
      });
      expect(anchors[i].attach.side).toBe("right");
      expect(anchors[i].x).toBe(xs[i]);
      expect(anchors[i].y).toBe(0);
    }
  });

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
      pxPerDay,
      dateToX,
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

  it("chartRetargetCommit_missingBubbleBox_returnsNull", () => {
    const point = chartRetargetAnchorPointForCandidate(
      bubbleRetargetAnchor(),
      new Map(),
    );
    expect(point).toBeNull();
  });

  it("chartRetargetCommit_chartRow_addsBandOffsetWithoutRowArray", () => {
    const point = chartRetargetAnchorPointForCandidate(
      rowRetargetAnchor(),
      new Map(),
      56,
    );
    expect(point).toEqual({ x: 30, y: 96 });
  });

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
});