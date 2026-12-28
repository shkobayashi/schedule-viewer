import { describe, expect, it } from "vitest";
import {
  computeVisibleRows,
  reorderDragBlockRows,
  relaxFiltersForNewTask,
  taskMatchesFilter,
} from "./rows";
import {
  NO_MILESTONE_FILTER,
  UNASSIGNED_FILTER,
  type Category,
  type ScheduleFilters,
  type Task,
} from "./types";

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

const milestoneId = "00000000-0000-4000-8000-000000000099";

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

describe("taskMatchesFilter noteSearch", () => {
  // feature: FILTER-02, FILTER-09
  it("matches note substring independently of name", () => {
    const task = { ...baseTask, note: "補足のキーワード" };
    expect(
      taskMatchesFilter(
        task,
        { ...filters, noteSearch: "キーワード" },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        task,
        { ...filters, noteSearch: "キーワード", search: "nomatch" },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });

  // feature: FILTER-02
  it("excludes tasks without note when noteSearch is set", () => {
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, noteSearch: "x" },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });
});

describe("taskMatchesFilter milestone", () => {
  // feature: FILTER-07
  it("matches task linked to selected milestone id", () => {
    const task = { ...baseTask, milestoneId };
    expect(
      taskMatchesFilter(
        task,
        { ...filters, milestone: milestoneId },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, milestone: milestoneId },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });

  // feature: FILTER-07
  it("keeps only tasks without milestone when filter is none", () => {
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, milestone: NO_MILESTONE_FILTER },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, milestoneId },
        { ...filters, milestone: NO_MILESTONE_FILTER },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });
});

describe("taskMatchesFilter tag", () => {
  // feature: FILTER-12
  it("keeps tasks with no tag when none are selected", () => {
    expect(taskMatchesFilter(baseTask, filters, "2026-01-01", null)).toBe(true);
  });

  // feature: FILTER-12
  it("keeps only tasks that have any selected tag", () => {
    const taggedA = { ...baseTask, tags: ["説明"] };
    const taggedB = { ...baseTask, id: "b", tags: ["共有"] };
    const both = { ...baseTask, id: "c", tags: ["説明", "共有"] };
    const selected = { ...filters, tags: ["説明", "共有"] };
    expect(taskMatchesFilter(taggedA, selected, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(taggedB, selected, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(both, selected, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(baseTask, selected, "2026-01-01", null)).toBe(
      false,
    );
    expect(
      taskMatchesFilter(taggedA, { ...filters, tags: ["共有"] }, "2026-01-01", null),
    ).toBe(false);
  });

  // feature: FILTER-12
  it("filters by the literal tag name all", () => {
    const tagged = { ...baseTask, tags: ["all"] };
    expect(
      taskMatchesFilter(tagged, { ...filters, tags: ["all"] }, "2026-01-01", null),
    ).toBe(true);
    expect(
      taskMatchesFilter(baseTask, { ...filters, tags: ["all"] }, "2026-01-01", null),
    ).toBe(false);
  });

  // feature: FILTER-12
  it("hides untagged tasks when every file tag is selected", () => {
    const tagged = { ...baseTask, tags: ["a"] };
    const allTags = { ...filters, tags: ["a", "b"] };
    expect(taskMatchesFilter(tagged, allTags, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(baseTask, allTags, "2026-01-01", null)).toBe(false);
  });
});

describe("taskMatchesFilter confidence", () => {
  // feature: FILTER-10
  it("keeps only the selected confidence", () => {
    expect(
      taskMatchesFilter(
        { ...baseTask, confidence: "tentative" },
        { ...filters, confidence: "tentative" },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, confidence: "tentative" },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, confidence: "committed" },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
  });
});

describe("taskMatchesFilter explainTaskIds", () => {
  const explainIds = new Set([baseTask.id]);
  const catalog = new Map([
    ["member-1", { id: "member-1", name: "佐藤" }],
  ]);

  it("keeps only listed ids and ignores user filters and lineage", () => {
    const other: Task = {
      ...baseTask,
      id: "00000000-0000-4000-8000-000000000002",
    };
    const lineage = new Set([other.id]);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, assignee: "member-1" },
        "2026-01-01",
        catalog,
        undefined,
        lineage,
        undefined,
        undefined,
        explainIds,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        other,
        { ...filters, assignee: "all" },
        "2026-01-01",
        null,
        undefined,
        null,
        undefined,
        undefined,
        explainIds,
      ),
    ).toBe(false);
  });
});

describe("taskMatchesFilter assignee", () => {
  const catalog = new Map([
    ["member-1", { id: "member-1", name: "佐藤" }],
    ["member-2", { id: "member-2", name: "田中" }],
  ]);

  // feature: FILTER-03
  it("matches when selected member is anywhere in assigneeIds", () => {
    const multi = { ...baseTask, assigneeIds: ["member-2", "member-1"] };
    expect(
      taskMatchesFilter(
        multi,
        { ...filters, assignee: "member-1" },
        "2026-01-01",
        catalog,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, assigneeIds: ["member-2"] },
        { ...filters, assignee: "member-1" },
        "2026-01-01",
        catalog,
      ),
    ).toBe(false);
  });

  // feature: FILTER-03
  it("unassigned filter keeps empty and unknown-only tasks", () => {
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, assignee: UNASSIGNED_FILTER },
        "2026-01-01",
        catalog,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, assigneeIds: ["ghost"] },
        { ...filters, assignee: UNASSIGNED_FILTER },
        "2026-01-01",
        catalog,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, assigneeIds: ["ghost", "member-1"] },
        { ...filters, assignee: UNASSIGNED_FILTER },
        "2026-01-01",
        catalog,
      ),
    ).toBe(false);
  });
});

