import { describe, expect, it } from "vitest";
import { memberMapFromList } from "../../catalogs/model/assigneeDisplay";
import { BUILTIN_STATUS_ITEMS, type StatusItem } from "../../../core/catalog/statusCatalog";
import { statusColumnChars } from "../../catalogs/model/statusDisplay";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import { sidebarAssigneeColumnChars, sidebarStatusColumnChars } from "./columnChars";

const baseTask: Task = {
  id: "00000000-0000-4000-8000-00000000c001",
  name: "Sidebar task",
  start: "2026-04-01",
  end: "2026-04-03",
  assigneeIds: [],
  status: "not-started",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
};

function taskRow(task: Task, y: number): VisibleRow {
  return { type: "task", task, y };
}

const categoryRow: VisibleRow = {
  type: "category",
  id: "00000000-0000-4000-8000-00000000cat1",
  label: "カテゴリ甲",
  y: 0,
  collapsed: false,
  summary: null,
  rollupPercent: null,
};

const memberCatalog = memberMapFromList([
  { id: "sato-hanako", name: "佐藤花子" },
]);

const unassignedTask: Task = {
  ...baseTask,
  id: "00000000-0000-4000-8000-00000000c002",
  name: "未割当タスク",
  assigneeIds: [],
};

const hanakoTask: Task = {
  ...baseTask,
  id: "00000000-0000-4000-8000-00000000c003",
  name: "花子担当",
  assigneeIds: ["sato-hanako"],
};

const assigneeMixedRows: VisibleRow[] = [
  categoryRow,
  taskRow(unassignedTask, 36),
  taskRow(hanakoTask, 72),
];

const missingAssigneeTask: Task = {
  ...baseTask,
  id: "00000000-0000-4000-8000-00000000c004",
  name: "不明担当",
  assigneeIds: ["missing-42"],
};

const reviewWaitStatus: StatusItem = {
  id: "review-wait",
  name: "レビュー中",
  color: BUILTIN_STATUS_ITEMS[1].color,
  role: "started",
  description: "レビュー待ちの試験用ステータス。",
};

const statusesWithReview: readonly StatusItem[] = [
  ...BUILTIN_STATUS_ITEMS,
  reviewWaitStatus,
];

const inProgressTask: Task = {
  ...baseTask,
  id: "00000000-0000-4000-8000-00000000c010",
  name: "進行中タスク",
  status: "in-progress",
};

const reviewTask: Task = {
  ...baseTask,
  id: "00000000-0000-4000-8000-00000000c011",
  name: "レビュー待ち",
  status: "review-wait",
};

const statusMixedRows: VisibleRow[] = [
  categoryRow,
  taskRow(inProgressTask, 36),
  taskRow(reviewTask, 72),
];

const legacyWaitTask: Task = {
  ...baseTask,
  id: "00000000-0000-4000-8000-00000000c012",
  name: "レガシー待ち",
  status: "legacy-wait",
};

describe("sidebarAssigneeColumnChars", () => {
  // feature: VIEW-10
  // spec: VIEW-10-SIDEBAR-ASSIGNEE-DRAW
  it("counts assignee chars from mixed task labels and ignores heading rows", () => {
    expect(sidebarAssigneeColumnChars(assigneeMixedRows, memberCatalog)).toBe(4);
    expect(sidebarAssigneeColumnChars([taskRow(unassignedTask, 0)], memberCatalog)).toBe(3);
  });

  // feature: VIEW-10
  // spec: VIEW-10-SIDEBAR-ASSIGNEE-DRAW
  it("caps assignee chars when a mixed list includes a long unknown label", () => {
    const rows: VisibleRow[] = [...assigneeMixedRows, taskRow(missingAssigneeTask, 108)];
    expect(sidebarAssigneeColumnChars(rows, memberCatalog)).toBe(8);
  });
});

describe("sidebarStatusColumnChars", () => {
  // feature: VIEW-13
  // spec: VIEW-13-SIDEBAR-STATUS-DRAW
  it("counts status chars from mixed known labels and ignores heading rows", () => {
    expect(sidebarStatusColumnChars(statusMixedRows, statusesWithReview)).toBe(5);
    const statusIds = statusMixedRows.flatMap((row) =>
      row.type === "task" ? [row.task.status] : [],
    );
    expect(statusColumnChars(statusIds)).toBe(8);
  });

  // feature: VIEW-13
  // spec: VIEW-13-SIDEBAR-STATUS-DRAW
  it("caps status chars when a mixed list includes a long unknown id", () => {
    const rows: VisibleRow[] = [...statusMixedRows, taskRow(legacyWaitTask, 108)];
    expect(sidebarStatusColumnChars(rows, statusesWithReview)).toBe(8);
  });
});