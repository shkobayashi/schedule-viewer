import { describe, expect, it } from "vitest";
import { isOutlineBranch, isTaskNode } from "../../../core/schedule/hierarchy";
import type {
  Milestone,
  OutlineBranch,
  OutlineRoot,
  Task,
} from "../../../core/schedule/types";
import type { TaskEditPatch } from "../../task-edit/model/tasks";
import {
  addTaskTagInOutline,
  applyTaskEditInOutline,
  collectOutlineIds,
  dropPredecessorLinkInOutline,
  findOutlineTaskOwner,
  findTaskInOutline,
  insertTaskAfterInOutline,
  insertTaskInOutline,
  moveTaskToOutlineParent,
  outlineAfterDuplicate,
  outlineAfterTaskEdit,
  removeTaskFromOutline,
  removeTaskTagInOutline,
  reorderTaskInOutlineParent,
  tasksInOutlineParent,
  tryAddPredecessorLinkInOutline,
  updateTaskInOutline,
} from "./outlineTasks";

const TASK_A = "e2000001-0000-4000-8000-000000000001";
const TASK_B = "e2000001-0000-4000-8000-000000000002";
const TASK_C = "e2000001-0000-4000-8000-000000000003";
const TASK_D = "e2000001-0000-4000-8000-000000000004";
const TASK_NEW = "e2000001-0000-4000-8000-000000000099";
const BRANCH_TOP = "b2000001-0000-4000-8000-000000000001";
const BRANCH_LEFT = "b2000001-0000-4000-8000-000000000002";
const BRANCH_RIGHT = "b2000001-0000-4000-8000-000000000003";
const BRANCH_EMPTY = "b2000001-0000-4000-8000-000000000004";
const BRANCH_NESTED_ONLY = "b2000001-0000-4000-8000-000000000005";
const MISSING = "e2000001-0000-4000-8000-00000000ffff";
const MILESTONE = "f2000001-0000-4000-8000-000000000001";

function task(id: string, name: string, extra: Partial<Task> = {}): Task {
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
    ...extra,
  };
}

function branch(
  id: string,
  name: string,
  children: OutlineBranch["children"],
): OutlineBranch {
  return { id, name, children };
}

function twoLevelOutline(): OutlineRoot {
  return [
    branch(BRANCH_LEFT, "左", [
      task(TASK_A, "調査A"),
      task(TASK_B, "調査B"),
    ]),
    branch(BRANCH_RIGHT, "右", [task(TASK_C, "調査C")]),
    branch(BRANCH_EMPTY, "空", []),
  ];
}

function threeLevelOutline(): OutlineRoot {
  return [
    branch(BRANCH_TOP, "上", [
      branch(BRANCH_LEFT, "左", [
        task(TASK_A, "調査A"),
        task(TASK_B, "調査B"),
      ]),
      branch(BRANCH_NESTED_ONLY, "入れ子だけ", [
        branch(BRANCH_RIGHT, "右", [task(TASK_C, "調査C")]),
      ]),
    ]),
  ];
}

function oneLevelOutline(): OutlineRoot {
  return [task(TASK_A, "調査A"), task(TASK_B, "調査B"), task(TASK_C, "調査C")];
}

function taskIds(outline: OutlineRoot): string[] {
  const ids: string[] = [];
  const walk = (nodes: OutlineRoot) => {
    for (const node of nodes) {
      if (isTaskNode(node)) {
        ids.push(node.id);
        continue;
      }
      walk(node.children);
    }
  };
  walk(outline);
  return ids;
}

function siblingIds(
  outline: OutlineRoot,
  parentBranchId: string | null,
  levelCount: number,
): string[] {
  return tasksInOutlineParent(outline, parentBranchId, levelCount).map(
    (item) => item.id,
  );
}

function patch(partial: Partial<TaskEditPatch> = {}): TaskEditPatch {
  return {
    name: "調査A",
    start: "2026-04-01",
    end: "2026-04-05",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    successors: [],
    milestoneId: null,
    note: "",
    ...partial,
  };
}

