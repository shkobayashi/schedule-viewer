// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChartBarBubbles } from "./ChartBarBubbles";
import { shouldCaptureNodeForMcp } from "../model/captureMainForMcp";
import { categoryCollapseKey, computeVisibleRows } from "../model/rows";
import { buildTimelineTaskAnchors } from "../model/timelineLiveAnchors";
import { documentToJsonString } from "../model/serialize";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";
import type {
  Category,
  ScheduleDocument,
  ScheduleFilters,
  SpeechBubble,
  VisibleRow,
} from "../model/types";

const TASK_A = "e1000001-0000-4000-8000-000000000001";
const TASK_B = "e1000001-0000-4000-8000-000000000002";
const BUBBLE = "a1000001-0000-4000-8000-000000000001";
const CHILD = "a1000002-0000-4000-8000-000000000002";
const CAT_COLLAPSED = "c1000001-0000-4000-8000-000000000001";

const chromeScheduleFilters: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "ZYX_NO_TASK_MATCHES",
  noteSearch: "",
};

function makeTaskRow(id: string, y: number): VisibleRow {
  return {
    type: "task",
    y,
    task: {
      id,
      name: id === TASK_A ? "設計" : "実装",
      start: "2026-04-01",
      end: "2026-04-10",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  };
}

function barBubble(overrides: Partial<SpeechBubble> = {}): SpeechBubble {
  return {
    id: BUBBLE,
    target: { kind: "bar", id: TASK_A },
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -30,
    width: 140,
    text: "バー吹き出し",
    ...overrides,
  };
}

function liveAnchors(rows: VisibleRow[], pxPerDay = 22) {
  const dateToX = (d: Date) => {
    const day = Math.floor(
      (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
        Date.UTC(2026, 3, 1)) /
        86_400_000,
    );
    return day * pxPerDay;
  };
  return buildTimelineTaskAnchors({
    visibleRows: rows,
    scrollY: 0,
    rowHeight: 32,
    barHeight: 14,
    pxPerDay,
    dateToX,
  });
}

function renderChart(
  bubbles: SpeechBubble[],
  options: {
    rows?: VisibleRow[];
    scrollX?: number;
    uiScale?: number;
    bubblesHidden?: boolean;
    collapsedBubbleIds?: Set<string>;
    selected?: boolean;
  } = {},
) {
  const rows = options.rows ?? [makeTaskRow(TASK_A, 0)];
  return render(
    <ChartBarBubbles
      bubbles={bubbles}
      rows={rows}
      scrollX={options.scrollX ?? 0}
      scrollY={0}
      viewportWidth={800}
      viewportHeight={400}
      rowHeight={32}
      barHeight={14}
      sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
      uiScale={options.uiScale ?? 1}
      liveAnchors={liveAnchors(rows)}
      selectedBubbleId={options.selected ? bubbles[0]?.id ?? null : null}
      onSelectedBubbleIdChange={() => {}}
      onBubbleContextMenu={() => {}}
      collapsedBubbleIds={options.collapsedBubbleIds}
      bubblesHidden={options.bubblesHidden}
    />,
  ).container;
}

function docWithBarBubble(): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "cat",
        name: "C",
        groups: [
          {
            id: "grp",
            name: "G",
            tasks: [
              {
                id: TASK_A,
                name: "設計",
                start: "2026-04-01",
                end: "2026-04-10",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    bubbles: [barBubble()],
  };
}

function visibleRowsCollapsedMiddle(): VisibleRow[] {
  const categories: Category[] = [
    {
      id: "cat-top",
      name: "上",
      groups: [
        {
          id: "grp-top",
          name: "G",
          tasks: [
            {
              id: TASK_A,
              name: "A",
              start: "2026-04-01",
              end: "2026-04-02",
              assigneeIds: [],
              status: "not-started",
              progress: 0,
              confidence: "committed",
              predecessors: [],
              milestoneId: null,
            },
          ],
        },
      ],
    },
    {
      id: CAT_COLLAPSED,
      name: "畳む",
      groups: [
        {
          id: "grp-mid",
          name: "G",
          tasks: [
            {
              id: TASK_B,
              name: "B",
              start: "2026-04-01",
              end: "2026-04-02",
              assigneeIds: [],
              status: "not-started",
              progress: 0,
              confidence: "committed",
              predecessors: [],
              milestoneId: null,
            },
          ],
        },
      ],
    },
  ];
  return computeVisibleRows(
    categories,
    {
      assignee: "all",
      status: "all",
      confidence: "all",
      overdue: "all",
      relation: "all",
      milestone: "all",
      tags: [],
      search: "",
      noteSearch: "",
    },
    new Set([categoryCollapseKey(CAT_COLLAPSED)]),
    "2026-04-01",
    null,
  );
}

describe("ChartBarBubbles chrome", () => {
  it("chartBarChrome_hiddenWhenTaskFilteredOut", () => {
    const categories = docWithBarBubble().categories;
    const visible = computeVisibleRows(
      categories,
      chromeScheduleFilters,
      new Set(),
      "2026-04-01",
      null,
    );
    expect(visible.some((row) => row.type === "task" && row.task.id === TASK_A)).toBe(
      false,
    );
    const container = renderChart([barBubble()], { rows: visible });
    expect(container.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(0);
    const json = JSON.parse(documentToJsonString(docWithBarBubble()));
    expect(json.bubbles).toHaveLength(1);
    expect(json.bubbles[0].text).toBe("バー吹き出し");
  });

  it("chartBarChrome_hiddenWhenTaskRowCollapsed", () => {
    const bubbleOnB = barBubble({
      target: { kind: "bar", id: TASK_B },
      text: "畳み行",
    });
    const visible = visibleRowsCollapsedMiddle();
    expect(
      visible.some((row) => row.type === "task" && row.task.id === TASK_B),
    ).toBe(false);
    const container = renderChart([bubbleOnB], { rows: visible });
    expect(container.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(0);
    const json = JSON.parse(
      documentToJsonString({ ...docWithBarBubble(), bubbles: [bubbleOnB] }),
    );
    expect(json.bubbles[0].text).toBe("畳み行");
  });

  it("chartBarChrome_childHiddenWhenParentCollapsed", () => {
    const child: SpeechBubble = {
      id: CHILD,
      target: { kind: "bubble", id: BUBBLE },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -10,
      width: 100,
      text: "子チャート",
    };
    const container = renderChart([barBubble(), child], {
      collapsedBubbleIds: new Set([BUBBLE]),
    });
    expect(container.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(1);
    expect(container.textContent).not.toContain("子チャート");
    const json = JSON.parse(
      documentToJsonString({ ...docWithBarBubble(), bubbles: [barBubble(), child] }),
    );
    expect(json.bubbles).toHaveLength(2);
  });

  it("chartBarChrome_hiddenWhenBubblesHidden", () => {
    const container = renderChart([barBubble()], { bubblesHidden: true });
    expect(container.querySelector("[data-chart-bar-bubble]")).toBeNull();
    const json = JSON.parse(documentToJsonString(docWithBarBubble()));
    expect(json.bubbles).toHaveLength(1);
  });

  it("chartBarChrome_boxAtLiteralPixelsWhenUiScale2", () => {
    const bubble = barBubble({
      dx: 12,
      dy: -30,
      attach: { side: "right", ratio: 0.5 },
    });
    const container = renderChart([bubble], { uiScale: 2 });
    const el = container.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(el).not.toBeNull();
    expect(Number.parseFloat(el.style.left)).toBe(244);
    expect(Number.parseFloat(el.style.top)).toBe(-44);
  });

  it("chartBarChrome_scrollXShiftsBoxLeftWithBar", () => {
    const bubble = barBubble({
      dx: 12,
      dy: -30,
      attach: { side: "right", ratio: 0.5 },
    });
    const atZero = renderChart([bubble], { scrollX: 0 });
    const el0 = atZero.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(el0.style.left)).toBe(232);

    const at80 = renderChart([bubble], { scrollX: 80 });
    const el80 = at80.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(el80.style.left)).toBe(152);
    expect(Number.parseFloat(el80.style.left)).toBe(
      Number.parseFloat(el0.style.left) - 80,
    );
  });

  it("chartBarChrome_pngIncludesBoxExcludesHandle", () => {
    const container = renderChart([barBubble()], { selected: true });
    const body = container.querySelector(".sidebar-bubble-body");
    expect(body).not.toBeNull();
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
    expect(
      container.querySelector(".sidebar-bubble-retarget-handle"),
    ).toBeNull();
  });
});