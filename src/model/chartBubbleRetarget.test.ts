import { describe, expect, it } from "vitest";
import { buildTimelineTaskAnchors } from "./timelineLiveAnchors";
import { parseDate } from "./dates";
import {
  buildChartBubbleRetargetContext,
  chartBarRetargetCandidates,
  chartLinkRetargetCandidates,
} from "./chartBubbleRetarget";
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
});