import { describe, expect, it } from "vitest";
import { computeVisibleRows, reorderDragBlockRows } from "./rows";
import {
  type Category,
  type ScheduleFilters,
  type Task,
} from "../../../model/types";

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

describe("computeVisibleRows empty hierarchy", () => {
  const catId = "00000000-0000-4000-8000-0000000000a1";
  const emptyCatId = "00000000-0000-4000-8000-0000000000a2";
  const groupId = "00000000-0000-4000-8000-0000000000b1";
  const emptyGroupId = "00000000-0000-4000-8000-0000000000b2";
  const emptyCatGroupId = "00000000-0000-4000-8000-0000000000b3";

  function hierarchy(): Category[] {
    return [
      {
        id: catId,
        name: "設計",
        groups: [
          { id: groupId, name: "上流", tasks: [baseTask] },
          { id: emptyGroupId, name: "空", tasks: [] },
        ],
      },
      {
        id: emptyCatId,
        name: "空き",
        groups: [{ id: emptyCatGroupId, name: "グループ", tasks: [] }],
      },
    ];
  }

  // feature: VIEW-01, VIEW-03, FILTER-09
  it("shows empty groups and categories when filters and lineage are clear", () => {
    const rows = computeVisibleRows(
      hierarchy(),
      filters,
      new Set(),
      "2026-04-01",
      null,
    );
    const emptyGroup = rows.find(
      (row) => row.type === "group" && row.id === emptyGroupId,
    );
    const emptyCategory = rows.find(
      (row) => row.type === "category" && row.id === emptyCatId,
    );
    expect(emptyGroup?.type === "group" ? emptyGroup.summary : undefined).toBeNull();
    expect(
      emptyCategory?.type === "category" ? emptyCategory.summary : undefined,
    ).toBeNull();
    expect(rows.some((row) => row.type === "category" && row.id === emptyCatId)).toBe(
      true,
    );
  });

  // feature: FILTER-09
  it("hides empty groups when a filter is set", () => {
    const rows = computeVisibleRows(
      hierarchy(),
      { ...filters, search: "Alpha" },
      new Set(),
      "2026-04-01",
      null,
    );
    expect(rows.some((row) => row.type === "group" && row.id === emptyGroupId)).toBe(
      false,
    );
    expect(rows.some((row) => row.type === "category" && row.id === emptyCatId)).toBe(
      false,
    );
    expect(rows.some((row) => row.type === "task" && row.task.id === baseTask.id)).toBe(
      true,
    );
  });

  // feature: FILTER-09
  it("hides empty groups when lineage is set", () => {
    const rows = computeVisibleRows(
      hierarchy(),
      filters,
      new Set(),
      "2026-04-01",
      null,
      32,
      new Set([baseTask.id]),
    );
    expect(rows.some((row) => row.type === "group" && row.id === emptyGroupId)).toBe(
      false,
    );
    expect(rows.some((row) => row.type === "category" && row.id === emptyCatId)).toBe(
      false,
    );
  });
});