const milestones: Milestone[] = [
  {
    id: MILESTONE,
    name: "審査",
    date: "2026-04-10",
    confidence: "committed",
    groupId: "g2000001-0000-4000-8000-000000000001",
  },
];

describe("outlineTasks lookups", () => {
  // feature: EDIT-21
  it("collects branch and task ids from a nested outline", () => {
    expect([...collectOutlineIds(threeLevelOutline())].sort()).toEqual(
      [
        BRANCH_LEFT,
        BRANCH_NESTED_ONLY,
        BRANCH_RIGHT,
        BRANCH_TOP,
        TASK_A,
        TASK_B,
        TASK_C,
      ].sort(),
    );
  });

  // feature: EDIT-04
  it.each([
    {
      name: "finds a nested task",
      outline: threeLevelOutline(),
      taskId: TASK_C,
      expectedName: "調査C",
    },
    {
      name: "returns null when the nested task is absent",
      outline: threeLevelOutline(),
      taskId: MISSING,
      expectedName: null,
    },
    {
      name: "returns null when a two-level outline has no matching task",
      outline: twoLevelOutline(),
      taskId: MISSING,
      expectedName: null,
    },
  ])("$name", ({ outline, taskId, expectedName }) => {
    expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
    expect(findTaskInOutline(outline, taskId)?.name ?? null).toBe(expectedName);
  });

  // feature: EDIT-15
  it.each([
    {
      name: "one-level outline owns a root task",
      outline: oneLevelOutline(),
      taskId: TASK_B,
      levelCount: 1,
      expected: { parentBranchId: null },
    },
    {
      name: "one-level outline returns null for a missing task",
      outline: oneLevelOutline(),
      taskId: MISSING,
      levelCount: 1,
      expected: null,
    },
    {
      name: "two-level outline reports the parent branch",
      outline: twoLevelOutline(),
      taskId: TASK_B,
      levelCount: 2,
      expected: { parentBranchId: BRANCH_LEFT },
    },
    {
      name: "task sitting on the outline root has a null parent",
      outline: [task(TASK_D, "根の作業"), ...twoLevelOutline()] as OutlineRoot,
      taskId: TASK_D,
      levelCount: 2,
      expected: { parentBranchId: null },
    },
    {
      name: "three-level outline reports the nested parent",
      outline: threeLevelOutline(),
      taskId: TASK_C,
      levelCount: 3,
      expected: { parentBranchId: BRANCH_RIGHT },
    },
    {
      name: "returns null when the owner is absent",
      outline: twoLevelOutline(),
      taskId: MISSING,
      levelCount: 2,
      expected: null,
    },
  ])("$name", ({ outline, taskId, levelCount, expected }) => {
    expect(findOutlineTaskOwner(outline, TASK_A, levelCount)).toEqual(
      levelCount === 1
        ? { parentBranchId: null }
        : { parentBranchId: BRANCH_LEFT },
    );
    expect(findOutlineTaskOwner(outline, taskId, levelCount)).toEqual(expected);
  });

  // feature: EDIT-15
  it.each([
    {
      name: "lists one-level root tasks",
      outline: oneLevelOutline(),
      parentBranchId: null,
      levelCount: 1,
      expected: [TASK_A, TASK_B, TASK_C],
    },
    {
      name: "lists tasks under a two-level parent",
      outline: twoLevelOutline(),
      parentBranchId: BRANCH_LEFT,
      levelCount: 2,
      expected: [TASK_A, TASK_B],
    },
    {
      name: "returns an empty list when the parent id is null",
      outline: twoLevelOutline(),
      parentBranchId: null,
      levelCount: 2,
      expected: [],
    },
    {
      name: "returns an empty list when the parent branch is missing",
      outline: twoLevelOutline(),
      parentBranchId: MISSING,
      levelCount: 2,
      expected: [],
    },
    {
      name: "finds a nested parent in a three-level outline",
      outline: threeLevelOutline(),
      parentBranchId: BRANCH_RIGHT,
      levelCount: 3,
      expected: [TASK_C],
    },
  ])("$name", ({ outline, parentBranchId, levelCount, expected }) => {
    const presentParent = levelCount === 1 ? null : BRANCH_LEFT;
    expect(
      siblingIds(outline, presentParent, levelCount).length,
    ).toBeGreaterThan(0);
    expect(siblingIds(outline, parentBranchId, levelCount)).toEqual(expected);
  });
});

