import { describe, expect, it } from "vitest";
import { computeTimelineRange } from "../../../core/schedule/timeline";
import { extraTimelineDaysForRightEdge } from "../../milestone/model/timelineRightPadding";
import {
  buildScheduleHtml,
  buildScheduleSvg,
  exportLabelWidthForBubbles,
  type ScheduleExportInput,
} from "../../export/model/exportHtml";
import { layoutMilestoneBand } from "../../milestone/model/milestoneBandLayout";
import { addDays } from "../../../shared/date/utcDays";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  SpeechBubble,
  Task,
  TaskConnection,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import {
  extraTimelineDaysForChartBubbles,
  extraTimelineDaysForRightEdgeIncludingBubbles,
  speechBubblesForTimelinePadding,
  timelineRangeWithChartBubblePadding,
  type ChartBubbleTimelinePaddingInput,
} from "./chartBubbleTimelinePadding";

const TASK = "e1000001-0000-4000-8000-000000000001";
const TASK_B = "e1000001-0000-4000-8000-000000000002";
const GRP = "e1000001-0000-4000-8000-000000000011";
const MS = "00000000-0000-4000-8000-0000000000a1";
const MS_EARLY = "00000000-0000-4000-8000-0000000000a2";
const BAR_BUBBLE = "b1000001-0000-4000-8000-000000000001";
const CHILD_BUBBLE = "b1000001-0000-4000-8000-000000000002";
const MS_BUBBLE = "b1000001-0000-4000-8000-000000000003";
const LINK_BUBBLE = "b1000001-0000-4000-8000-000000000004";
const CONN_BUBBLE = "b1000001-0000-4000-8000-000000000005";

function task(id: string, start: string, end: string, predecessors: string[] = []): Task {
  return {
    id,
    name: "設計",
    start,
    end,
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors,
    milestoneId: null,
  };
}

const taskA = task(TASK, "2026-04-01", "2026-04-10");
const taskB = task(TASK_B, "2026-04-12", "2026-04-14", [TASK]);

const categories: Category[] = [
  {
    id: "c1",
    name: "C",
    groups: [{ id: "g1", name: "G", tasks: [taskA, taskB] }],
  },
];

const groups: MilestoneGroup[] = [{ id: GRP, name: "帯" }];
const longMilestone: Milestone = {
  id: MS,
  name: "事業部長承認（経営会議付議前の前提確認）",
  date: "2026-04-10",
  confidence: "committed",
  groupId: GRP,
};
const earlyMilestone: Milestone = {
  id: MS_EARLY,
  name: "着手",
  date: "2026-04-01",
  confidence: "committed",
  groupId: GRP,
};

function taskRow(item: Task, y: number): VisibleRow {
  return { type: "task", task: item, y };
}

function bubble(
  id: string,
  target: SpeechBubble["target"],
  dx: number,
  width: number,
  attach: SpeechBubble["attach"] = { side: "left", ratio: 0.5 },
): SpeechBubble {
  return { id, target, attach, dx, dy: -20, width, text: "メモ" };
}

function baseInput(
  overrides: Partial<ChartBubbleTimelinePaddingInput> = {},
): ChartBubbleTimelinePaddingInput {
  const range = computeTimelineRange(categories, [longMilestone], "2026-04-08");
  return {
    timelineStart: range.timelineStart,
    baseTotalDays: range.totalDays,
    pxPerDay: 8,
    bubbles: [],
    visibleRows: [taskRow(taskA, 0), taskRow(taskB, 32)],
    categories,
    connections: [],
    relationBrokenOnly: false,
    milestoneGroups: groups,
    milestones: [longMilestone],
    visibleMilestoneGroupIds: new Set([GRP]),
    headerHeight: 36,
    rowHeight: 32,
    barHeight: 14,
    milestoneFontSize: 11,
    milestoneDiamondSize: 11,
    milestoneLaneHeight: 26,
    scale: 1,
    collapsedBubbleIds: new Set(),
    bubblesHidden: false,
    ...overrides,
  };
}

