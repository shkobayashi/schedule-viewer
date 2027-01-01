import { describe, expect, it } from "vitest";
import { computeVisibleRows } from "./rows";
import { reorderDragBlockRows } from "./reorderDragBlock";
import type { Task } from "../../../core/schedule/types";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";

const baseTask: Task = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Alpha",
  start: "2026-01-01",
  end: "2026-01-02",
  assigneeIds: [],
  status: "not-started",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
};

const filters: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "",
  noteSearch: "",
  fieldFilters: {},
};

describe("reorderDragBlockRows", () => {
  const catId = "00000000-0000-4000-8000-0000000000c1";
  const cat2Id = "00000000-0000-4000-8000-0000000000c2";
  const groupId = "00000000-0000-4000-8000-0000000000d1";
  const group2Id = "00000000-0000-4000-8000-0000000000d2";
  const task2: Task = {
    ...baseTask,
    id: "00000000-0000-4000-8000-000000000002",
    name: "Beta",
  };

  function expandedRows(collapsed: Set<string> = new Set()) {
    return computeVisibleRows(
      [
        {
          id: catId,
          name: "A",
          groups: [
            { id: groupId, name: "G1", tasks: [baseTask, task2] },
            { id: group2Id, name: "G2", tasks: [] },
          ],
        },
        { id: cat2Id, name: "B", groups: [] },
      ],
      filters,
      collapsed,
      "2026-04-01",
      null,
    );
  }

  // feature: EDIT-17
  it("includes visible tasks under an expanded group", () => {
    const rows = expandedRows();
    const block = reorderDragBlockRows(rows, "group", groupId);
    expect(block.map((row) => row.type)).toEqual(["group", "task", "task"]);
    expect(
      block.filter((row) => row.type === "task").map((row) => row.task.id),
    ).toEqual([baseTask.id, task2.id]);
  });

  // feature: EDIT-17
  it("is only the group row when the group is collapsed", () => {
    const rows = expandedRows(new Set([`group:${groupId}`]));
    const block = reorderDragBlockRows(rows, "group", groupId);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("group");
  });

  // feature: EDIT-17
  it("is only the group row when the group is empty", () => {
    const rows = expandedRows();
    const block = reorderDragBlockRows(rows, "group", group2Id);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("group");
  });

  // feature: EDIT-16
  it("includes visible groups and tasks under an expanded category", () => {
    const rows = expandedRows();
    const block = reorderDragBlockRows(rows, "category", catId);
    expect(block.map((row) => row.type)).toEqual([
      "category",
      "group",
      "task",
      "task",
      "group",
    ]);
  });

  // feature: EDIT-16
  it("is only the category row when the category is collapsed", () => {
    const rows = expandedRows(new Set([`category:${catId}`]));
    const block = reorderDragBlockRows(rows, "category", catId);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("category");
  });

  // feature: EDIT-15
  // spec: EDIT-15-INSERT-AND-BLOCK
  it("is a single task row for task drags", () => {
    const rows = expandedRows();
    const block = reorderDragBlockRows(rows, "task", baseTask.id);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("task");
  });
});