describe("outlineTasks insert and update", () => {
  // feature: EDIT-08
  it.each([
    {
      name: "appends a task at the one-level root",
      outline: oneLevelOutline(),
      parentBranchId: null,
      levelCount: 1,
      expectedParentIds: [TASK_A, TASK_B, TASK_C, TASK_NEW],
    },
    {
      name: "appends after the last task in a parent",
      outline: twoLevelOutline(),
      parentBranchId: BRANCH_LEFT,
      levelCount: 2,
      expectedParentIds: [TASK_A, TASK_B, TASK_NEW],
    },
    {
      name: "appends into an empty parent",
      outline: twoLevelOutline(),
      parentBranchId: BRANCH_EMPTY,
      levelCount: 2,
      expectedParentIds: [TASK_NEW],
    },
    {
      name: "appends after a nested branch child",
      outline: [
        branch(BRANCH_LEFT, "左", [
          task(TASK_A, "調査A"),
          branch(BRANCH_RIGHT, "右", [task(TASK_C, "調査C")]),
        ]),
      ] as OutlineRoot,
      parentBranchId: BRANCH_LEFT,
      levelCount: 3,
      expectedParentIds: [TASK_A, TASK_NEW],
    },
    {
      name: "appends into a nested parent branch",
      outline: threeLevelOutline(),
      parentBranchId: BRANCH_RIGHT,
      levelCount: 3,
      expectedParentIds: [TASK_C, TASK_NEW],
    },
  ])("$name", ({ outline, parentBranchId, levelCount, expectedParentIds }) => {
    const next = insertTaskInOutline(
      outline,
      task(TASK_NEW, "追加作業"),
      parentBranchId,
      levelCount,
    );
    expect(findTaskInOutline(outline, TASK_NEW)).toBeNull();
    expect(findTaskInOutline(next, TASK_NEW)?.name).toBe("追加作業");
    expect(siblingIds(next, parentBranchId, levelCount)).toEqual(
      expectedParentIds,
    );
  });

  // feature: EDIT-08
  it("leaves the outline unchanged when a multi-level insert has no parent", () => {
    const outline = twoLevelOutline();
    expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
    const next = insertTaskInOutline(
      outline,
      task(TASK_NEW, "追加作業"),
      null,
      2,
    );
    expect(next).toBe(outline);
    expect(findTaskInOutline(next, TASK_NEW)).toBeNull();
  });

  // feature: EDIT-09
  it.each([
    {
      name: "removes a nested task and keeps the sibling",
      outline: twoLevelOutline(),
      taskId: TASK_A,
      remaining: [TASK_B, TASK_C],
    },
    {
      name: "removes a one-level root task",
      outline: oneLevelOutline(),
      taskId: TASK_B,
      remaining: [TASK_A, TASK_C],
    },
    {
      name: "keeps every task when the id is missing",
      outline: twoLevelOutline(),
      taskId: MISSING,
      remaining: [TASK_A, TASK_B, TASK_C],
    },
  ])("$name", ({ outline, taskId, remaining }) => {
    expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
    if (taskId !== MISSING) {
      expect(findTaskInOutline(outline, taskId)?.id).toBe(taskId);
    }
    const next = removeTaskFromOutline(outline, taskId);
    expect(taskIds(next)).toEqual(remaining);
    if (taskId !== MISSING) {
      expect(findTaskInOutline(next, taskId)).toBeNull();
    }
  });

  // feature: EDIT-04
  it("updates only the matching nested task name", () => {
    const outline = threeLevelOutline();
    expect(findTaskInOutline(outline, TASK_C)?.name).toBe("調査C");
    const next = updateTaskInOutline(outline, TASK_C, (current) => ({
      ...current,
      name: "調査C改",
    }));
    expect(findTaskInOutline(next, TASK_C)?.name).toBe("調査C改");
    expect(findTaskInOutline(next, TASK_A)?.name).toBe("調査A");
    expect(findTaskInOutline(outline, TASK_C)?.name).toBe("調査C");
  });
});