describe("extraTimelineDaysForChartBubbles", () => {
  // feature: VIEW-04, EDIT-24
  it("converts month-view left overflow of 12px into 2 days", () => {
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        pxPerDay: 8,
        bubbles: [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, -60, 40)],
      }),
    );
    expect(padding.leftDays).toBe(2);
    expect(padding.rightDays).toBe(0);
  });

  // feature: VIEW-04, EDIT-24
  it("converts day-view left overflow of 20px into 1 day", () => {
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        pxPerDay: 40,
        bubbles: [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, -260, 40)],
      }),
    );
    expect(padding.leftDays).toBe(1);
    expect(padding.rightDays).toBe(0);
  });

  // feature: VIEW-04, EDIT-24
  it("returns 0 days when the box stays inside the base range", () => {
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        bubbles: [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, 0, 40)],
      }),
    );
    expect(padding.leftDays).toBe(0);
    expect(padding.rightDays).toBe(0);
  });

  // feature: VIEW-04, EDIT-24
  it("returns 0 days when bubbles are hidden", () => {
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        bubblesHidden: true,
        bubbles: [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, -60, 40)],
      }),
    );
    expect(padding.leftDays).toBe(0);
    expect(padding.rightDays).toBe(0);
  });

  // feature: VIEW-04, EDIT-24
  it("ignores a bar bubble whose task row is filtered out", () => {
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        visibleRows: [taskRow(taskB, 0)],
        bubbles: [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, -60, 40)],
      }),
    );
    expect(padding.leftDays).toBe(0);
    expect(padding.rightDays).toBe(0);
  });

  // feature: VIEW-04, EDIT-24
  it("uses the 18px collapsed marker instead of the expanded box", () => {
    const expanded = extraTimelineDaysForChartBubbles(
      baseInput({
        bubbles: [
          bubble(
            BAR_BUBBLE,
            { kind: "bar", id: TASK },
            0,
            200,
            { side: "left", ratio: 0.5 },
          ),
        ],
      }),
    );
    const collapsed = extraTimelineDaysForChartBubbles(
      baseInput({
        collapsedBubbleIds: new Set([BAR_BUBBLE]),
        bubbles: [
          bubble(
            BAR_BUBBLE,
            { kind: "bar", id: TASK },
            0,
            200,
            { side: "left", ratio: 0.5 },
          ),
        ],
      }),
    );
    expect(expanded.rightDays).toBe(5);
    expect(collapsed.rightDays).toBe(0);
    expect(collapsed.leftDays).toBe(0);
  });

  // feature: VIEW-04, EDIT-24
  it("extends left for a child bubble whose box crosses the origin", () => {
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        bubbles: [
          bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, 0, 40),
          bubble(CHILD_BUBBLE, { kind: "bubble", id: BAR_BUBBLE }, -80, 40),
        ],
      }),
    );
    expect(padding.leftDays).toBe(4);
  });

  // feature: VIEW-04, EDIT-24
  it("extends left for a milestone bubble that crosses the origin", () => {
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        milestones: [longMilestone, earlyMilestone],
        bubbles: [
          bubble(MS_BUBBLE, { kind: "milestone", id: MS_EARLY }, -50, 40),
        ],
      }),
    );
    expect(padding.leftDays).toBe(1);
  });

  // feature: VIEW-04, EDIT-24
  it("extends left for predecessor and connection bubbles", () => {
    const connections: TaskConnection[] = [
      { taskIds: [TASK, TASK_B], label: "連携" },
    ];
    const predecessor = extraTimelineDaysForChartBubbles(
      baseInput({
        bubbles: [
          bubble(
            LINK_BUBBLE,
            { kind: "predecessor", id: TASK_B, peer: TASK },
            -200,
            40,
          ),
        ],
      }),
    );
    const connection = extraTimelineDaysForChartBubbles(
      baseInput({
        connections,
        bubbles: [
          bubble(
            CONN_BUBBLE,
            { kind: "connection", id: TASK, peer: TASK_B },
            -200,
            40,
          ),
        ],
      }),
    );
    expect(predecessor.leftDays).toBe(10);
    expect(connection.leftDays).toBe(10);
  });

  // feature: VIEW-04
  it("takes the larger of milestone-name days and bubble right days", () => {
    const range = computeTimelineRange(categories, [longMilestone], "2026-04-08");
    const milestoneDays = extraTimelineDaysForRightEdge({
      timelineStart: range.timelineStart,
      baseTotalDays: range.totalDays,
      pxPerDay: 8,
      tier: "month",
      milestoneGroups: groups,
      milestones: [longMilestone],
      visibleGroupIds: new Set([GRP]),
      milestoneFontSize: 11,
      milestoneDiamondSize: 11,
      monthHeaderFontSize: 12,
      mode: "screen",
    });
    const smallBubble = extraTimelineDaysForChartBubbles(
      baseInput({
        bubbles: [
          bubble(
            BAR_BUBBLE,
            { kind: "bar", id: TASK },
            0,
            40,
            { side: "right", ratio: 0.5 },
          ),
        ],
      }),
    );
    const largeBubble = extraTimelineDaysForChartBubbles(
      baseInput({
        bubbles: [
          bubble(
            BAR_BUBBLE,
            { kind: "bar", id: TASK_B },
            80,
            200,
            { side: "right", ratio: 0.5 },
          ),
        ],
      }),
    );
    expect(milestoneDays).toBe(20);
    expect(smallBubble.rightDays).toBe(0);
    expect(
      extraTimelineDaysForRightEdgeIncludingBubbles(
        milestoneDays,
        smallBubble.rightDays,
      ),
    ).toBe(20);
    expect(largeBubble.rightDays).toBe(29);
    expect(
      extraTimelineDaysForRightEdgeIncludingBubbles(
        milestoneDays,
        largeBubble.rightDays,
      ),
    ).toBe(29);
  });
});

