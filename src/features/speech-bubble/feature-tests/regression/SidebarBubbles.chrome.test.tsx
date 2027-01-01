// @vitest-environment jsdom
import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SidebarBubbles } from "../../components/SidebarBubbles";
import { visibleRowRetargetCandidates } from "../../model/bubbleLayout";
import { categoryCollapseKey, computeVisibleRows } from "../../../row/model/rows";
import type { StickyLayout } from "../../../row/model/stickyRows";
import type {
  Category,
  SpeechBubble,
  Task,
} from "../../../../core/schedule/types";
import type { VisibleRow } from "../../../row/model/visibleRow";
import type { ScheduleFilters } from "../../../filter/model/scheduleFilters";

const TASK_A = "e1000001-0000-4000-8000-000000000001";
const TASK_B = "e1000001-0000-4000-8000-000000000002";
const TASK_C = "e1000001-0000-4000-8000-000000000003";
const BUBBLE_A = "a1000001-0000-4000-8000-000000000001";
const CAT_COLLAPSED = "c1000001-0000-4000-8000-000000000001";
const GRP_COLLAPSED = "c1000001-0000-4000-8000-000000000011";

const chromeScheduleFilters: ScheduleFilters = {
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

function makeScheduleTask(id: string, name: string): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-02",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

function visibleRowsWithCollapsedMiddleCategory(): VisibleRow[] {
  const categories: Category[] = [
    {
      id: "cat-top",
      name: "上",
      groups: [
        {
          id: "grp-top",
          name: "グループ",
          tasks: [makeScheduleTask(TASK_A, "A")],
        },
      ],
    },
    {
      id: CAT_COLLAPSED,
      name: "畳む",
      groups: [
        {
          id: GRP_COLLAPSED,
          name: "グループ",
          tasks: [makeScheduleTask(TASK_B, "B")],
        },
      ],
    },
    {
      id: "cat-bottom",
      name: "下",
      groups: [
        {
          id: "grp-bottom",
          name: "グループ",
          tasks: [makeScheduleTask(TASK_C, "C")],
        },
      ],
    },
  ];
  return computeVisibleRows(
    categories,
    chromeScheduleFilters,
    new Set([categoryCollapseKey(CAT_COLLAPSED)]),
    "2026-04-01",
    null,
  );
}

function taskIdsInVisibleRows(rows: readonly VisibleRow[]): string[] {
  return rows
    .filter((row): row is Extract<VisibleRow, { type: "task" }> => row.type === "task")
    .map((row) => row.task.id);
}

function makeTaskRow(id: string, y: number, name = "作業"): VisibleRow {
  return {
    type: "task",
    y,
    task: {
      id,
      name,
      start: "2026-04-01",
      end: "2026-04-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  };
}

const rows: VisibleRow[] = [makeTaskRow(TASK_A, 0)];

const styledBubble: SpeechBubble = {
  id: BUBBLE_A,
  target: { kind: "row", id: TASK_A },
  attach: { side: "right" as const, ratio: 0.5 },
  dx: 12,
  dy: -40,
  width: 160,
  text: "色付き",
  fill: "#aabbcc",
  textColor: "#112233",
};

type RenderBubblesOptions = {
  rows?: readonly VisibleRow[];
  sticky?: StickyLayout;
};

function renderBubbles(bubbles: SpeechBubble[], options: RenderBubblesOptions = {}) {
  const { rows: renderRows = rows, sticky = { hiddenIndexes: [], draws: [], clipTop: 0 } } =
    options;
  const rowRetargetCandidates = visibleRowRetargetCandidates({
    rows: renderRows,
    scrollY: 0,
    viewportHeight: 200,
    rowHeight: 24,
    hiddenIndexes: sticky.hiddenIndexes,
    stickyDraws: sticky.draws,
    sidebarWidth: 200,
    scale: 1,
  });
  return render(
    <SidebarBubbles
      bubbles={bubbles}
      rows={renderRows}
      scrollY={0}
      viewportHeight={200}
      rowHeight={24}
      sticky={sticky}
      sidebarWidth={200}
      uiScale={1}
      rowRetargetCandidates={rowRetargetCandidates}
      canEditDocument
      onCommitBubbleText={() => undefined}
      onCommitBubbleMove={() => undefined}
      onCommitBubbleRetarget={() => undefined}
      onCommitBubbleWidth={() => undefined}
      onDeleteBubble={() => undefined}
      onBubbleContextMenu={() => undefined}
      selectedBubbleId={BUBBLE_A}
      onSelectedBubbleIdChange={() => undefined}
      onWheel={vi.fn()}
      onToggleSpeechBubbleCollapsed={() => undefined}
      bubblesHidden={false}
      linkMode={false}
    />,
  );
}

function retargetHandleOverlayCenter(): { x: number; y: number } {
  const handle = document.querySelector(".sidebar-bubble-retarget-handle");
  const overlay = document.querySelector(".sidebar-bubbles-overlay");
  if (!(handle instanceof HTMLElement) || !(overlay instanceof HTMLElement)) {
    throw new Error("retarget handle missing");
  }
  const overlayRect = overlay.getBoundingClientRect();
  const left = Number.parseFloat(handle.style.left);
  const top = Number.parseFloat(handle.style.top);
  const width = Number.parseFloat(handle.style.width);
  const height = Number.parseFloat(handle.style.height);
  return {
    x: overlayRect.left + left + width / 2,
    y: overlayRect.top + top + height / 2,
  };
}

async function beginRetargetDrag(pointerId = 7) {
  const start = retargetHandleOverlayCenter();
  const handle = document.querySelector(".sidebar-bubble-retarget-handle");
  if (!(handle instanceof HTMLElement)) throw new Error("retarget handle missing");
  fireEvent.pointerDown(handle, {
    buttons: 1,
    clientX: start.x,
    clientY: start.y,
    button: 0,
    pointerId,
  });
  await waitFor(() =>
    expect(document.querySelector(".sidebar-bubble-retarget-candidate")).not.toBeNull(),
  );
}

describe("SidebarBubbles chrome regression", () => {
  // feature: EDIT-24, FILTER
  it("speechBubbleChrome_retargetDrag_omitsCandidateForFilteredRow", async () => {
    const visibleRows = [makeTaskRow(TASK_A, 0), makeTaskRow(TASK_C, 48)];
    renderBubbles([styledBubble], { rows: visibleRows });
    await beginRetargetDrag();
    expect(
      document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_B}"]`,
      ),
    ).toBeNull();
    expect(
      document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_C}"]`,
      ),
    ).not.toBeNull();
  });

  // feature: EDIT-24, NAV-04
  it("speechBubbleChrome_retargetDrag_omitsCandidateForCollapsedRow", async () => {
    const visibleRows = visibleRowsWithCollapsedMiddleCategory();
    const visibleTaskIds = taskIdsInVisibleRows(visibleRows);
    expect(visibleTaskIds).toContain(TASK_A);
    expect(visibleTaskIds).toContain(TASK_C);
    expect(visibleTaskIds).not.toContain(TASK_B);
    const visibleTaskRowId = visibleTaskIds.find((id) => id !== TASK_A)!;
    renderBubbles([styledBubble], { rows: visibleRows });
    await beginRetargetDrag();
    expect(
      document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_B}"]`,
      ),
    ).toBeNull();
    expect(
      document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${visibleTaskRowId}"]`,
      ),
    ).not.toBeNull();
  });

  // feature: EDIT-24
  it("speechBubbleChrome_retargetDrag_omitsCandidateForStickyHiddenRow", async () => {
    const visibleRows = [
      makeTaskRow(TASK_A, 0),
      makeTaskRow(TASK_B, 48),
      makeTaskRow(TASK_C, 96),
    ];
    renderBubbles([styledBubble], {
      rows: visibleRows,
      sticky: { hiddenIndexes: [1], draws: [], clipTop: 0 },
    });
    await beginRetargetDrag();
    expect(
      document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_B}"]`,
      ),
    ).toBeNull();
    expect(
      document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_C}"]`,
      ),
    ).not.toBeNull();
  });
});