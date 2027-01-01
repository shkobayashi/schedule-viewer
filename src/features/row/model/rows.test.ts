import { describe, expect, it } from "vitest";
import { computeVisibleRows } from "./rows";
import { LAYOUT_ROW_HEIGHT } from "../../settings/model/layoutSizes";
import type {
  Category,
  Task,
} from "../../../core/schedule/types";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";
import {
  BUILTIN_STATUS_ITEMS,
  type StatusItem,
} from "../../../core/catalog/statusCatalog";
import { DEFAULT_FILTERS } from "../../filter/model/filterChips";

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
  // spec: VIEW-01-EMPTY-HIERARCHY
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
  // spec: FILTER-09-HIDE-EMPTY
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
  // spec: FILTER-09-HIDE-EMPTY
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

describe("computeVisibleRows row height", () => {
  const catId = "00000000-0000-4000-8000-0000000000c1";
  const groupId = "00000000-0000-4000-8000-0000000000c2";
  const taskA: Task = {
    ...baseTask,
    id: "00000000-0000-4000-8000-0000000000c3",
    name: "Task A",
  };
  const taskB: Task = {
    ...baseTask,
    id: "00000000-0000-4000-8000-0000000000c4",
    name: "Task B",
  };

  const smallHierarchy: Category[] = [
    {
      id: catId,
      name: "Cat",
      groups: [{ id: groupId, name: "G", tasks: [taskA, taskB] }],
    },
  ];

  // feature: VIEW-01
  // spec: VIEW-01-ROW-HEIGHT-DEFAULT
  it("uses LAYOUT_ROW_HEIGHT when rowHeight is omitted", () => {
    expect(LAYOUT_ROW_HEIGHT).toBe(32);
    const rowsDefault = computeVisibleRows(
      smallHierarchy,
      filters,
      new Set(),
      "2026-04-01",
      null,
    );
    expect(rowsDefault.map((row) => row.y)).toEqual([0, 32, 64, 96]);
    const rowsCompact = computeVisibleRows(
      smallHierarchy,
      filters,
      new Set(),
      "2026-04-01",
      null,
      26,
    );
    expect(rowsCompact.map((row) => row.y)).toEqual([0, 26, 52, 78]);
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
  // spec: VIEW-03-ROLLUP-HIDDEN-TASKS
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
  // spec: VIEW-03-ROLLUP-HIDDEN-TASKS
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
  // spec: VIEW-03-ROLLUP-HIDDEN-TASKS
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
  // spec: VIEW-03-PARENT-SUMMARY-VISIBLE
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
  // spec: VIEW-03-EMPTY-ROLLUP-NULL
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

const review: StatusItem = {
  id: "review",
  name: "確認待ち",
  color: {
    light: { bg: "#FFF3C4", border: "#B58900" },
    dark: { bg: "#4a4020", border: "#d9b43a" },
  },
  role: "started",
  description: "作業は終わり、確認を待っている。",
};
const shipped: StatusItem = {
  id: "shipped",
  name: "出荷済み",
  color: {
    light: { bg: "#D6F0E0", border: "#2f7d57" },
    dark: { bg: "#254434", border: "#5fbf8f" },
  },
  role: "done",
  description: "出荷した。",
};
const parked: StatusItem = {
  id: "parked",
  name: "保留",
  color: {
    light: { bg: "#E2E6ED", border: "#7d8799" },
    dark: { bg: "#454b5c", border: "#8a94a6" },
  },
  role: "unmanaged",
  description: "進捗を追わない。",
};
const custom = [...BUILTIN_STATUS_ITEMS, review, shipped, parked];

function task(
  status: string,
  end = "2026-01-05",
  start = "2026-01-01",
  progress = 0,
): Task {
  return {
    id: `t-${status}-${end}`,
    name: status,
    start,
    end,
    assigneeIds: [],
    status,
    progress,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

describe("status filter", () => {
  const today = "2026-01-07";
  const filters = (status: string) => ({ ...DEFAULT_FILTERS, status });

  // feature: FILTER-04
  it("computes visible rows with the catalog", () => {
    const categories = [
      {
        id: "c",
        name: "C",
        groups: [{ id: "g", name: "G", tasks: [task("shipped"), task("review")] }],
      },
    ];
    const rows = computeVisibleRows(
      categories,
      filters("not-done"),
      new Set(),
      today,
      null,
      32,
      null,
      custom,
    );
    expect(rows.filter((r) => r.type === "task")).toHaveLength(1);
  });
});