describe("timelineRangeWithChartBubblePadding", () => {
  // feature: EXPORT-02, EDIT-24
  it("moves HTML and SVG origin left and adds both sides", () => {
    const start = computeTimelineRange(categories, [longMilestone], "2026-04-08")
      .timelineStart;
    const extended = timelineRangeWithChartBubblePadding(start, 26, 2, 5);
    expect(extended.timelineStart.getTime()).toBe(addDays(start, -2).getTime());
    expect(extended.totalDays).toBe(33);
    expect(extended.timelineEnd.getTime()).toBe(addDays(start, 31).getTime());
  });

  // feature: EXPORT-01
  it("leaves Excel range on the existing right-only extension", () => {
    const start = computeTimelineRange(categories, [longMilestone], "2026-04-08")
      .timelineStart;
    const excel = timelineRangeWithChartBubblePadding(start, 26, 0, 20);
    expect(excel.timelineStart.getTime()).toBe(start.getTime());
    expect(excel.totalDays).toBe(46);
  });
});

describe("speechBubblesForTimelinePadding", () => {
  const committed = [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, -60, 40)];
  const frozen = [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, 0, 40)];

  // feature: EDIT-24, VIEW-04
  it("keeps the pre-drag bubbles while dragging", () => {
    expect(speechBubblesForTimelinePadding(committed, frozen, true)).toBe(frozen);
    expect(speechBubblesForTimelinePadding(committed, frozen, false)).toBe(
      committed,
    );
  });
});

describe("HTML and SVG export period", () => {
  function exportInput(
    range: { timelineStart: Date; timelineEnd: Date; totalDays: number },
    bubbles: SpeechBubble[],
  ): ScheduleExportInput {
    const visibleRows: VisibleRow[] = [taskRow(taskA, 0), taskRow(taskB, 32)];
    return {
      title: "書き出し",
      tierLabel: "月表示",
      lineageName: null,
      visibleRows,
      milestones: [longMilestone],
      milestoneBandLayout: layoutMilestoneBand(
        groups,
        [longMilestone],
        new Set([GRP]),
        8,
        11,
        11,
        26,
        "export",
      ),
      links: [],
      timelineStart: range.timelineStart,
      timelineEnd: range.timelineEnd,
      totalDays: range.totalDays,
      pxPerDay: 8,
      tier: "month",
      headerHeight: 36,
      rowHeight: 32,
      barHeight: 14,
      milestoneBandHeight: 26,
      milestoneLaneHeight: 26,
      milestoneDiamondSize: 11,
      milestoneFontSize: 11,
      labelScale: 1,
      today: "2026-04-08",
      memberCatalog: null,
      calendar: null,
      filterSummary: "",
      colorScheme: "light",
      showLightningLine: false,
      milestoneGuideLineIds: new Set(),
      bubbles,
      bubblesHidden: false,
      collapsedBubbleIds: new Set(),
    };
  }

  // feature: EXPORT-02, EDIT-24
  it("widens HTML and SVG and keeps the overflowed bubble on the chart", () => {
    const range = computeTimelineRange(categories, [longMilestone], "2026-04-08");
    const bubbles = [bubble(BAR_BUBBLE, { kind: "bar", id: TASK }, -60, 40)];
    const padding = extraTimelineDaysForChartBubbles(
      baseInput({
        pxPerDay: 8,
        bubbles,
        milestoneLayoutMode: "export",
      }),
    );
    expect(padding.leftDays).toBe(2);
    const base = {
      timelineStart: range.timelineStart,
      timelineEnd: range.timelineEnd,
      totalDays: range.totalDays,
    };
    const extended = timelineRangeWithChartBubblePadding(
      range.timelineStart,
      range.totalDays,
      padding.leftDays,
      padding.rightDays,
    );
    const baseHtml = buildScheduleHtml(exportInput(base, bubbles));
    const extendedHtml = buildScheduleHtml(exportInput(extended, bubbles));
    const baseSvg = buildScheduleSvg(exportInput(base, bubbles));
    const extendedSvg = buildScheduleSvg(exportInput(extended, bubbles));
    const labelWidth = exportLabelWidthForBubbles(exportInput(extended, bubbles));
    const extendedLeft = Number(
      extendedHtml.match(/class="export-bubble"[^>]*left:([0-9.]+)px/)?.[1],
    );
    expect(extended.totalDays).toBe(range.totalDays + 2);
    expect(extendedHtml).toContain(`width="${extended.totalDays * 8}"`);
    expect(extendedSvg).toContain(`width="${extended.totalDays * 8}"`);
    expect(baseHtml).toContain(`width="${range.totalDays * 8}"`);
    expect(baseSvg).toContain(`width="${range.totalDays * 8}"`);
    expect(extendedLeft).toBeGreaterThanOrEqual(labelWidth);
  });
});
