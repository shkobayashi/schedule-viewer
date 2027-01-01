import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  applyMcpEditPlanOps,
  cloneDocumentForMcpEditPlan,
  coerceOutlineStorageDocument,
  parseMcpEditPlanOps,
  scheduleDocumentForMcpEditPlan,
  tryMcpMoveTaskInCategories,
  tryMcpSetAssigneeIds,
  tryMcpSetPredecessors,
  tryMcpSetTaskDates,
  type McpEditPlanOp,
} from "./mcpEditPlan";
import { computeVisibleRows } from "../../row/model/rows";
import type {
  Category,
  ScheduleDocument,
  Task,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";
import { cloneOutlineRoot, findTaskInDocument } from "../../../core/schedule/hierarchy";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../../../core/schedule/serialize";
import {
  createDocumentHistory,
  pushDocumentHistory,
  redoDocumentHistory,
  snapshotsEqual,
  undoDocumentHistory,
  type DocumentSnapshot,
} from "../../../core/schedule/history";
import * as tasksModule from "../../task-edit/model/tasks";
import { cloneCategories } from "../../../core/schedule/cloneCategories";
import { cloneConnections } from "../../dependency-line/model/connectionGraph";
import { cloneBubbles } from "../../speech-bubble/model/bubbles";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";

const CAT_A = "c1000001-0000-4000-8000-000000000001";
const GRP_A = "d1000001-0000-4000-8000-000000000001";
const GRP_B = "d1000001-0000-4000-8000-000000000002";
const TASK_A = "e1000001-0000-4000-8000-000000000001";
const TASK_B = "e1000001-0000-4000-8000-000000000002";
const MEMBER_1 = "f1000001-0000-4000-8000-000000000001";

function task(id: string, extra?: Partial<Task>): Task {
  return {
    id,
    name: "作業",
    start: "2026-04-01",
    end: "2026-04-02",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    ...extra,
  };
}

function playgroundVisibleRows(doc: ScheduleDocument): VisibleRow[] {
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
  return computeVisibleRows(
    doc.categories,
    filters,
    new Set(["c2000001-0000-4000-8000-000000000001"]),
    "2026-09-01",
    null,
    undefined,
    null,
    undefined,
    {
      levels: doc.levels ?? null,
      outline: doc.outline,
      useLegacyCategoryRows: false,
      levelCount: doc.levels?.length ?? 0,
    },
  );
}

function loadPlaygroundDocument(): ScheduleDocument {
  const text = readFileSync(
    join(import.meta.dirname, "../../../../examples/playground.schedule.json"),
    "utf8",
  );
  const parsed = parseScheduleText(text);
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.document;
}

function documentViaMcpEditPlanNormalization(doc: ScheduleDocument): ScheduleDocument {
  const normalized = scheduleDocumentForMcpEditPlan(documentToJsonString(doc));
  expect(normalized.ok).toBe(true);
  if (!normalized.ok) throw new Error(normalized.message);
  return normalized.document;
}

function baseCategories(): Category[] {
  return [
    {
      id: CAT_A,
      name: "設計",
      groups: [
        {
          id: GRP_A,
          name: "上流",
          tasks: [task(TASK_A), task(TASK_B)],
        },
        { id: GRP_B, name: "詳細", tasks: [] },
      ],
    },
  ];
}

function documentFromCategories(categories: Category[]): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "計画",
    milestones: [],
    milestoneGroups: [],
    categories,
  };
}

const visibleRows: VisibleRow[] = [
  {
    type: "category",
    id: CAT_A,
    label: "設計",
    y: 0,
    collapsed: false,
    summary: null,
    rollupPercent: null,
  },
  {
    type: "group",
    id: GRP_A,
    categoryId: CAT_A,
    category: "設計",
    label: "上流",
    y: 24,
    collapsed: false,
    summary: null,
    rollupPercent: null,
  },
  { type: "task", y: 48, task: task(TASK_A) },
  { type: "task", y: 72, task: task(TASK_B) },
];

describe("parseMcpEditPlanOps", () => {
  it("parses setTaskDates", () => {
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "setTaskDates",
          taskId: TASK_A,
          start: "2026-05-01",
          end: "2026-05-03",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.ops).toEqual([
        {
          type: "setTaskDates",
          taskId: TASK_A,
          start: "2026-05-01",
          end: "2026-05-03",
        },
      ]);
    }
  });

  it("rejects empty ops", () => {
    expect(parseMcpEditPlanOps({ ops: [] }).ok).toBe(false);
  });

  it("rejects unknown op type", () => {
    expect(
      parseMcpEditPlanOps({ ops: [{ type: "paintTask", taskId: TASK_A }] }).ok,
    ).toBe(false);
  });
});

describe("tryMcpSetTaskDates", () => {
  it("updates dates when valid", () => {
    const doc = documentFromCategories(baseCategories());
    const result = tryMcpSetTaskDates(doc, TASK_A, "2026-05-01", "2026-05-05");
    expect(result.ok).toBe(true);
    if (result.ok) {
      const updated = result.document.categories[0].groups[0].tasks[0];
      expect(updated.start).toBe("2026-05-01");
      expect(updated.end).toBe("2026-05-05");
    }
  });

  it("rejects end before start", () => {
    const doc = documentFromCategories(baseCategories());
    expect(tryMcpSetTaskDates(doc, TASK_A, "2026-05-05", "2026-05-01").ok).toBe(
      false,
    );
  });
});

describe("tryMcpSetAssigneeIds", () => {
  it("sets assignee ids", () => {
    const doc = documentFromCategories(baseCategories());
    const result = tryMcpSetAssigneeIds(doc, TASK_A, [MEMBER_1]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.categories[0].groups[0].tasks[0].assigneeIds).toEqual([
        MEMBER_1,
      ]);
    }
  });
});

describe("tryMcpSetPredecessors", () => {
  it("sets predecessors without self id in list", () => {
    const doc = documentFromCategories(baseCategories());
    const result = tryMcpSetPredecessors(doc, TASK_B, [TASK_A, TASK_B]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toBe("自分自身を先行に指定できません");
    }
  });

  // feature: MCP-01
  it("rejects self as predecessor", () => {
    const doc = documentFromCategories(baseCategories());
    const result = tryMcpSetPredecessors(doc, TASK_A, [TASK_A]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toBe("自分自身を先行に指定できません");
    }
  });

  it("rejects missing predecessor", () => {
    const doc = documentFromCategories(baseCategories());
    expect(
      tryMcpSetPredecessors(doc, TASK_A, ["00000000-0000-4000-8000-000000000099"])
        .ok,
    ).toBe(false);
  });
});