const addedTask: Task = {
  id: "00000000-0000-4000-8000-000000000010",
  name: "新しい作業",
  start: "2026-09-30",
  end: "2026-10-01",
  assigneeIds: [],
  status: "not-started",
  progress: 0,
  confidence: "tentative",
  predecessors: [],
  milestoneId: null,
};

describe("relaxFiltersForNewTask", () => {
  // feature: EDIT-08, EDIT-14
  it("relaxes filters that would hide a newly added task", () => {
    const next = relaxFiltersForNewTask(
      {
        assignee: "member-1",
        status: "done",
        confidence: "committed",
        overdue: "overdue",
        relation: "broken",
        milestone: milestoneId,
        tags: ["説明"],
        search: " 別の名前",
        noteSearch: "メモ",
      },
      addedTask,
      "2026-09-30",
      null,
    );
    expect(next).toEqual({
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
    });
    expect(
      relaxFiltersForNewTask(
        { ...filters, status: "in-progress", tags: ["説明"] },
        addedTask,
        "2026-09-30",
        null,
      ).status,
    ).toBe("all");
  });

  // feature: EDIT-08, FILTER-01
  it("keeps a search when only surrounding spaces differ", () => {
    expect(
      relaxFiltersForNewTask(
        { ...filters, search: "  新しい  " },
        addedTask,
        "2026-09-30",
        null,
      ).search,
    ).toBe("  新しい  ");
  });

  // feature: EDIT-08
  it("keeps filters that still show a newly added task", () => {
    const kept: ScheduleFilters = {
      assignee: UNASSIGNED_FILTER,
      status: "not-started",
      confidence: "tentative",
      overdue: "all",
      relation: "all",
      milestone: NO_MILESTONE_FILTER,
      tags: [],
      search: "新しい",
      noteSearch: "",
      fieldFilters: {},
    };
    expect(
      relaxFiltersForNewTask(kept, addedTask, "2026-09-30", null),
    ).toEqual(kept);
    expect(
      relaxFiltersForNewTask(
        { ...filters, status: "not-done", overdue: "overdue" },
        { ...addedTask, end: "2026-09-01" },
        "2026-09-30",
        null,
      ),
    ).toMatchObject({ status: "not-done", overdue: "overdue" });
  });

  // feature: EDIT-14, FILTER-10
  it("keeps filters that match the duplicated task", () => {
    const copy: Task = {
      ...addedTask,
      name: "確定の複製",
      assigneeIds: ["member-1"],
      status: "in-progress",
      confidence: "committed",
      milestoneId,
      note: "引き継ぎ",
      end: "2026-09-01",
    };
    const kept: ScheduleFilters = {
      assignee: "member-1",
      status: "in-progress",
      confidence: "committed",
      overdue: "overdue",
      relation: "broken",
      milestone: milestoneId,
      tags: [],
      search: "複製",
      noteSearch: "引き継",
      fieldFilters: {},
    };
    expect(
      relaxFiltersForNewTask(
        kept,
        copy,
        "2026-09-30",
        null,
        new Set([copy.id]),
      ),
    ).toEqual(kept);
    expect(
      relaxFiltersForNewTask(
        { ...filters, confidence: "tentative", noteSearch: "無い" },
        copy,
        "2026-09-30",
        null,
      ),
    ).toMatchObject({ confidence: "all", tags: [], noteSearch: "" });
  });

  // feature: FILTER-12, EDIT-14
  it("keeps tag filter when the duplicated task has that tag", () => {
    const copy: Task = {
      ...addedTask,
      tags: ["共有"],
    };
    expect(
      relaxFiltersForNewTask(
        { ...filters, tags: ["共有"] },
        copy,
        "2026-09-30",
        null,
        new Set([copy.id]),
      ).tags,
    ).toEqual(["共有"]);
  });

  // feature: FILTER-12, EDIT-14
  it("keeps all selected tags when duplicated task matches one of them", () => {
    const copy: Task = {
      ...addedTask,
      tags: ["共有"],
    };
    expect(
      relaxFiltersForNewTask(
        { ...filters, tags: ["共有", "説明"] },
        copy,
        "2026-09-30",
        null,
        new Set([copy.id]),
      ).tags,
    ).toEqual(["共有", "説明"]);
  });
});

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