describe("computeVisibleRows rollupPercent", () => {
  const catId = "00000000-0000-4000-8000-0000000000e1";
  const groupId = "00000000-0000-4000-8000-0000000000e2";
  const hiddenGroupId = "00000000-0000-4000-8000-0000000000e3";
  const visibleTask: Task = {
    ...baseTask,
    id: "00000000-0000-4000-8000-0000000000f1",
    name: "Visible",
    start: "2026-01-01",
    end: "2026-01-02",
    progress: 0,
  };
  const filteredHiddenInGroup: Task = {
    ...baseTask,
    id: "00000000-0000-4000-8000-0000000000f3",
    name: "HiddenInGroup",
    start: "2026-01-01",
    end: "2026-01-31",
    status: "in-progress",
    progress: 100,
  };
  const hiddenTask: Task = {
    ...baseTask,
    id: "00000000-0000-4000-8000-0000000000f2",
    name: "HiddenOnly",
    status: "in-progress",
    progress: 100,
  };

  const rollupCategories: Category[] = [
    {
      id: catId,
      name: "Cat",
      groups: [
        { id: groupId, name: "G", tasks: [visibleTask] },
        { id: hiddenGroupId, name: "Hidden", tasks: [hiddenTask] },
      ],
    },
  ];

  const rollupCategoriesSameGroup: Category[] = [
    {
      id: catId,
      name: "Cat",
      groups: [
        {
          id: groupId,
          name: "G",
          tasks: [visibleTask, filteredHiddenInGroup],
        },
      ],
    },
  ];

  // feature: VIEW-03
  it("includes filtered-out tasks in category and group rollup", () => {
    const rows = computeVisibleRows(
      rollupCategoriesSameGroup,
      { ...filters, search: "Visible" },
      new Set(),
      "2026-04-01",
      null,
    );
    const category = rows.find((row) => row.type === "category");
    const group = rows.find((row) => row.type === "group" && row.id === groupId);
    expect(category?.type === "category" ? category.rollupPercent : undefined).toBe(
      50,
    );
    expect(group?.type === "group" ? group.rollupPercent : undefined).toBe(50);
    expect(rows.some((row) => row.type === "task" && row.task.id === visibleTask.id)).toBe(
      true,
    );
    expect(
      rows.some((row) => row.type === "task" && row.task.id === filteredHiddenInGroup.id),
    ).toBe(false);
    expect(
      rows.some((row) => row.type === "group" && row.id === hiddenGroupId),
    ).toBe(false);
  });

  // feature: VIEW-03
  it("includes collapsed tasks in rollup", () => {
    const rows = computeVisibleRows(
      rollupCategories,
      filters,
      new Set([`category:${catId}`]),
      "2026-04-01",
      null,
    );
    const category = rows.find((row) => row.type === "category");
    expect(category?.type === "category" ? category.rollupPercent : undefined).toBe(
      50,
    );
    expect(rows.some((row) => row.type === "task")).toBe(false);
  });

  // feature: VIEW-03
  it("includes lineage-hidden tasks in rollup", () => {
    const rows = computeVisibleRows(
      rollupCategories,
      filters,
      new Set(),
      "2026-04-01",
      null,
      32,
      new Set([visibleTask.id]),
    );
    const category = rows.find((row) => row.type === "category");
    const group = rows.find((row) => row.type === "group" && row.id === groupId);
    expect(category?.type === "category" ? category.rollupPercent : undefined).toBe(
      50,
    );
    expect(group?.type === "group" ? group.rollupPercent : undefined).toBe(0);
  });

  // feature: VIEW-03
  it("keeps parent bar summary on visible tasks only", () => {
    const rows = computeVisibleRows(
      rollupCategoriesSameGroup,
      { ...filters, search: "Visible" },
      new Set(),
      "2026-04-01",
      null,
    );
    const category = rows.find((row) => row.type === "category");
    const summary =
      category?.type === "category" ? category.summary : undefined;
    expect(summary).not.toBeNull();
    expect(summary?.end).toBe(visibleTask.end);
    expect(summary?.end).not.toBe(filteredHiddenInGroup.end);
    expect(category?.type === "category" ? category.rollupPercent : undefined).toBe(
      50,
    );
  });

  // feature: VIEW-03
  it("sets rollupPercent null on empty hierarchy rows", () => {
    const rows = computeVisibleRows(
      [
        {
          id: catId,
          name: "Cat",
          groups: [{ id: groupId, name: "Empty", tasks: [] }],
        },
      ],
      filters,
      new Set(),
      "2026-04-01",
      null,
    );
    const category = rows.find((row) => row.type === "category");
    const group = rows.find((row) => row.type === "group");
    expect(category?.type === "category" ? category.rollupPercent : undefined).toBeNull();
    expect(group?.type === "group" ? group.rollupPercent : undefined).toBeNull();
  });
});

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

  it("includes visible tasks under an expanded group", () => {
    const rows = expandedRows();
    const block = reorderDragBlockRows(rows, "group", groupId);
    expect(block.map((row) => row.type)).toEqual(["group", "task", "task"]);
    expect(
      block.filter((row) => row.type === "task").map((row) => row.task.id),
    ).toEqual([baseTask.id, task2.id]);
  });

  it("is only the group row when the group is collapsed", () => {
    const rows = expandedRows(new Set([`group:${groupId}`]));
    const block = reorderDragBlockRows(rows, "group", groupId);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("group");
  });

  it("is only the group row when the group is empty", () => {
    const rows = expandedRows();
    const block = reorderDragBlockRows(rows, "group", group2Id);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("group");
  });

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

  it("is only the category row when the category is collapsed", () => {
    const rows = expandedRows(new Set([`category:${catId}`]));
    const block = reorderDragBlockRows(rows, "category", catId);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("category");
  });

  it("is a single task row for task drags", () => {
    const rows = expandedRows();
    const block = reorderDragBlockRows(rows, "task", baseTask.id);
    expect(block).toHaveLength(1);
    expect(block[0]?.type).toBe("task");
  });
});
