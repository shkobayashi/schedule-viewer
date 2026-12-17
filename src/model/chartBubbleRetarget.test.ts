import { describe, expect, it } from "vitest";
import { buildTimelineTaskAnchors } from "./timelineLiveAnchors";
import { parseDate } from "./dates";
import {
  buildChartBubbleRetargetContext,
  chartBarRetargetCandidates,
  chartLinkRetargetCandidates,
  chartRetargetAnchorPointForCandidate,
  resolveChartRetargetSnapHighlight,
} from "./chartBubbleRetarget";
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

  it("chartRetargetAnchorPoint_usesCurrentBoxAndAbortsWhenMissing", () => {
    const bubbleId = "bubble-a";
    const anchor: BubbleSnapAnchor = {
      key: `bubble-${bubbleId}-right`,
      x: 0,
      y: 0,
      target: { kind: "bubble", id: bubbleId },
      attach: { side: "right", ratio: 0.5 },
      dataset: {},
      matches: () => false,
      cycleBubbleId: bubbleId,
    };
    const box = { left: 10, top: 20, width: 100, height: 40 };
    const layout = {
      box,
    } as SidebarBubblePaintLayout;
    const paints = new Map([[bubbleId, layout]]);
    expect(
      chartRetargetAnchorPointForCandidate(anchor, paints, 0),
    ).toEqual({ x: 110, y: 40 });
    expect(chartRetargetAnchorPointForCandidate(anchor, new Map(), 0)).toBe(
      null,
    );
  });

  it("chartRetargetAnchorPoint_addsBandOffsetOnlyForChartRows", () => {
    const rowAnchor: BubbleSnapAnchor = {
      key: "row-task",
      x: 10,
      y: 20,
      target: { kind: "row", id: "task" },
      attach: { side: "right", ratio: 0.5 },
      dataset: { "data-retarget-row-id": "task" },
      matches: () => false,
      cycleBubbleId: null,
    };
    const barAnchor: BubbleSnapAnchor = {
      key: "bar-task-right",
      x: 10,
      y: 20,
      target: { kind: "bar", id: "task" },
      attach: { side: "right", ratio: 0.5 },
      dataset: { "data-retarget-side": "right" },
      matches: () => false,
      cycleBubbleId: null,
    };
    expect(chartRetargetAnchorPointForCandidate(rowAnchor, new Map(), 8)).toEqual(
      { x: 10, y: 28 },
    );
    expect(chartRetargetAnchorPointForCandidate(barAnchor, new Map(), 8)).toEqual(
      { x: 10, y: 20 },
    );
  });

  it("chartRetargetAnchorPoint_sidebarRowUsesCurrentCandidatesOrAborts", () => {
    const anchor: BubbleSnapAnchor = {
      key: "row-task",
      x: 10,
      y: 20,
      target: { kind: "row", id: "task" },
      attach: { side: "right", ratio: 0.5 },
      dataset: { "data-retarget-row-id": "task" },
      matches: () => false,
      cycleBubbleId: null,
    };
    const fresh: BubbleSnapAnchor = {
      key: "row-task",
      x: 30,
      y: 40,
      target: { kind: "row", id: "task" },
      attach: { side: "right", ratio: 0.5 },
      dataset: { "data-retarget-row-id": "task" },
      matches: () => false,
      cycleBubbleId: null,
    };
    expect(
      chartRetargetAnchorPointForCandidate(anchor, new Map(), 8, [fresh]),
    ).toEqual({ x: 30, y: 40 });
    expect(
      chartRetargetAnchorPointForCandidate(anchor, new Map(), 8, []),
    ).toBe(null);
  });

  it("resolveChartRetargetSnapHighlight_tiePrefersBubbleThenRow", () => {
    const pointer = { x: 50, y: 60 };
    const dragging: SpeechBubble = {
      id: "dragging",
      target: { kind: "row", id: "r1" },
      attach: { side: "right", ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 120,
      text: "",
    };
    const neverMatch = () => false;
    const bubbleNear: BubbleSnapAnchor[] = [
      {
        key: "bubble-b-right",
        x: 50,
        y: 60,
        target: { kind: "bubble", id: "b" },
        attach: { side: "right", ratio: 0.5 },
        dataset: {},
        matches: neverMatch,
        cycleBubbleId: "b",
      },
    ];
    const rowCandidates: BubbleSnapAnchor[] = [
      {
        key: "row-r",
        x: 50,
        y: 60,
        target: { kind: "row", id: "r" },
        attach: { side: "right", ratio: 0.5 },
        dataset: { "data-retarget-row-id": "r" },
        matches: neverMatch,
        cycleBubbleId: null,
      },
    ];
    const staticCandidates: BubbleSnapAnchor[] = [
      {
        key: "bar-t-right",
        x: 50,
        y: 60,
        target: { kind: "bar", id: "t" },
        attach: { side: "right", ratio: 0.5 },
        dataset: {},
        matches: neverMatch,
        cycleBubbleId: null,
      },
    ];
    const all = resolveChartRetargetSnapHighlight(
      pointer,
      staticCandidates,
      bubbleNear,
      rowCandidates,
      dragging,
      [dragging],
      1,
      0,
    );
    expect(all?.key).toBe("bubble-b-right");
    const rowOverStatic = resolveChartRetargetSnapHighlight(
      pointer,
      staticCandidates,
      [],
      rowCandidates,
      dragging,
      [dragging],
      1,
      0,
    );
    expect(rowOverStatic?.key).toBe("row-r");
  });
});