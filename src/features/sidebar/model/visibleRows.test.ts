import { describe, expect, it } from "vitest";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import { sidebarContentHeight, visibleSidebarRowEntries } from "./visibleRows";

const baseTask: Task = {
  id: "00000000-0000-4000-8000-0000000000a1",
  name: "Row task",
  start: "2026-04-01",
  end: "2026-04-02",
  assigneeIds: [],
  status: "not-started",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
};

function taskRowAt(y: number, idSuffix: string): VisibleRow {
  return {
    type: "task",
    task: {
      ...baseTask,
      id: `00000000-0000-4000-8000-000000000${idSuffix}`,
      name: `Task ${idSuffix}`,
    },
    y,
  };
}

const mixedYRows: VisibleRow[] = [
  taskRowAt(12, "01"),
  taskRowAt(48, "02"),
  taskRowAt(84, "03"),
  taskRowAt(120, "04"),
  taskRowAt(156, "05"),
  taskRowAt(192, "06"),
  taskRowAt(228, "07"),
];

describe("visibleSidebarRowEntries", () => {
  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-VIRTUAL-DRAW
  it("keeps mixed rows inside the virtualization window and skips a hidden index", () => {
    const rowHeight = 36;
    const scrollY = 96;
    const viewportHeight = 72;
    const hiddenIndexes = [4];

    const entries = visibleSidebarRowEntries(
      mixedYRows,
      hiddenIndexes,
      rowHeight,
      scrollY,
      viewportHeight,
    );

    expect(entries.map((entry) => entry.index)).toEqual([1, 2, 3, 5]);
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-VIRTUAL-DRAW
  it("returns content height from the last mixed row", () => {
    expect(sidebarContentHeight(mixedYRows, 36)).toBe(264);
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-VIRTUAL-DRAW
  it("keeps evenly spaced rows in the window and skips hidden index 3", () => {
    const rows: VisibleRow[] = [
      taskRowAt(16, "a1"),
      taskRowAt(40, "a2"),
      taskRowAt(64, "a3"),
      taskRowAt(88, "a4"),
      taskRowAt(112, "a5"),
      taskRowAt(136, "a6"),
    ];
    const rowHeight = 24;
    const scrollY = 72;
    const viewportHeight = 80;
    const hiddenIndexes = [3];

    const entries = visibleSidebarRowEntries(
      rows,
      hiddenIndexes,
      rowHeight,
      scrollY,
      viewportHeight,
    );

    expect(entries.map((entry) => entry.index)).toEqual([1, 2, 4, 5]);
  });
});