describe("outlineTasks edit graph", () => {
  // feature: EDIT-05
  it.each([
    {
      name: "drops a self predecessor and unknown milestone",
      outline: [
        branch(BRANCH_LEFT, "左", [
          task(TASK_A, "調査A", { predecessors: [TASK_A] }),
          task(TASK_B, "調査B"),
        ]),
      ] as OutlineRoot,
      patch: patch({
        predecessors: [TASK_A, TASK_B],
        successors: [],
        milestoneId: MISSING,
      }),
      expectedA: { predecessors: [TASK_B], milestoneId: null },
      expectedB: { predecessors: [] },
    },
    {
      name: "keeps a known milestone and writes successor links",
      outline: [
        branch(BRANCH_LEFT, "左", [
          task(TASK_A, "調査A"),
          task(TASK_B, "調査B", { predecessors: [TASK_C, TASK_A] }),
          task(TASK_C, "調査C"),
        ]),
      ] as OutlineRoot,
      patch: patch({
        predecessors: [TASK_C],
        successors: [TASK_B, TASK_C],
        milestoneId: MILESTONE,
        name: " 調査A改 ",
      }),
      expectedA: {
        name: "調査A改",
        predecessors: [TASK_C],
        milestoneId: MILESTONE,
      },
      expectedB: { predecessors: [TASK_C, TASK_A] },
    },
    {
      name: "removes the edited task from a former successor",
      outline: [
        branch(BRANCH_LEFT, "左", [
          task(TASK_A, "調査A"),
          task(TASK_B, "調査B", { predecessors: [TASK_A] }),
        ]),
      ] as OutlineRoot,
      patch: patch({ predecessors: [], successors: [] }),
      expectedA: { predecessors: [] },
      expectedB: { predecessors: [] },
    },
    {
      name: "appends the edited task when the successor did not list it",
      outline: [
        branch(BRANCH_LEFT, "左", [
          task(TASK_A, "調査A"),
          task(TASK_B, "調査B", { predecessors: [TASK_C] }),
        ]),
      ] as OutlineRoot,
      patch: patch({ predecessors: [], successors: [TASK_B] }),
      expectedA: { predecessors: [] },
      expectedB: { predecessors: [TASK_C, TASK_A] },
    },
  ])("$name", ({ name, outline, patch: edit, expectedA, expectedB }) => {
    if (name === "removes the edited task from a former successor") {
      expect(findTaskInOutline(outline, TASK_B)?.predecessors).toEqual([TASK_A]);
    }
    const next = applyTaskEditInOutline(
      outline,
      TASK_A,
      edit,
      new Set([MILESTONE]),
    );
    expect(findTaskInOutline(next, TASK_A)).toMatchObject(expectedA);
    expect(findTaskInOutline(next, TASK_B)).toMatchObject(expectedB);
  });

  // feature: EDIT-05
  it("rejects a cyclic outline edit and keeps a valid edit", () => {
    const outline: OutlineRoot = [
      branch(BRANCH_LEFT, "左", [
        task(TASK_A, "調査A"),
        task(TASK_B, "調査B", { predecessors: [TASK_A] }),
      ]),
    ];
    const cyclic = outlineAfterTaskEdit(
      outline,
      milestones,
      "工程",
      TASK_A,
      patch({ predecessors: [TASK_B], successors: [TASK_B] }),
    );
    expect(cyclic.ok).toBe(false);
    if (cyclic.ok) return;
    expect(cyclic.message.length).toBeGreaterThan(0);

    const valid = outlineAfterTaskEdit(
      outline,
      milestones,
      "工程",
      TASK_A,
      patch({ name: "調査A改", predecessors: [], successors: [TASK_B] }),
    );
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    expect(findTaskInOutline(valid.outline, TASK_A)?.name).toBe("調査A改");
  });
});

