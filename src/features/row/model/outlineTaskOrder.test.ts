import { describe, expect, it } from "vitest";
import { computeVisibleRows, hierarchyCollapseKey } from "./rows";
import {
  canReorderTaskInOutlineParent,
  resolveOutlineTaskDropTarget,
  resolveTaskDropTargetWithOutline,
} from "./outlineTaskOrder";
import { resolveTaskDropTarget } from "./taskOrder";
import type {
  Category,
  OutlineRoot,
  ScheduleLevelDef,
  Task,
} from "../../../core/schedule/types";
import type { VisibleRow } from "./visibleRow";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";

const T1 = "00000000-0000-4000-8000-0000000000t1";
const T2 = "00000000-0000-4000-8000-0000000000t2";
const T3 = "00000000-0000-4000-8000-0000000000t3";

const P1 = "00000000-0000-4000-8000-0000000000p1";
const P2 = "00000000-0000-4000-8000-0000000000p2";
const Pempty = "00000000-0000-4000-8000-0000000000pe";
const A = "00000000-0000-4000-8000-0000000000a1";
const B = "00000000-0000-4000-8000-0000000000a2";
const C = "00000000-0000-4000-8000-0000000000a3";
const D = "00000000-0000-4000-8000-0000000000a4";

const TASK_A = "task-a";
const TASK_B = "task-b";
const TASK_C = "task-c";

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

const levels1: ScheduleLevelDef[] = [{ name: "タスク", meaning: "作業" }];
const levels2: ScheduleLevelDef[] = [
  { name: "まとまり", meaning: "まとまり" },
  { name: "タスク", meaning: "作業" },
];
const levels3: ScheduleLevelDef[] = [
  { name: "事業", meaning: "事業" },
  { name: "工程", meaning: "工程" },
  { name: "タスク", meaning: "タスク" },
];

function task(id: string, name: string): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-05",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

const outline1: OutlineRoot = [task(T1, "A"), task(T2, "B"), task(T3, "C")];

const outline2: OutlineRoot = [
  {
    id: P1,
    name: "北",
    children: [task(A, "A"), task(B, "B"), task(C, "C")],
  },
  {
    id: P2,
    name: "南",
    children: [task(D, "D")],
  },
  {
    id: Pempty,
    name: "空",
    children: [],
  },
];

const outline3: OutlineRoot = [
  {
    id: "top-1",
    name: "事業",
    children: [
      {
        id: "mid-1",
        name: "工程",
        children: [task(TASK_A, "A"), task(TASK_B, "B")],
      },
      {
        id: "mid-2",
        name: "工程2",
        children: [task(TASK_C, "C")],
      },
    ],
  },
];

function visibleRowsForOutline(
  outline: OutlineRoot,
  levels: ScheduleLevelDef[],
  levelCount: number,
  filterOverrides?: Partial<ScheduleFilters>,
  collapsed: ReadonlySet<string> = new Set(),
): VisibleRow[] {
  return computeVisibleRows(
    [],
    { ...filters, ...filterOverrides },
    collapsed,
    "2026-04-01",
    null,
    32,
    null,
    undefined,
    {
      levels,
      outline,
      useLegacyCategoryRows: false,
      levelCount,
    },
  );
}

function legacyCategories(): Category[] {
  return [
    {
      id: "c1",
      name: "設計",
      groups: [
        { id: "g1", name: "上流", tasks: [task(A, "A"), task(B, "B")] },
        { id: "g2", name: "詳細", tasks: [task(D, "D")] },
      ],
    },
  ];
}

function legacyVisibleRows(): VisibleRow[] {
  return computeVisibleRows(
    legacyCategories(),
    filters,
    new Set(),
    "2026-04-01",
    null,
    32,
  );
}

function dummyLegacyResolve() {
  return { targetGroupId: "legacy", insertIndex: 7 };
}

function swapTaskRowsInOrder(
  rows: readonly VisibleRow[],
  taskIdA: string,
  taskIdB: string,
): VisibleRow[] {
  const next = rows.map((row) => ({ ...row }));
  const indexA = next.findIndex(
    (row) => row.type === "task" && row.task.id === taskIdA,
  );
  const indexB = next.findIndex(
    (row) => row.type === "task" && row.task.id === taskIdB,
  );
  if (indexA < 0 || indexB < 0) return next;
  const temp = next[indexA]!;
  next[indexA] = next[indexB]!;
  next[indexB] = temp;
  return next;
}

