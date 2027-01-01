/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { BUILTIN_STATUS_ITEMS } from "../../../core/catalog/statusCatalog";
import { findTaskInDocument, isOutlineBranch } from "../../../core/schedule/hierarchy";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { ScheduleId } from "../../../core/schedule/types";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { defaultScheduleFilterViewState } from "../../filter/model/scheduleFilterPersistence";
import {
  emptyTaskSelection,
  singleTaskSelection,
  type TaskSelectionState,
} from "../model/taskSelection";
import { useTaskEditMutations } from "./useTaskEditMutations";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
}

function outlineSnapshot(): DocumentSnapshot {
  const base = categorySnapshot();
  const task = findTaskInDocument(base.categories, base.outline, SAMPLE_TASK_IDS.t01);
  if (task == null) throw new Error("missing sample task");
  return {
    ...base,
    categories: [],
    levels: [
      { name: "分類", meaning: "まとまり" },
      { name: "タスク", meaning: "作業" },
    ],
    outline: [{ id: "branch-1", name: "北", children: [{ ...task }] }],
  };
}

function taskOf(snapshot: DocumentSnapshot, taskId: ScheduleId) {
  const task = findTaskInDocument(snapshot.categories, snapshot.outline, taskId);
  if (task == null) throw new Error("missing task");
  return task;
}

function outlineBranchChildren(snapshot: DocumentSnapshot) {
  const node = snapshot.outline?.[0];
  if (node == null || !isOutlineBranch(node)) throw new Error("missing outline branch");
  return node.children;
}

function renderMutations(
  snapshot: DocumentSnapshot,
  usesOutlineStorage: boolean,
  duplicatingTaskId: ScheduleId | null = null,
) {
  const documentRef = { current: snapshot };
  const commitDocument = (buildNext: (current: DocumentSnapshot) => DocumentSnapshot) => {
    documentRef.current = buildNext(documentRef.current);
  };
  const commitCategories = (
    update: (prev: DocumentSnapshot["categories"]) => DocumentSnapshot["categories"],
  ) => {
    commitDocument((current) => ({ ...current, categories: update(current.categories) }));
  };
  const hook = renderHook(() => {
    const [filters, setFilters] = useState(defaultScheduleFilterViewState().filters);
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
      () => new Set(["keep"]),
    );
    const [lineageTaskId, setLineageTaskId] = useState<ScheduleId | null>(SAMPLE_TASK_IDS.t01);
    const [taskSelection, setTaskSelection] = useState<TaskSelectionState>(
      () => singleTaskSelection(SAMPLE_TASK_IDS.t01),
    );
    const [duplicatingId, setDuplicatingTaskId] = useState<ScheduleId | null>(duplicatingTaskId);
    const [editingNoteTaskId, setEditingNoteTaskId] = useState<ScheduleId | null>(
      SAMPLE_TASK_IDS.t01,
    );
    const mutations = useTaskEditMutations({
      commitDocument,
      commitCategories,
      documentRef,
      usesOutlineStorage,
      title: snapshot.title,
      effectiveFieldDefs: [],
      statuses: BUILTIN_STATUS_ITEMS,
      memberMap: new Map(),
      today: "2026-10-01",
      duplicatingTaskId: duplicatingId,
      setDuplicatingTaskId,
      setEditingNoteTaskId,
      setFilters,
      setCollapsed,
      setLineageTaskId,
      setTaskSelection,
    });
    return {
      ...mutations,
      filters,
      collapsed,
      lineageTaskId,
      taskSelection,
      duplicatingId,
      editingNoteTaskId,
    };
  });
  return { ...hook, documentRef };
}