describe("outlineTasks reorder and move", () => {
  // feature: EDIT-15
  it.each([
    {
      name: "moves a one-level task to the clamped start",
      outline: oneLevelOutline(),
      taskId: TASK_C,
      insertIndex: -4,
      levelCount: 1,
      parentBranchId: null,
      expected: [TASK_C, TASK_A, TASK_B],
    },
    {
      name: "moves a two-level sibling to the clamped end",
      outline: twoLevelOutline(),
      taskId: TASK_A,
      insertIndex: 9,
      levelCount: 2,
      parentBranchId: BRANCH_LEFT,
      expected: [TASK_B, TASK_A],
    },
    {
      name: "leaves the outline when the task is missing",
      outline: twoLevelOutline(),
      taskId: MISSING,
      insertIndex: 0,
      levelCount: 2,
      parentBranchId: BRANCH_LEFT,
      expected: [TASK_A, TASK_B],
    },
  ])(
    "$name",
    ({
      outline,
      taskId,
      insertIndex,
      levelCount,
      parentBranchId,
      expected,
    }) => {
      expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
      const next = reorderTaskInOutlineParent(
        outline,
        taskId,
        insertIndex,
        levelCount,
      );
      expect(siblingIds(next, parentBranchId, levelCount)).toEqual(expected);
    },
  );

  // feature: EDIT-15
  it.each([
    {
      name: "reorders when the target parent is the current parent",
      outline: twoLevelOutline(),
      taskId: TASK_B,
      targetParentBranchId: BRANCH_LEFT,
      insertIndex: 0,
      expectedLeft: [TASK_B, TASK_A],
      expectedRight: [TASK_C],
    },
    {
      name: "moves a task into another parent at the given index",
      outline: twoLevelOutline(),
      taskId: TASK_A,
      targetParentBranchId: BRANCH_RIGHT,
      insertIndex: 0,
      expectedLeft: [TASK_B],
      expectedRight: [TASK_A, TASK_C],
    },
    {
      name: "leaves the outline when the moved task is missing",
      outline: twoLevelOutline(),
      taskId: MISSING,
      targetParentBranchId: BRANCH_RIGHT,
      insertIndex: 0,
      expectedLeft: [TASK_A, TASK_B],
      expectedRight: [TASK_C],
    },
  ])(
    "$name",
    ({
      outline,
      taskId,
      targetParentBranchId,
      insertIndex,
      expectedLeft,
      expectedRight,
    }) => {
      expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
      const next = moveTaskToOutlineParent(
        outline,
        taskId,
        targetParentBranchId,
        insertIndex,
        2,
      );
      expect(siblingIds(next, BRANCH_LEFT, 2)).toEqual(expectedLeft);
      expect(siblingIds(next, BRANCH_RIGHT, 2)).toEqual(expectedRight);
    },
  );

  // feature: EDIT-15
  it("returns the insert result when the target parent does not exist", () => {
    const outline = twoLevelOutline();
    expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
    const next = moveTaskToOutlineParent(outline, TASK_A, MISSING, 0, 2);
    expect(findTaskInOutline(next, TASK_A)).toBeNull();
    expect(siblingIds(next, BRANCH_LEFT, 2)).toEqual([TASK_B]);
  });

  // feature: EDIT-08
  it.each([
    {
      name: "inserts after a one-level sibling",
      outline: oneLevelOutline(),
      afterId: TASK_A,
      levelCount: 1,
      expected: [TASK_A, TASK_NEW, TASK_B, TASK_C],
    },
    {
      name: "inserts after a nested sibling",
      outline: twoLevelOutline(),
      afterId: TASK_A,
      levelCount: 2,
      expected: [TASK_A, TASK_NEW, TASK_B],
    },
  ])("$name", ({ outline, afterId, levelCount, expected }) => {
    expect(findTaskInOutline(outline, afterId)?.id).toBe(afterId);
    expect(findTaskInOutline(outline, TASK_NEW)).toBeNull();
    const next = insertTaskAfterInOutline(
      outline,
      task(TASK_NEW, "直後の作業"),
      afterId,
      levelCount,
    );
    expect(next).not.toBeNull();
    expect(findTaskInOutline(next!, TASK_NEW)?.name).toBe("直後の作業");
    const parent =
      levelCount === 1
        ? null
        : findOutlineTaskOwner(outline, afterId, levelCount)?.parentBranchId ??
          null;
    expect(siblingIds(next!, parent, levelCount)).toEqual(expected);
  });

  // feature: EDIT-08
  it("returns null when the insert-after anchor is missing", () => {
    const outline = twoLevelOutline();
    expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
    expect(findTaskInOutline(outline, MISSING)).toBeNull();
    expect(
      insertTaskAfterInOutline(outline, task(TASK_NEW, "直後の作業"), MISSING, 2),
    ).toBeNull();
    expect(findTaskInOutline(outline, TASK_NEW)).toBeNull();
  });
});