describe("tryMcpMoveTaskInCategories", () => {
  it("moves task within group", () => {
    const categories = baseCategories();
    const result = tryMcpMoveTaskInCategories(
      categories,
      visibleRows,
      TASK_A,
      GRP_A,
      1,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const ids = result.document.categories[0].groups[0].tasks.map((t) => t.id);
      expect(ids).toEqual([TASK_B, TASK_A]);
    }
  });

  // feature: MCP-01
  it("leaves document unchanged when insert index is invalid", () => {
    const categories = baseCategories();
    const result = tryMcpMoveTaskInCategories(
      categories,
      visibleRows,
      TASK_A,
      GRP_A,
      5,
    );
    expect(result.ok).toBe(false);
  });
});

describe("applyMcpEditPlanOps", () => {
  it("applies multiple ops in order", () => {
    const doc = documentFromCategories(baseCategories());
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "setTaskDates",
          taskId: TASK_A,
          start: "2026-06-01",
          end: "2026-06-02",
        },
        { type: "setAssigneeIds", taskId: TASK_A, assigneeIds: [MEMBER_1] },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const t = result.document.categories[0].groups[0].tasks[0];
      expect(t.start).toBe("2026-06-01");
      expect(t.assigneeIds).toEqual([MEMBER_1]);
    }
  });

  // feature: MCP-01
  it("stops on first failure", () => {
    const doc = documentFromCategories(baseCategories());
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "setTaskDates",
          taskId: TASK_A,
          start: "2026-06-02",
          end: "2026-06-01",
        },
        { type: "setAssigneeIds", taskId: TASK_A, assigneeIds: [MEMBER_1] },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(false);
    expect(doc.categories[0].groups[0].tasks[0].assigneeIds).toEqual([]);
  });

  // feature: MCP-01
  it("moveTask uses outline when levels argument is undefined", () => {
    const teamB = "65283a8a-3e6d-4fa4-8751-c1d4e1e4c89c";
    const review = "b1000001-0000-4000-8000-000000000003";
    const tanaka = "b1000001-0000-4000-8000-000000000001";
    const heading = "c2000001-0000-4000-8000-000000000001";
    const doc: ScheduleDocument = {
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: "outline",
      milestones: [],
      milestoneGroups: [],
      categories: [],
      levels: [
        { name: "カテゴリ", meaning: "上" },
        { name: "チーム", meaning: "中" },
        { name: "タスク", meaning: "作業" },
      ],
      outline: [
        {
          id: heading,
          name: "要件定義",
          children: [
            {
              id: teamB,
              name: "チームB",
              children: [
                task(tanaka, { name: "ヒアリング" }),
                task(review, { name: "レビュー" }),
              ],
            },
          ],
        },
      ],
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
    const visibleRows = computeVisibleRows(
      doc.categories,
      filters,
      new Set(),
      "2026-09-01",
      null,
      undefined,
      null,
      undefined,
      {
        levels: doc.levels ?? null,
        outline: doc.outline,
        useLegacyCategoryRows: false,
        levelCount: doc.levels?.length ?? 0,
      },
    );
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "moveTask",
          taskId: review,
          targetGroupId: teamB,
          insertIndex: 0,
        },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    function taskIdsInBranch(
      nodes: NonNullable<ScheduleDocument["outline"]>,
      branchId: string,
    ): string[] {
      for (const node of nodes) {
        if (!("children" in node)) continue;
        if (node.id === branchId) {
          return node.children
            .filter((c): c is Task => "start" in c)
            .map((t) => t.id);
        }
        const nested = taskIdsInBranch(node.children, branchId);
        if (nested.length > 0) return nested;
      }
      return [];
    }
    const order = taskIdsInBranch(result.document.outline ?? [], teamB);
    expect(order).toEqual([review, tanaka]);
  });

  // feature: MCP-01
  it("rejects outline moveTask when insert index is out of range", () => {
    const teamB = "65283a8a-3e6d-4fa4-8751-c1d4e1e4c89c";
    const review = "b1000001-0000-4000-8000-000000000003";
    const tanaka = "b1000001-0000-4000-8000-000000000001";
    const heading = "c2000001-0000-4000-8000-000000000001";
    const doc: ScheduleDocument = {
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: "outline",
      milestones: [],
      milestoneGroups: [],
      categories: [],
      levels: [
        { name: "カテゴリ", meaning: "上" },
        { name: "チーム", meaning: "中" },
        { name: "タスク", meaning: "作業" },
      ],
      outline: [
        {
          id: heading,
          name: "要件定義",
          children: [
            {
              id: teamB,
              name: "チームB",
              children: [
                task(tanaka, { name: "ヒアリング" }),
                task(review, { name: "レビュー" }),
              ],
            },
          ],
        },
      ],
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
    const visibleRows = computeVisibleRows(
      doc.categories,
      filters,
      new Set(),
      "2026-09-01",
      null,
      undefined,
      null,
      undefined,
      {
        levels: doc.levels ?? null,
        outline: doc.outline,
        useLegacyCategoryRows: false,
        levelCount: doc.levels?.length ?? 0,
      },
    );
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "moveTask",
          taskId: review,
          targetGroupId: teamB,
          insertIndex: 99,
        },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(false);
  });

  // feature: MCP-01
  it("setTaskDates updates outline task when levels argument is undefined", () => {
    const taskId = "b1000001-0000-4000-8000-000000000002";
    const doc: ScheduleDocument = {
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: "playground",
      milestones: [],
      milestoneGroups: [],
      categories: [],
      levels: [
        { name: "カテゴリ", meaning: "上" },
        { name: "チーム", meaning: "中" },
        { name: "タスク", meaning: "作業" },
      ],
      outline: [
        {
          id: "c2000001-0000-4000-8000-000000000001",
          name: "要件定義",
          children: [
            {
              id: "7f8b123f-a000-4e09-88b5-fa2bb024ee15",
              name: "チームA",
              children: [task(taskId, { start: "2026-09-18", end: "2026-09-21" })],
            },
          ],
        },
      ],
    };
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "setTaskDates",
          taskId,
          start: "2026-09-01",
          end: "2026-09-05",
        },
      ],
      [],
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const updated = findTaskInDocument(
      result.document.categories,
      result.document.outline,
      taskId,
    );
    expect(updated?.start).toBe("2026-09-01");
  });

  it("moveTask reorders playground outline task to sibling index 0", () => {
    const text = readFileSync(
      join(import.meta.dirname, "../../../../examples/playground.schedule.json"),
      "utf8",
    );
    const parsed = parseScheduleText(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const doc = parsed.document;
    const review = "b1000001-0000-4000-8000-000000000003";
    const parentB = "65283a8a-3e6d-4fa4-8751-c1d4e1e4c89c";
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
    const visibleRows = computeVisibleRows(
      doc.categories,
      filters,
      new Set(["c2000001-0000-4000-8000-000000000001"]),
      "2026-09-01",
      null,
      undefined,
      null,
      undefined,
      {
        levels: doc.levels ?? null,
        outline: doc.outline,
        useLegacyCategoryRows: false,
        levelCount: doc.levels?.length ?? 0,
      },
    );
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "moveTask",
          taskId: review,
          targetGroupId: parentB,
          insertIndex: 0,
        },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(true);
  });

  it("moveTask after setTaskDates on playground outline", () => {
    const text = readFileSync(
      join(import.meta.dirname, "../../../../examples/playground.schedule.json"),
      "utf8",
    );
    const parsed = parseScheduleText(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    let doc = parsed.document;
    const taskId = "b1000001-0000-4000-8000-000000000002";
    const review = "b1000001-0000-4000-8000-000000000003";
    const parentB = "65283a8a-3e6d-4fa4-8751-c1d4e1e4c89c";
    const dates = tryMcpSetTaskDates(doc, taskId, "2026-09-01", "2026-09-05");
    expect(dates.ok).toBe(true);
    if (dates.ok) doc = dates.document;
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
    const visibleRows = computeVisibleRows(
      doc.categories,
      filters,
      new Set(["c2000001-0000-4000-8000-000000000001"]),
      "2026-09-01",
      null,
      undefined,
      null,
      undefined,
      {
        levels: doc.levels ?? null,
        outline: doc.outline,
        useLegacyCategoryRows: false,
        levelCount: doc.levels?.length ?? 0,
      },
    );
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "moveTask",
          taskId: review,
          targetGroupId: parentB,
          insertIndex: 0,
        },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(true);
  });

  it("deleteCategory removes bubbles on empty groups inside the category", () => {
    const emptyCat = "c1000001-0000-4000-8000-000000000099";
    const emptyGroup = "d1000001-0000-4000-8000-000000000099";
    const bubbleId = "e1000001-0000-4000-8000-000000000099";
    const doc: ScheduleDocument = {
      ...documentFromCategories([
        ...baseCategories(),
        {
          id: emptyCat,
          name: "空",
          groups: [{ id: emptyGroup, name: "空G", tasks: [] }],
        },
      ]),
      bubbles: [
        {
          id: bubbleId,
          target: { kind: "row" as const, id: emptyGroup },
          attach: { side: "top" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 80,
          text: "メモ",
        },
      ],
    };
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "deleteCategory", categoryId: emptyCat }],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles).toBeUndefined();
    expect(result.document.categories.some((c) => c.id === emptyCat)).toBe(false);
  });

  it("deleteOutlineHeading removes bubbles on nested child headings", () => {
    const parent = "b1000001-0000-4000-8000-000000000001";
    const child = "b1000001-0000-4000-8000-000000000002";
    const sibling = "b1000001-0000-4000-8000-000000000003";
    const siblingChild = "b1000001-0000-4000-8000-000000000004";
    const bubbleId = "e1000001-0000-4000-8000-000000000098";
    const doc: ScheduleDocument = {
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: [],
      levels: [
        { name: "事業", meaning: "a" },
        { name: "工程", meaning: "b" },
        { name: "タスク", meaning: "c" },
      ],
      outline: [
        {
          id: parent,
          name: "親",
          children: [{ id: child, name: "子", children: [] }],
        },
        {
          id: sibling,
          name: "兄弟",
          children: [{ id: siblingChild, name: "下", children: [] }],
        },
      ],
      bubbles: [
        {
          id: bubbleId,
          target: { kind: "row" as const, id: child },
          attach: { side: "top" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 80,
          text: "メモ",
        },
      ],
    };
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "deleteOutlineHeading", branchId: parent }],
      [],
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles).toBeUndefined();
    expect(result.document.outline?.some((node) => node.id === parent)).toBe(false);
  });

  // feature: MCP-01
  it("deleteTask strips bubbles on the deleted row", () => {
    const bubbleId = "e1000001-0000-4000-8000-000000000001";
    const doc = {
      ...documentFromCategories(baseCategories()),
      bubbles: [
        {
          id: bubbleId,
          target: { kind: "row" as const, id: TASK_A },
          attach: { side: "top" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 80,
          text: "メモ",
        },
      ],
    };
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "deleteTask", taskId: TASK_A }],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles).toBeUndefined();
  });

  // feature: MCP-01
  it("deleteTask removes playground outline task when categories are empty", () => {
    const text = readFileSync(
      join(import.meta.dirname, "../../../../examples/playground.schedule.json"),
      "utf8",
    );
    const parsed = parseScheduleText(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const doc = { ...parsed.document, categories: [] };
    const target = "b1000001-0000-4000-8000-000000000001";
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "deleteTask", taskId: target }],
      [],
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      findTaskInDocument(result.document.categories, result.document.outline, target),
    ).toBeNull();
  });

  // feature: MCP-01
  it("scheduleDocumentForMcpEditPlan clears categories on outline playground", () => {
    const doc = loadPlaygroundDocument();
    const withCategories: ScheduleDocument = {
      ...doc,
      categories: baseCategories(),
    };
    const normalized = scheduleDocumentForMcpEditPlan(
      documentToJsonString(withCategories),
    );
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) return;
    expect(normalized.document.categories).toEqual([]);
    expect(
      findTaskInDocument(
        normalized.document.categories,
        normalized.document.outline,
        "b1000001-0000-4000-8000-000000000003",
      ),
    ).not.toBeNull();
  });

  // feature: MCP-01
  it("deleteTask on playground review task after e2e-like preamble uses normalized document", () => {
    const taskId = "b1000001-0000-4000-8000-000000000002";
    const review = "b1000001-0000-4000-8000-000000000003";
    let doc = loadPlaygroundDocument();
    const dates = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "setTaskDates",
          taskId,
          start: "2026-09-01",
          end: "2026-09-05",
        },
      ],
      [],
    );
    expect(dates.ok).toBe(true);
    if (!dates.ok) return;
    doc = documentViaMcpEditPlanNormalization(dates.document);
    const deleted = applyMcpEditPlanOps(
      doc,
      [{ type: "deleteTask", taskId: review }],
      [],
    );
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) return;
    expect(
      findTaskInDocument(
        deleted.document.categories,
        deleted.document.outline,
        review,
      ),
    ).toBeNull();
  });

  // feature: MCP-01
  it("moveTask on playground review task after e2e-like preamble uses normalized document", () => {
    const taskId = "b1000001-0000-4000-8000-000000000002";
    const review = "b1000001-0000-4000-8000-000000000003";
    const parentB = "65283a8a-3e6d-4fa4-8751-c1d4e1e4c89c";
    let doc = loadPlaygroundDocument();
    const dates = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "setTaskDates",
          taskId,
          start: "2026-09-01",
          end: "2026-09-05",
        },
      ],
      [],
    );
    expect(dates.ok).toBe(true);
    if (!dates.ok) return;
    doc = documentViaMcpEditPlanNormalization(dates.document);
    const moved = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "moveTask",
          taskId: review,
          targetGroupId: parentB,
          insertIndex: 0,
        },
      ],
      playgroundVisibleRows(doc),
    );
    expect(moved.ok).toBe(true);
  });

  it("keeps review task through e2e plan preamble and snapshot getDocument", () => {
    const taskId = "b1000001-0000-4000-8000-000000000002";
    const review = "b1000001-0000-4000-8000-000000000003";
    const parentB = "65283a8a-3e6d-4fa4-8751-c1d4e1e4c89c";

    function snapshotFromDocument(doc: ScheduleDocument): DocumentSnapshot {
      return {
        title: doc.title,
        categories: cloneCategories(doc.categories ?? []),
        milestoneGroups: doc.milestoneGroups.map((group) => ({ ...group })),
        milestones: doc.milestones.map((milestone) => ({ ...milestone })),
        connections: cloneConnections(doc.connections),
        levels: doc.levels?.map((level) => ({ ...level })),
        outline:
          doc.outline != null ? cloneOutlineRoot(doc.outline) : undefined,
      };
    }

    function snapshotToDocument(snapshot: DocumentSnapshot): ScheduleDocument {
      return {
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: snapshot.title,
        categories: snapshot.categories,
        milestoneGroups: snapshot.milestoneGroups,
        milestones: snapshot.milestones,
        levels: snapshot.levels,
        outline: snapshot.outline,
        connections: snapshot.connections,
      };
    }

    function getDocumentLikeApp(snapshot: DocumentSnapshot): ScheduleDocument {
      return coerceOutlineStorageDocument(snapshotToDocument(snapshot));
    }

    function applyEditPlan(
      history: ReturnType<typeof createDocumentHistory>,
      current: DocumentSnapshot,
      ops: Parameters<typeof applyMcpEditPlanOps>[1],
    ): { history: ReturnType<typeof createDocumentHistory>; current: DocumentSnapshot } {
      const applied = applyMcpEditPlanOps(getDocumentLikeApp(current), ops, []);
      expect(applied.ok).toBe(true);
      if (!applied.ok) throw new Error(applied.message);
      const next = snapshotFromDocument(applied.document);
      const pushed = pushDocumentHistory(history, current, next);
      expect(pushed).not.toBeNull();
      if (!pushed?.applied) {
        return { history: pushed?.history ?? history, current };
      }
      return { history: pushed.history, current: pushed.applied };
    }

    let history = createDocumentHistory();
    let current = snapshotFromDocument(loadPlaygroundDocument());

    ({ history, current } = applyEditPlan(history, current, [
      {
        type: "setTaskDates",
        taskId,
        start: "2026-09-01",
        end: "2026-09-05",
      },
    ]));
    let undone = undoDocumentHistory(history, current);
    expect(undone).not.toBeNull();
    if (!undone) return;
    history = undone.history;
    current = undone.snapshot;

    const redone = redoDocumentHistory(history, current);
    expect(redone).not.toBeNull();
    if (!redone) return;
    history = redone.history;
    current = redone.snapshot;

    ({ history, current } = applyEditPlan(history, current, [
      { type: "setAssigneeIds", taskId, assigneeIds: ["suzuki"] },
    ]));
    undone = undoDocumentHistory(history, current);
    expect(undone).not.toBeNull();
    if (!undone) return;
    history = undone.history;
    current = undone.snapshot;

    ({ history, current } = applyEditPlan(history, current, [
      { type: "setPredecessors", taskId, predecessors: [] },
    ]));
    undone = undoDocumentHistory(history, current);
    expect(undone).not.toBeNull();
    if (!undone) return;
    current = undone.snapshot;

    const beforeDelete = getDocumentLikeApp(current);
    expect(
      findTaskInDocument([], beforeDelete.outline, review),
    ).not.toBeNull();
    const beforeDeleteCloned = cloneDocumentForMcpEditPlan(beforeDelete);
    expect(
      findTaskInDocument([], beforeDeleteCloned.outline, review),
    ).not.toBeNull();

    const deleted = applyMcpEditPlanOps(
      beforeDelete,
      [{ type: "deleteTask", taskId: review }],
      [],
    );
    expect(deleted.ok).toBe(true);

    const moved = applyMcpEditPlanOps(
      beforeDelete,
      [
        {
          type: "moveTask",
          taskId: review,
          targetGroupId: parentB,
          insertIndex: 0,
        },
      ],
      playgroundVisibleRows(beforeDelete),
    );
    expect(moved.ok).toBe(true);

    const invalid = applyMcpEditPlanOps(
      beforeDelete,
      [
        {
          type: "moveTask",
          taskId: review,
          targetGroupId: parentB,
          insertIndex: 99,
        },
      ],
      playgroundVisibleRows(beforeDelete),
    );
    expect(invalid.ok).toBe(false);
    if (invalid.ok) return;
    expect(invalid.message).toBe("置けない位置です。");
  });

  it("deleteTask after preamble survives scheduleDocumentForMcpEditPlan roundtrip", () => {
    const taskId = "b1000001-0000-4000-8000-000000000002";
    const review = "b1000001-0000-4000-8000-000000000003";

    function snapshotFromDocument(doc: ScheduleDocument): DocumentSnapshot {
      return {
        title: doc.title,
        categories: cloneCategories(doc.categories ?? []),
        milestoneGroups: doc.milestoneGroups.map((group) => ({ ...group })),
        milestones: doc.milestones.map((milestone) => ({ ...milestone })),
        connections: cloneConnections(doc.connections),
        levels: doc.levels?.map((level) => ({ ...level })),
        outline:
          doc.outline != null ? cloneOutlineRoot(doc.outline) : undefined,
      };
    }

    function snapshotToDocument(snapshot: DocumentSnapshot): ScheduleDocument {
      return {
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: snapshot.title,
        categories: snapshot.categories,
        milestoneGroups: snapshot.milestoneGroups,
        milestones: snapshot.milestones,
        levels: snapshot.levels,
        outline: snapshot.outline,
        connections: snapshot.connections,
      };
    }

    function applyEditPlan(
      history: ReturnType<typeof createDocumentHistory>,
      current: DocumentSnapshot,
      ops: Parameters<typeof applyMcpEditPlanOps>[1],
    ): { history: ReturnType<typeof createDocumentHistory>; current: DocumentSnapshot } {
      const applied = applyMcpEditPlanOps(
        coerceOutlineStorageDocument(snapshotToDocument(current)),
        ops,
        [],
      );
      expect(applied.ok).toBe(true);
      if (!applied.ok) throw new Error(applied.message);
      const next = snapshotFromDocument(applied.document);
      const pushed = pushDocumentHistory(history, current, next);
      expect(pushed).not.toBeNull();
      if (!pushed?.applied) {
        return { history: pushed?.history ?? history, current };
      }
      return { history: pushed.history, current: pushed.applied };
    }

    let history = createDocumentHistory();
    let current = snapshotFromDocument(loadPlaygroundDocument());

    ({ history, current } = applyEditPlan(history, current, [
      {
        type: "setTaskDates",
        taskId,
        start: "2026-09-01",
        end: "2026-09-05",
      },
    ]));
    let undone = undoDocumentHistory(history, current);
    expect(undone).not.toBeNull();
    if (!undone) return;
    history = undone.history;
    current = undone.snapshot;

    const redone = redoDocumentHistory(history, current);
    expect(redone).not.toBeNull();
    if (!redone) return;
    history = redone.history;
    current = redone.snapshot;

    ({ history, current } = applyEditPlan(history, current, [
      { type: "setAssigneeIds", taskId, assigneeIds: ["suzuki"] },
    ]));
    undone = undoDocumentHistory(history, current);
    expect(undone).not.toBeNull();
    if (!undone) return;
    history = undone.history;
    current = undone.snapshot;

    ({ history, current } = applyEditPlan(history, current, [
      { type: "setPredecessors", taskId, predecessors: [] },
    ]));
    undone = undoDocumentHistory(history, current);
    expect(undone).not.toBeNull();
    if (!undone) return;
    current = undone.snapshot;

    const roundtrip = scheduleDocumentForMcpEditPlan(
      documentToJsonString(snapshotToDocument(current)),
    );
    expect(roundtrip.ok).toBe(true);
    if (!roundtrip.ok) return;
    expect(
      findTaskInDocument(
        roundtrip.document.categories,
        roundtrip.document.outline,
        review,
      ),
    ).not.toBeNull();
    const deleted = applyMcpEditPlanOps(
      roundtrip.document,
      [{ type: "deleteTask", taskId: review }],
      [],
    );
    expect(deleted.ok).toBe(true);
  });
});

