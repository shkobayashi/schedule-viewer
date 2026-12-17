import { describe, expect, it } from "vitest";
import { buildTimelineTaskAnchors } from "./timelineLiveAnchors";
import { parseDate } from "./dates";
import {
  buildChartBubbleRetargetContext,
  chartBarRetargetCandidates,
  chartLinkRetargetCandidates,
  chartRetargetAnchorPointForCandidate,
} from "./chartBubbleRetarget";
import { speechBubbleDxDyPreservingBoxScreenPosition } from "./bubbleLayout";
import type { BubbleSnapAnchor } from "./bubbleSnapAnchor";
import type { SidebarBubblePaintLayout } from "./bubbleLayout";
import type { SpeechBubble } from "./types";
import { chartBarBubbleLayoutEnvFromTimeline } from "./chartBarBubbleLayout";
import type { TimelineLinkPolyline } from "./timelineLinkPolylines";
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