describe("outlineTasks duplicate tags and links", () => {
  // feature: EDIT-14
  it("copies tags and field values, and reports a missing source", () => {
    const outline: OutlineRoot = [
      branch(BRANCH_LEFT, "左", [
        task(TASK_A, "調査A", {
          tags: ["設計"],
          fieldValues: { noteKey: "残す" },
        }),
        task(TASK_B, "調査B"),
      ]),
    ];
    expect(findTaskInOutline(outline, TASK_A)?.tags).toEqual(["設計"]);
    expect(findTaskInOutline(outline, TASK_NEW)).toBeNull();
    const copied = outlineAfterDuplicate(
      outline,
      milestones,
      "工程",
      TASK_A,
      TASK_NEW,
      patch({ name: "調査Aコピー" }),
      2,
    );
    expect(copied.ok).toBe(true);
    if (!copied.ok) return;
    expect(findTaskInOutline(copied.outline, TASK_NEW)).toMatchObject({
      name: "調査Aコピー",
      tags: ["設計"],
      fieldValues: { noteKey: "残す" },
    });
    expect(siblingIds(copied.outline, BRANCH_LEFT, 2)).toEqual([
      TASK_A,
      TASK_NEW,
      TASK_B,
    ]);

    const missing = outlineAfterDuplicate(
      outline,
      milestones,
      "工程",
      MISSING,
      TASK_NEW,
      patch({ name: "無い" }),
      2,
    );
    expect(findTaskInOutline(outline, MISSING)).toBeNull();
    expect(missing).toEqual({
      ok: false,
      message: "複製元のタスクがありません。",
    });
  });

  // feature: EDIT-05
  it.each([
    {
      name: "adds a predecessor link",
      predecessorId: TASK_A,
      successorId: TASK_B,
      before: [] as string[],
      after: [TASK_A],
      ok: true,
    },
    {
      name: "keeps an existing predecessor link",
      predecessorId: TASK_A,
      successorId: TASK_B,
      before: [TASK_A],
      after: [TASK_A],
      ok: true,
    },
    {
      name: "rejects a missing successor",
      predecessorId: TASK_A,
      successorId: MISSING,
      before: [] as string[],
      after: [] as string[],
      ok: false,
    },
  ])("$name", ({ predecessorId, successorId, before, after, ok }) => {
    const outline: OutlineRoot = [
      branch(BRANCH_LEFT, "左", [
        task(TASK_A, "調査A"),
        task(TASK_B, "調査B", { predecessors: before }),
      ]),
    ];
    expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
    expect(findTaskInOutline(outline, TASK_B)?.predecessors).toEqual(before);
    if (successorId === MISSING) {
      expect(findTaskInOutline(outline, MISSING)).toBeNull();
    }
    const result = tryAddPredecessorLinkInOutline(
      outline,
      milestones,
      "工程",
      predecessorId,
      successorId,
    );
    expect(result.ok).toBe(ok);
    if (!result.ok) {
      expect(result.message).toBe("後続のタスクがありません。");
      return;
    }
    expect(findTaskInOutline(result.outline, TASK_B)?.predecessors).toEqual(
      after,
    );
  });

  // feature: EDIT-05
  it.each([
    {
      name: "drops an existing predecessor",
      before: [TASK_A, TASK_C],
      after: [TASK_C],
    },
    {
      name: "leaves predecessors when the link is absent",
      before: [TASK_C],
      after: [TASK_C],
    },
  ])("$name", ({ before, after }) => {
    const outline: OutlineRoot = [
      branch(BRANCH_LEFT, "左", [
        task(TASK_A, "調査A"),
        task(TASK_B, "調査B", { predecessors: before }),
        task(TASK_C, "調査C"),
      ]),
    ];
    expect(findTaskInOutline(outline, TASK_A)?.name).toBe("調査A");
    expect(findTaskInOutline(outline, TASK_B)?.predecessors).toEqual(before);
    if (!before.includes(TASK_A)) {
      expect(before).not.toContain(TASK_A);
    }
    const next = dropPredecessorLinkInOutline(outline, TASK_A, TASK_B);
    expect(findTaskInOutline(next, TASK_B)?.predecessors).toEqual(after);
    expect(findTaskInOutline(next, TASK_C)?.predecessors).toEqual([]);
  });

  // feature: EDIT-04, FILTER-12
  it.each([
    {
      name: "ignores a blank tag",
      rawTag: "   ",
      before: ["設計"] as string[] | undefined,
      duplicate: false,
      after: ["設計"],
    },
    {
      name: "adds a trimmed tag",
      rawTag: "  実装  ",
      before: ["設計"] as string[] | undefined,
      duplicate: false,
      after: ["設計", "実装"],
    },
    {
      name: "marks a duplicate tag",
      rawTag: "設計",
      before: ["設計"] as string[] | undefined,
      duplicate: true,
      after: ["設計"],
    },
    {
      name: "adds the first tag when none exist",
      rawTag: "設計",
      before: undefined,
      duplicate: false,
      after: ["設計"],
    },
  ])("$name", ({ rawTag, before, duplicate, after }) => {
    const outline: OutlineRoot = [
      branch(BRANCH_LEFT, "左", [
        task(TASK_A, "調査A", before ? { tags: before } : {}),
        task(TASK_B, "調査B"),
      ]),
    ];
    if (before) {
      expect(findTaskInOutline(outline, TASK_A)?.tags).toEqual(before);
    } else {
      expect(findTaskInOutline(outline, TASK_A)?.tags).toBeUndefined();
    }
    const result = addTaskTagInOutline(outline, TASK_A, rawTag);
    expect(result.duplicate).toBe(duplicate);
    expect(findTaskInOutline(result.outline, TASK_A)?.tags).toEqual(after);
    expect(findTaskInOutline(result.outline, TASK_B)?.tags).toBeUndefined();
  });

  // feature: EDIT-04, FILTER-12
  it.each([
    {
      name: "removes an existing tag",
      before: ["設計", "実装"] as string[] | undefined,
      tag: "設計",
      after: ["実装"] as string[] | undefined,
    },
    {
      name: "leaves tags when the name is absent",
      before: ["設計"] as string[] | undefined,
      tag: "実装",
      after: ["設計"] as string[] | undefined,
    },
    {
      name: "leaves a task that has no tags",
      before: undefined,
      tag: "設計",
      after: undefined,
    },
  ])("$name", ({ before, tag, after }) => {
    const outline: OutlineRoot = [
      branch(BRANCH_LEFT, "左", [
        task(TASK_A, "調査A", before ? { tags: before } : {}),
      ]),
    ];
    if (before) {
      expect(findTaskInOutline(outline, TASK_A)?.tags).toEqual(before);
    } else {
      expect(findTaskInOutline(outline, TASK_A)?.tags).toBeUndefined();
    }
    if (before && !before.includes(tag)) {
      expect(before).not.toContain(tag);
    }
    const next = removeTaskTagInOutline(outline, TASK_A, tag);
    expect(findTaskInOutline(next, TASK_A)?.tags).toEqual(after);
  });
});

describe("outlineTasks nested branch walk", () => {
  // feature: EDIT-21
  it("keeps nested branches when replacing sibling tasks", () => {
    const outline = threeLevelOutline();
    const next = reorderTaskInOutlineParent(outline, TASK_B, 0, 3);
    const top = next[0];
    expect(top != null && isOutlineBranch(top)).toBe(true);
    if (top == null || !isOutlineBranch(top)) return;
    expect(siblingIds(next, BRANCH_LEFT, 3)).toEqual([TASK_B, TASK_A]);
    expect(siblingIds(next, BRANCH_RIGHT, 3)).toEqual([TASK_C]);
  });
});