describe("useTaskEditMutations", () => {
  // feature: EDIT-08
  it("rejects an empty name and adds a category task with the new selection", () => {
    const snapshot = categorySnapshot();
    const beforeCount = snapshot.categories[0]?.groups[0]?.tasks.length ?? 0;
    const { result, documentRef } = renderMutations(snapshot, false);
    let rejected: ScheduleId | null = "pending";
    act(() => {
      rejected = result.current.addTask({
        name: "  ",
        start: "2026-10-01",
        end: "2026-10-02",
        category: "要件定義",
        group: "現状把握",
      });
    });
    expect(rejected).toBeNull();
    expect(documentRef.current.categories[0]?.groups[0]?.tasks).toHaveLength(beforeCount);
    let added: ScheduleId | null = null;
    act(() => {
      added = result.current.addTask({
        name: "追加タスク",
        start: "2026-10-01",
        end: "2026-10-02",
        category: "要件定義",
        group: "現状把握",
      });
    });
    expect(added).not.toBeNull();
    expect(taskOf(documentRef.current, added!).name).toBe("追加タスク");
    expect(result.current.taskSelection.ids).toEqual([added]);
    expect(result.current.lineageTaskId).toBeNull();
  });

  // feature: EDIT-08
  it("rejects an outline add that has no parent branch", () => {
    const snapshot = outlineSnapshot();
    const { result, documentRef } = renderMutations(snapshot, true);
    let added: ScheduleId | null = "pending";
    act(() => {
      added = result.current.addTask({
        name: "枝なし",
        start: "2026-10-01",
        end: "2026-10-02",
        category: "",
        group: "",
      });
    });
    expect(added).toBeNull();
    expect(outlineBranchChildren(documentRef.current)).toHaveLength(1);
  });

  // feature: EDIT-14
  it("rejects duplicate when no source is open, and copies the open source", () => {
    const snapshot = categorySnapshot();
    const source = taskOf(snapshot, SAMPLE_TASK_IDS.t01);
    const closed = renderMutations(snapshot, false, null);
    let missing: { ok: true; id: ScheduleId } | { ok: false; error: string } | null = null;
    act(() => {
      missing = closed.result.current.duplicateTask({
        name: source.name,
        start: source.start,
        end: source.end,
        assigneeIds: source.assigneeIds,
        status: source.status,
        progress: source.progress,
        confidence: source.confidence,
        predecessors: source.predecessors,
        successors: [],
        milestoneId: source.milestoneId,
        note: source.note ?? "",
      });
    });
    expect(missing).toEqual({ ok: false, error: "複製元のタスクがありません。" });

    const opened = renderMutations(snapshot, false, SAMPLE_TASK_IDS.t01);
    const copiedRef: {
      current: { ok: true; id: ScheduleId } | { ok: false; error: string } | null;
    } = { current: null };
    act(() => {
      copiedRef.current = opened.result.current.duplicateTask({
        name: "複製タスク",
        start: source.start,
        end: source.end,
        assigneeIds: source.assigneeIds,
        status: source.status,
        progress: source.progress,
        confidence: source.confidence,
        predecessors: source.predecessors,
        successors: [],
        milestoneId: source.milestoneId,
        note: source.note ?? "",
      });
    });
    const copied = copiedRef.current;
    if (copied == null || !copied.ok) throw new Error("duplicate failed");
    expect(taskOf(opened.documentRef.current, copied.id).name).toBe("複製タスク");
    expect(opened.result.current.taskSelection.ids).toEqual([copied.id]);
    expect(opened.result.current.duplicatingId).toBeNull();
  });

  // feature: EDIT-09
  it("deletes a task and clears selection, lineage, and dialog targets", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot, false, SAMPLE_TASK_IDS.t01);
    act(() => {
      result.current.deleteTask(SAMPLE_TASK_IDS.t01);
    });
    expect(
      findTaskInDocument(
        documentRef.current.categories,
        documentRef.current.outline,
        SAMPLE_TASK_IDS.t01,
      ),
    ).toBeNull();
    expect(result.current.taskSelection).toEqual(emptyTaskSelection());
    expect(result.current.lineageTaskId).toBeNull();
    expect(result.current.duplicatingId).toBeNull();
    expect(result.current.editingNoteTaskId).toBeNull();
  });

  // feature: EDIT-09
  it("ignores an empty delete list and removes several outline tasks", () => {
    const snapshot = outlineSnapshot();
    const extra = {
      ...taskOf(snapshot, SAMPLE_TASK_IDS.t01),
      id: "outline-extra",
      name: "追加",
    };
    snapshot.outline = [
      {
        id: "branch-1",
        name: "北",
        children: [taskOf(snapshot, SAMPLE_TASK_IDS.t01), extra],
      },
    ];
    const { result, documentRef } = renderMutations(snapshot, true);
    act(() => {
      result.current.deleteTasks([]);
    });
    expect(outlineBranchChildren(documentRef.current)).toHaveLength(2);
    act(() => {
      result.current.deleteTasks([SAMPLE_TASK_IDS.t01, "outline-extra"]);
    });
    expect(outlineBranchChildren(documentRef.current)).toHaveLength(0);
  });
});