describe("edit_plan bubble ops", () => {
  function docWithTaskBubble(
    text: string,
    extra?: Partial<{
      dx: number;
      dy: number;
      width: number;
      attach: { side: "top" | "right" | "bottom" | "left"; ratio: number };
    }>,
  ): ScheduleDocument {
    const bubbleId = "a1000001-0000-4000-8000-000000000001";
    return {
      ...documentFromCategories(baseCategories()),
      bubbles: [
        {
          id: bubbleId,
          target: { kind: "row", id: TASK_A },
          attach: extra?.attach ?? { side: "right", ratio: 0.5 },
          dx: extra?.dx ?? 12,
          dy: extra?.dy ?? -40,
          width: extra?.width ?? 160,
          text,
        },
      ],
    };
  }

  // feature: MCP-01
  it("addBubble uses defaults and appends", () => {
    const doc = documentFromCategories(baseCategories());
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "メモ",
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
        },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const bubble = result.document.bubbles?.[0];
    expect(bubble?.text).toBe("メモ");
    expect(bubble?.attach).toEqual({ side: "right", ratio: 0.5 });
    expect(bubble?.dx).toBe(12);
    expect(bubble?.dy).toBe(-40);
    expect(bubble?.width).toBe(160);
    expect(bubble?.target).toEqual({ kind: "row", id: TASK_A });
  });

  // feature: MCP-01, EDIT-24
  it("parseMcpEditPlan_updateBubbleSetsAttach", () => {
    const doc = docWithTaskBubble("old");
    const bubbleId = doc.bubbles![0]!.id;
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId,
          side: "left",
          ratio: 0,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.document.bubbles?.[0]?.attach).toEqual({
      side: "left",
      ratio: 0,
    });
  });

  // feature: MCP-01, EDIT-24
  it("parseMcpEditPlan_rejectsRatioOutOfRange", () => {
    const doc = docWithTaskBubble("old");
    const bubbleId = doc.bubbles![0]!.id;
    const parsed = parseMcpEditPlanOps({
      ops: [{ type: "updateBubble", bubbleId, ratio: 2 }],
    });
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    const applied = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, text: "unchanged" }],
      visibleRows,
    );
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.document.bubbles?.[0]?.attach).toEqual({
      side: "right",
      ratio: 0.5,
    });
  });

  // feature: MCP-01
  it("parse addBubble applies omitted geometry defaults", () => {
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "hi",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.ops[0]).toMatchObject({
      type: "addBubble",
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -40,
      width: 160,
    });
  });

  // feature: MCP-01
  it("rejects addBubble errors", () => {
    const cases: Array<{ op: Record<string, unknown>; message: string }> = [
      {
        op: { type: "addBubble", text: "x" },
        message: "addBubble には target と text が要ります。",
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "task", id: TASK_A },
          text: "x",
        },
        message:
          "target.kind は row、bar、milestone、predecessor、connection、または bubble です。",
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "row", id: "missing" },
          text: "x",
        },
        message: "行が見つかりません。",
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "   ",
        },
        message: "文が空です。",
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "x",
          side: "east",
        },
        message: 'side は top、right、bottom、left のいずれかです。',
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "x",
          ratio: 1.5,
        },
        message: "ratio は 0 以上 1 以下の有限数にしてください。",
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "x",
          dx: Number.NaN,
        },
        message: "dx は有限の数にしてください。",
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "x",
          dy: Number.POSITIVE_INFINITY,
        },
        message: "dy は有限の数にしてください。",
      },
      {
        op: {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "x",
          width: 71,
        },
        message: "幅は 72 以上にしてください。",
      },
      {
        op: { type: "updateBubble", bubbleId: "x" },
        message: "変える項目がありません。",
      },
      {
        op: { type: "updateBubble", bubbleId: "x", text: "   " },
        message: "文が空です。",
      },
      {
        op: {
          type: "updateBubble",
          bubbleId: "a1000001-0000-4000-8000-000000000099",
          text: "y",
        },
        message: "吹き出しが見つかりません。",
      },
      {
        op: {
          type: "deleteBubble",
          bubbleId: "a1000001-0000-4000-8000-000000000099",
        },
        message: "吹き出しが見つかりません。",
      },
    ];
    for (const { op, message } of cases) {
      const parsed = parseMcpEditPlanOps({ ops: [op] });
      if (parsed.ok) {
        const applied = applyMcpEditPlanOps(
          documentFromCategories(baseCategories()),
          parsed.ops,
          visibleRows,
        );
        expect(applied.ok, JSON.stringify(op)).toBe(false);
        if (!applied.ok) expect(applied.message).toBe(message);
      } else {
        expect(parsed.message).toBe(message);
      }
    }
  });

  // feature: MCP-01
  it("updateBubble text-only keeps array order", () => {
    const doc = docWithTaskBubble("old");
    const bubbleId = doc.bubbles![0]!.id;
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, text: "new" }],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles?.[0]?.id).toBe(bubbleId);
    expect(result.document.bubbles?.[0]?.text).toBe("new");
  });

  // feature: MCP-01
  it("updateBubble geometry moves bubble to end", () => {
    const doc: ScheduleDocument = {
      ...documentFromCategories(baseCategories()),
      bubbles: [
        {
          id: "a1000001-0000-4000-8000-000000000002",
          target: { kind: "row", id: TASK_B },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 160,
          text: "b",
        },
        {
          id: "a1000001-0000-4000-8000-000000000001",
          target: { kind: "row", id: TASK_A },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
          text: "a",
        },
      ],
    };
    const result = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "updateBubble",
          bubbleId: "a1000001-0000-4000-8000-000000000001",
          dx: 20,
        },
      ],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const ids = result.document.bubbles?.map((b) => b.id);
    expect(ids).toEqual([
      "a1000001-0000-4000-8000-000000000002",
      "a1000001-0000-4000-8000-000000000001",
    ]);
  });

  it("updateBubble_fillNormalizesToLowercaseRrggbb", () => {
    const doc = docWithTaskBubble("x");
    const bubbleId = doc.bubbles![0]!.id;
    const updateResult = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "updateBubble",
          bubbleId,
          fill: "#ABC",
          textColor: "#123",
        },
      ],
      visibleRows,
    );
    expect(updateResult.ok).toBe(true);
    if (!updateResult.ok) return;
    const updated = updateResult.document.bubbles?.[0];
    expect(updated?.fill).toBe("#aabbcc");
    expect(updated?.textColor).toBe("#112233");

    const addDoc = documentFromCategories(baseCategories());
    const addResult = applyMcpEditPlanOps(
      addDoc,
      [
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "色",
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
          fill: "#ABC",
          textColor: "#123",
        },
      ],
      visibleRows,
    );
    expect(addResult.ok).toBe(true);
    if (!addResult.ok) return;
    const added = addResult.document.bubbles?.[0];
    expect(added?.fill).toBe("#aabbcc");
    expect(added?.textColor).toBe("#112233");
  });

  it("updateBubble_rejectsBadFillWithoutMutation", () => {
    const doc = docWithTaskBubble("x");
    const bubbleId = doc.bubbles![0]!.id;
    const before = structuredClone(doc);
    const parsed = parseMcpEditPlanOps({
      ops: [{ type: "updateBubble", bubbleId, fill: "red" }],
    });
    expect(parsed.ok).toBe(false);
    expect(doc).toEqual(before);
  });

  it("updateBubble_styleKeepsArrayOrder", () => {
    const doc: ScheduleDocument = {
      ...documentFromCategories(baseCategories()),
      bubbles: [
        {
          id: "a1000001-0000-4000-8000-000000000002",
          target: { kind: "row", id: TASK_B },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 160,
          text: "b",
        },
        {
          id: "a1000001-0000-4000-8000-000000000001",
          target: { kind: "row", id: TASK_A },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
          text: "a",
          fill: "#111111",
        },
      ],
    };
    const bubbleId = "a1000001-0000-4000-8000-000000000001";
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, fill: "#222222" }],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles?.map((b) => b.id)).toEqual([
      "a1000001-0000-4000-8000-000000000002",
      bubbleId,
    ]);
  });

  it("updateBubble_nullFillRemovesKey", () => {
    const doc = docWithTaskBubble("x");
    const bubbleId = doc.bubbles![0]!.id;
    doc.bubbles![0]!.fill = "#aabbcc";
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, fill: null }],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles?.[0]?.fill).toBeUndefined();
  });

  it("updateBubble_acceptsBoldAndFontSize", () => {
    const doc = docWithTaskBubble("x");
    const bubbleId = doc.bubbles![0]!.id;
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, bold: true, fontSize: "lg" }],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles?.[0]?.bold).toBe(true);
    expect(result.document.bubbles?.[0]?.fontSize).toBe("lg");
  });

  it("updateBubble_rejectsInvalidFontSize", () => {
    const doc = docWithTaskBubble("x");
    const bubbleId = doc.bubbles![0]!.id;
    const before = structuredClone(doc);
    const parsed = parseMcpEditPlanOps({
      ops: [{ type: "updateBubble", bubbleId, fontSize: "xl" }],
    });
    expect(parsed.ok).toBe(false);
    expect(doc).toEqual(before);
  });

  it("updateBubble_acceptsTextAlignAndNullClears", () => {
    const doc = docWithTaskBubble("x");
    const bubbleId = doc.bubbles![0]!.id;
    const centered = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, textAlign: "center" }],
      visibleRows,
    );
    expect(centered.ok).toBe(true);
    if (!centered.ok) return;
    expect(centered.document.bubbles?.[0]?.textAlign).toBe("center");
    const cleared = applyMcpEditPlanOps(
      centered.document,
      [{ type: "updateBubble", bubbleId, textAlign: null }],
      visibleRows,
    );
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    expect(cleared.document.bubbles?.[0]?.textAlign).toBeUndefined();
  });

  it("updateBubble_nullRemovesBoldAndFontSize", () => {
    const doc = docWithTaskBubble("x");
    const bubbleId = doc.bubbles![0]!.id;
    doc.bubbles![0]!.bold = true;
    doc.bubbles![0]!.fontSize = "sm";
    const result = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, bold: null, fontSize: null }],
      visibleRows,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.bubbles?.[0]?.bold).toBeUndefined();
    expect(result.document.bubbles?.[0]?.fontSize).toBeUndefined();
  });

  // feature: MCP-01
  it("add then update in one call is one undo step", () => {
    const fixedBubbleId = "b2000001-0000-4000-8000-000000000001";
    const idSpy = vi
      .spyOn(tasksModule, "uniqueScheduleId")
      .mockReturnValue(fixedBubbleId);

    function snapshotFrom(doc: ScheduleDocument) {
      return {
        title: doc.title,
        categories: cloneCategories(doc.categories),
        milestoneGroups: doc.milestoneGroups.map((g) => ({ ...g })),
        milestones: doc.milestones.map((m) => ({ ...m })),
        connections: cloneConnections(doc.connections),
        bubbles: cloneBubbles(doc.bubbles),
      };
    }
    let history = createDocumentHistory();
    let current: DocumentSnapshot = snapshotFrom(
      documentFromCategories(baseCategories()),
    );
    const baseDoc = (): ScheduleDocument => ({
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: current.title,
      categories: current.categories,
      milestoneGroups: current.milestoneGroups,
      milestones: current.milestones,
      connections: current.connections,
      bubbles: current.bubbles,
      levels: current.levels,
      outline: current.outline,
    });
    const applyOps = (ops: readonly McpEditPlanOp[]) => {
      const applied = applyMcpEditPlanOps(baseDoc(), ops, visibleRows);
      expect(applied.ok).toBe(true);
      if (!applied.ok) throw new Error(applied.message);
      const next = snapshotFrom(applied.document);
      const pushed = pushDocumentHistory(history, current, next);
      expect(pushed?.applied).toBeTruthy();
      if (!pushed?.applied) throw new Error("history not pushed");
      history = pushed.history;
      current = pushed.applied;
    };

    applyOps([
      {
        type: "addBubble",
        target: { kind: "row", id: TASK_A },
        text: "first",
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 12,
        dy: -40,
        width: 160,
      },
      {
        type: "updateBubble",
        bubbleId: fixedBubbleId,
        text: "second",
      },
    ]);
    expect(current.bubbles?.[0]?.text).toBe("second");
    expect(history.past.length).toBe(1);
    const undone = undoDocumentHistory(history, current);
    expect(undone).not.toBeNull();
    expect(
      snapshotsEqual(
        undone!.snapshot,
        snapshotFrom(documentFromCategories(baseCategories())),
      ),
    ).toBe(true);

    const docBeforeFail = documentFromCategories(baseCategories());
    const failed = applyMcpEditPlanOps(
      docBeforeFail,
      [
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "ok",
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
        },
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_B },
          text: "   ",
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
        },
      ],
      visibleRows,
    );
    expect(failed.ok).toBe(false);
    expect(docBeforeFail.bubbles).toBeUndefined();
    idSpy.mockRestore();
  });

  // feature: MCP-01
  it("no-op update does not push history", () => {
    const doc = docWithTaskBubble("same");
    const bubbleId = doc.bubbles![0]!.id;
    const current = {
      title: doc.title,
      categories: cloneCategories(doc.categories),
      milestoneGroups: doc.milestoneGroups.map((g) => ({ ...g })),
      milestones: doc.milestones.map((m) => ({ ...m })),
      connections: cloneConnections(doc.connections),
      bubbles: cloneBubbles(doc.bubbles),
    };
    const history = createDocumentHistory();
    const applied = applyMcpEditPlanOps(
      doc,
      [{ type: "updateBubble", bubbleId, text: "same" }],
      visibleRows,
    );
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const pushed = pushDocumentHistory(
      history,
      current,
      {
        ...current,
        bubbles: cloneBubbles(applied.document.bubbles),
      },
    );
    expect(pushed?.applied).toBeNull();
  });

  // feature: MCP-01
  it("mixes setTaskDates with bubble ops atomically", () => {
    const doc = documentFromCategories(baseCategories());
    const failed = applyMcpEditPlanOps(
      doc,
      [
        {
          type: "setTaskDates",
          taskId: TASK_A,
          start: "2026-06-02",
          end: "2026-06-01",
        },
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_A },
          text: "x",
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
        },
      ],
      visibleRows,
    );
    expect(failed.ok).toBe(false);
    expect(doc.bubbles).toBeUndefined();
    expect(doc.categories[0].groups[0].tasks[0].start).toBe("2026-04-01");
  });

  const BUBBLE_PARENT = "b1000001-0000-4000-8000-000000000001";
  const BUBBLE_CHILD = "b1000002-0000-4000-8000-000000000002";
  const BUBBLE_GRAND = "b1000003-0000-4000-8000-000000000003";

  function docWithBubbleChain(): ScheduleDocument {
    return {
      ...documentFromCategories(baseCategories()),
      bubbles: [
        {
          id: BUBBLE_PARENT,
          target: { kind: "row", id: TASK_A },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: -40,
          width: 160,
          text: "親",
        },
        {
          id: BUBBLE_CHILD,
          target: { kind: "bubble", id: BUBBLE_PARENT },
          attach: { side: "top" as const, ratio: 0.5 },
          dx: 4,
          dy: -20,
          width: 120,
          text: "子",
        },
        {
          id: BUBBLE_GRAND,
          target: { kind: "bubble", id: BUBBLE_CHILD },
          attach: { side: "left" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 100,
          text: "孫",
        },
      ],
    };
  }

  // feature: MCP-01, EDIT-24
  it("parseMcpEditPlan_cycleRejectsWholeCall", () => {
    const doc = docWithBubbleChain();
    const before = JSON.stringify(doc.bubbles);
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId: BUBBLE_PARENT,
          target: { kind: "bubble", id: BUBBLE_CHILD },
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(false);
    expect(JSON.stringify(doc.bubbles)).toBe(before);
  });

  // feature: MCP-01, EDIT-24
  it("parseMcpEditPlan_addBubbleAcceptsBubbleTarget", () => {
    const doc = docWithBubbleChain();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "bubble", id: BUBBLE_PARENT },
          text: "子の弟",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const added = applied.document.bubbles?.find((item) => item.text === "子の弟");
    expect(added?.target).toEqual({ kind: "bubble", id: BUBBLE_PARENT });
  });

  it("parseMcpEditPlan_addBubbleAcceptsBarTarget", () => {
    const doc = docWithBubbleChain();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "bar", id: TASK_A },
          text: "バーに付く",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const added = applied.document.bubbles?.find((item) => item.text === "バーに付く");
    expect(added?.target).toEqual({ kind: "bar", id: TASK_A });
  });

  // feature: EDIT-24, MCP-01
  it("parseMcpEditPlan_addBubbleAcceptsMilestoneTarget", () => {
    const MS = "f1000001-0000-4000-8000-000000000001";
    const doc: ScheduleDocument = {
      ...docWithBubbleChain(),
      milestoneGroups: [{ id: "mg1", name: "G" }],
      milestones: [
        {
          id: MS,
          name: "星",
          date: "2026-04-01",
          confidence: "committed",
          groupId: "mg1",
        },
      ],
    };
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "milestone", id: MS },
          text: "マイルストンに付く",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const added = applied.document.bubbles?.find(
      (item) => item.text === "マイルストンに付く",
    );
    expect(added?.target).toEqual({ kind: "milestone", id: MS });
  });

  it("parseMcpEditPlan_addBubbleAcceptsPredecessorTarget", () => {
    const pred = tryMcpSetPredecessors(docWithBubbleChain(), TASK_B, [TASK_A]);
    expect(pred.ok).toBe(true);
    if (!pred.ok) return;
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "predecessor", id: TASK_B, peer: TASK_A },
          text: "前後線",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(pred.document, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const added = applied.document.bubbles?.find((item) => item.text === "前後線");
    expect(added?.target).toEqual({
      kind: "predecessor",
      id: TASK_B,
      peer: TASK_A,
    });
  });

  // feature: EDIT-24, MCP-01
  it("parseMcpEditPlan_rejectsPredecessorWithoutPeer", () => {
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "predecessor", id: TASK_B },
          text: "x",
        },
      ],
    });
    expect(parsed.ok).toBe(false);
  });

  it("parseMcpEditPlan_addBubbleRejectsMissingPredecessorLink", () => {
    const doc = docWithBubbleChain();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "predecessor", id: TASK_B, peer: TASK_A },
          text: "x",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(false);
  });

  // feature: EDIT-24, MCP-01
  it("parseMcpEditPlan_rejectsUnknownBubbleTargetKind", () => {
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "widget", id: TASK_A },
          text: "x",
        },
      ],
    });
    expect(parsed.ok).toBe(false);
  });

  // feature: EDIT-24, MCP-01
  it("parseMcpEditPlan_updateBubbleSetsPredecessorPeer", () => {
    const pred = tryMcpSetPredecessors(docWithBubbleChain(), TASK_B, [TASK_A]);
    expect(pred.ok).toBe(true);
    if (!pred.ok) return;
    const addParsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "predecessor", id: TASK_B, peer: TASK_A },
          text: "t",
        },
      ],
    });
    expect(addParsed.ok).toBe(true);
    if (!addParsed.ok) return;
    const added = applyMcpEditPlanOps(pred.document, addParsed.ops, visibleRows);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const bubbleId = added.document.bubbles?.find(
      (item) => item.target.kind === "predecessor",
    )?.id;
    expect(bubbleId).toBeDefined();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId: bubbleId!,
          target: { kind: "predecessor", id: TASK_B, peer: TASK_A },
          side: "bottom",
          ratio: 0.25,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const updated = applyMcpEditPlanOps(added.document, parsed.ops, visibleRows);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    const bubble = updated.document.bubbles?.find((item) => item.id === bubbleId);
    expect(bubble?.attach).toEqual({ side: "bottom", ratio: 0.25 });
  });

  // feature: EDIT-24, MCP-01
  it("parseMcpEditPlan_updateBubbleSetsConnectionPair", () => {
    const connDoc: ScheduleDocument = {
      ...docWithBubbleChain(),
      connections: [{ label: "関連", taskIds: [TASK_A, TASK_B] }],
    };
    const addParsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "addBubble",
          target: { kind: "connection", id: TASK_A, peer: TASK_B },
          text: "繋がり線",
        },
      ],
    });
    expect(addParsed.ok).toBe(true);
    if (!addParsed.ok) return;
    const added = applyMcpEditPlanOps(connDoc, addParsed.ops, visibleRows);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const bubbleId = added.document.bubbles?.find(
      (item) => item.target.kind === "connection",
    )?.id;
    expect(bubbleId).toBeDefined();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId: bubbleId!,
          target: { kind: "connection", id: TASK_A, peer: TASK_B },
          side: "top",
          ratio: 0.4,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const updated = applyMcpEditPlanOps(added.document, parsed.ops, visibleRows);
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    const bubble = updated.document.bubbles?.find((item) => item.id === bubbleId);
    expect(bubble?.target).toEqual({
      kind: "connection",
      id: TASK_A,
      peer: TASK_B,
    });
    expect(bubble?.attach).toEqual({ side: "top", ratio: 0.4 });
  });

  // feature: EDIT-24, MCP-01
  it("parseMcpEditPlan_updateBubbleSetsMilestoneAttach", () => {
    const MS = "f1000001-0000-4000-8000-000000000001";
    const doc: ScheduleDocument = {
      ...docWithBubbleChain(),
      milestoneGroups: [{ id: "mg1", name: "G" }],
      milestones: [
        {
          id: MS,
          name: "星",
          date: "2026-04-01",
          confidence: "committed",
          groupId: "mg1",
        },
      ],
    };
    const bubbleId = doc.bubbles![0]!.id;
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId,
          target: { kind: "milestone", id: MS },
          side: "right",
          ratio: 0.5,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const updated = applied.document.bubbles?.find((item) => item.id === bubbleId);
    expect(updated?.target).toEqual({ kind: "milestone", id: MS });
    expect(updated?.attach).toEqual({ side: "right", ratio: 0.5 });
  });

  // feature: EDIT-24, MCP-01
  it("parseMcpEditPlan_updateBubbleSetsBarAttach", () => {
    const doc = docWithBubbleChain();
    const bubbleId = doc.bubbles![0]!.id;
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId,
          target: { kind: "bar", id: TASK_A },
          side: "bottom",
          ratio: 0.25,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const updated = applied.document.bubbles?.find((item) => item.id === bubbleId);
    expect(updated?.target).toEqual({ kind: "bar", id: TASK_A });
    expect(updated?.attach).toEqual({ side: "bottom", ratio: 0.25 });
  });

  // feature: MCP-01, EDIT-24
  it("parseMcpEditPlan_updateBubblePreservesOmittedDxDyOnBubbleTarget", () => {
    const doc = docWithBubbleChain();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId: BUBBLE_CHILD,
          target: { kind: "bubble", id: BUBBLE_PARENT },
          text: "子の文だけ",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const beforeChild = doc.bubbles?.find((item) => item.id === BUBBLE_CHILD);
    expect(beforeChild?.dx).toBe(4);
    expect(beforeChild?.dy).toBe(-20);
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const child = applied.document.bubbles?.find(
      (item) => item.id === BUBBLE_CHILD,
    );
    expect(child?.dx).toBe(4);
    expect(child?.dy).toBe(-20);
    expect(child?.text).toBe("子の文だけ");
  });

  // feature: MCP-01, EDIT-24
  it("parseMcpEditPlan_updateBubbleSelfTargetRejectsWholeCall", () => {
    const doc = docWithBubbleChain();
    const before = JSON.stringify(doc.bubbles);
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "updateBubble",
          bubbleId: BUBBLE_CHILD,
          target: { kind: "bubble", id: BUBBLE_CHILD },
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(false);
    expect(JSON.stringify(doc.bubbles)).toBe(before);
  });

  // feature: MCP-01, EDIT-24
  it("deleteBubble_withChildren_deletesWithoutAttached", () => {
    const doc = docWithBubbleChain();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "deleteBubble",
          bubbleId: BUBBLE_PARENT,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const before = JSON.stringify(doc.bubbles);
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.document.bubbles).toBeUndefined();
    expect(JSON.stringify(doc.bubbles)).toBe(before);
  });

  // feature: EDIT-10, MCP-01, EDIT-24
  it("deleteBubble_deleteRemovesDescendants", () => {
    const doc = docWithBubbleChain();
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "deleteBubble",
          bubbleId: BUBBLE_PARENT,
          attached: "delete",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const before = JSON.stringify(doc.bubbles);
    const applied = applyMcpEditPlanOps(doc, parsed.ops, visibleRows);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.document.bubbles).toBeUndefined();
    expect(JSON.stringify(doc.bubbles)).toBe(before);
  });

  // feature: EDIT-10, MCP-01, EDIT-24
  it("deleteBubble_rejectsAttachedKeep", () => {
    const doc = docWithBubbleChain();
    const before = JSON.stringify(doc.bubbles);
    const parsed = parseMcpEditPlanOps({
      ops: [
        {
          type: "deleteBubble",
          bubbleId: BUBBLE_PARENT,
          attached: "keep",
        },
      ],
    });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.message).toContain("keep");
    }
    expect(JSON.stringify(doc.bubbles)).toBe(before);
  });
});