describe("canReorderTaskInOutlineParent", () => {
  // feature: EDIT-15
  it("returns true when every sibling in the outline parent is visible", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(canReorderTaskInOutlineParent(outline2, 2, A, rows)).toBe(true);
  });

  // feature: EDIT-15
  it("returns false when a sibling task is filtered out", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2, { search: "A" });
    expect(rows.some((row) => row.type === "task" && row.task.id === A)).toBe(
      true,
    );
    expect(rows.some((row) => row.type === "task" && row.task.id === B)).toBe(
      false,
    );
    expect(rows.some((row) => row.type === "task" && row.task.id === C)).toBe(
      false,
    );
    expect(canReorderTaskInOutlineParent(outline2, 2, A, rows)).toBe(false);
  });

  // feature: EDIT-15
  it("returns false when visible task order differs from the outline", () => {
    const rows = visibleRowsForOutline(outline3, levels3, 3);
    expect(canReorderTaskInOutlineParent(outline3, 3, TASK_A, rows)).toBe(
      true,
    );
    const swapped = swapTaskRowsInOrder(rows, TASK_A, TASK_B);
    const indexAUnswapped = rows.findIndex(
      (row) => row.type === "task" && row.task.id === TASK_A,
    );
    const indexBUnswapped = rows.findIndex(
      (row) => row.type === "task" && row.task.id === TASK_B,
    );
    const indexASwapped = swapped.findIndex(
      (row) => row.type === "task" && row.task.id === TASK_A,
    );
    const indexBSwapped = swapped.findIndex(
      (row) => row.type === "task" && row.task.id === TASK_B,
    );
    expect(indexAUnswapped).not.toBe(indexASwapped);
    expect(indexBUnswapped).not.toBe(indexBSwapped);
    expect(canReorderTaskInOutlineParent(outline3, 3, TASK_A, swapped)).toBe(
      false,
    );
  });

  // feature: EDIT-15
  it("returns false for an unknown task id", () => {
    const rows = visibleRowsForOutline(outline1, levels1, 1);
    expect(canReorderTaskInOutlineParent(outline1, 1, T2, rows)).toBe(true);
    expect(canReorderTaskInOutlineParent(outline1, 1, "missing", rows)).toBe(
      false,
    );
  });

  // feature: EDIT-15
  it("returns true for a one-level outline when every task is visible", () => {
    const rows = visibleRowsForOutline(outline1, levels1, 1);
    expect(canReorderTaskInOutlineParent(outline1, 1, T2, rows)).toBe(true);
  });
});

describe("resolveOutlineTaskDropTarget", () => {
  // feature: EDIT-15
  it("places a one-level downward move after the dragged task is removed", () => {
    const rows = visibleRowsForOutline(outline1, levels1, 1);
    expect(
      resolveOutlineTaskDropTarget(90, 32, T1, outline1, 1, rows, false),
    ).toEqual({ targetGroupId: T1, insertIndex: 2 });
  });

  // feature: EDIT-15
  it("places a same-parent move at the index after the dragged task is removed", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveOutlineTaskDropTarget(80, 32, A, outline2, 2, rows, false),
    ).toEqual({ targetGroupId: P1, insertIndex: 1 });
  });

  // feature: EDIT-15
  // spec: EDIT-15-OUTLINE-DROP
  it("inserts at the start when dropped on the open parent header", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveOutlineTaskDropTarget(8, 32, A, outline2, 2, rows, false),
    ).toEqual({ targetGroupId: P1, insertIndex: 0 });
  });

  // feature: EDIT-15
  it("rejects a cross-parent drop when it is not allowed", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveOutlineTaskDropTarget(136, 32, A, outline2, 2, rows, true),
    ).toEqual({ targetGroupId: P2, insertIndex: 0 });
    expect(
      resolveOutlineTaskDropTarget(136, 32, A, outline2, 2, rows, false),
    ).toBeNull();
  });

  // feature: EDIT-15
  it("inserts at the start of another parent header when cross-parent is allowed", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveOutlineTaskDropTarget(136, 32, A, outline2, 2, rows, true),
    ).toEqual({ targetGroupId: P2, insertIndex: 0 });
  });

  // feature: EDIT-15
  it("inserts after another parent task when dropped on its lower half", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveOutlineTaskDropTarget(180, 32, A, outline2, 2, rows, true),
    ).toEqual({ targetGroupId: P2, insertIndex: 1 });
  });

  // feature: EDIT-15
  it("inserts at the start of an empty open parent", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveOutlineTaskDropTarget(200, 32, A, outline2, 2, rows, true),
    ).toEqual({ targetGroupId: Pempty, insertIndex: 0 });
  });

  // feature: EDIT-15
  // spec: EDIT-15-OUTLINE-DROP
  it("does not drop into a collapsed outline parent", () => {
    const rows = visibleRowsForOutline(
      outline2,
      levels2,
      2,
      undefined,
      new Set([hierarchyCollapseKey(P2)]),
    );
    const p2Row = rows.find(
      (row) => row.type === "hierarchy" && row.id === P2,
    );
    expect(p2Row?.type === "hierarchy" && p2Row.y === 128).toBe(true);
    expect(p2Row?.type === "hierarchy" && p2Row.collapsed).toBe(true);
    if (p2Row?.type === "hierarchy") {
      expect(136 >= p2Row.y && 136 < p2Row.y + 32).toBe(true);
    }
    const expandedRows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveOutlineTaskDropTarget(136, 32, A, outline2, 2, expandedRows, true),
    ).toEqual({ targetGroupId: P2, insertIndex: 0 });
    expect(
      resolveOutlineTaskDropTarget(136, 32, A, outline2, 2, rows, true),
    ).toBeNull();
  });

  // feature: EDIT-15
  it("does not drop onto a non-parent outline header", () => {
    const rows = visibleRowsForOutline(outline3, levels3, 3);
    const topRow = rows.find(
      (row) => row.type === "hierarchy" && row.id === "top-1",
    );
    expect(topRow?.type === "hierarchy" && topRow.y === 0).toBe(true);
    if (topRow?.type === "hierarchy") {
      expect(4 >= topRow.y && 4 < topRow.y + 32).toBe(true);
    }
    expect(
      resolveOutlineTaskDropTarget(4, 32, TASK_A, outline3, 3, rows, true),
    ).toBeNull();
  });

  // feature: EDIT-15
  it("inserts at the start of a three-level task parent header", () => {
    const rows = visibleRowsForOutline(outline3, levels3, 3);
    expect(
      resolveOutlineTaskDropTarget(36, 32, TASK_A, outline3, 3, rows, false),
    ).toEqual({ targetGroupId: "mid-1", insertIndex: 0 });
  });

  // feature: EDIT-15
  it("returns null when the pointer is outside every row", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    const contentY = 400;
    const rowHeight = 32;
    for (const row of rows) {
      expect(row.y <= contentY && contentY < row.y + rowHeight).toBe(false);
    }
    expect(
      resolveOutlineTaskDropTarget(400, 32, A, outline2, 2, rows, true),
    ).toBeNull();
  });
});

describe("resolveTaskDropTargetWithOutline", () => {
  // feature: EDIT-15
  it("uses the outline resolver when outline storage is on", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveTaskDropTargetWithOutline(
        80,
        32,
        A,
        [],
        rows,
        outline2,
        2,
        true,
        false,
        () => dummyLegacyResolve(),
      ),
    ).toEqual({ targetGroupId: P1, insertIndex: 1 });
  });

  // feature: EDIT-15
  it("falls back to the legacy resolver when outline is empty", () => {
    const rows = visibleRowsForOutline(outline1, levels1, 1);
    expect(
      resolveTaskDropTargetWithOutline(
        80,
        32,
        A,
        [],
        rows,
        [],
        2,
        true,
        false,
        () => dummyLegacyResolve(),
      ),
    ).toEqual({ targetGroupId: "legacy", insertIndex: 7 });
  });

  // feature: EDIT-15
  it("falls back to the legacy resolver when outline storage is off", () => {
    const rows = visibleRowsForOutline(outline2, levels2, 2);
    expect(
      resolveTaskDropTargetWithOutline(
        80,
        32,
        A,
        [],
        rows,
        outline2,
        2,
        false,
        false,
        () => dummyLegacyResolve(),
      ),
    ).toEqual({ targetGroupId: "legacy", insertIndex: 7 });
  });

  // feature: EDIT-15
  it("blocks a legacy cross-group drop when cross-parent is not allowed", () => {
    const cats = legacyCategories();
    const rows = legacyVisibleRows();
    const contentY = 168;
    expect(
      resolveTaskDropTargetWithOutline(
        contentY,
        32,
        A,
        cats,
        rows,
        undefined,
        3,
        false,
        true,
        resolveTaskDropTarget,
      ),
    ).toEqual({ targetGroupId: "g2", insertIndex: 0 });
    expect(
      resolveTaskDropTargetWithOutline(
        contentY,
        32,
        A,
        cats,
        rows,
        undefined,
        3,
        false,
        false,
        resolveTaskDropTarget,
      ),
    ).toBeNull();
  });

  // feature: EDIT-15
  it("keeps a legacy same-group drop when cross-parent is not allowed", () => {
    const cats = legacyCategories();
    const rows = legacyVisibleRows();
    expect(
      resolveTaskDropTargetWithOutline(
        80,
        32,
        A,
        cats,
        rows,
        undefined,
        3,
        false,
        false,
        resolveTaskDropTarget,
      ),
    ).toEqual({ targetGroupId: "g1", insertIndex: 0 });
  });
});
