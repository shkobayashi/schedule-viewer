/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { findTaskInDocument } from "../../../core/schedule/hierarchy";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useTaskEditCommit } from "./useTaskEditCommit";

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

function renderCommit(snapshot: DocumentSnapshot, usesOutlineStorage: boolean) {
  const documentRef = { current: snapshot };
  const commitDocument = (buildNext: (current: DocumentSnapshot) => DocumentSnapshot) => {
    documentRef.current = buildNext(documentRef.current);
  };
  const commitCategories = (
    update: (prev: DocumentSnapshot["categories"]) => DocumentSnapshot["categories"],
  ) => {
    commitDocument((current) => ({ ...current, categories: update(current.categories) }));
  };
  const hook = renderHook(() =>
    useTaskEditCommit({
      commitDocument,
      commitCategories,
      documentRef,
      usesOutlineStorage,
      title: snapshot.title,
      effectiveFieldDefs: [],
    }),
  );
  return { ...hook, documentRef };
}

function taskOf(snapshot: DocumentSnapshot) {
  const task = findTaskInDocument(snapshot.categories, snapshot.outline, SAMPLE_TASK_IDS.t01);
  if (task == null) throw new Error("missing task");
  return task;
}

describe("useTaskEditCommit", () => {
  it("extends the end when the start moves past it, and clamps the end", () => {
    const snapshot = categorySnapshot();
    const before = taskOf(snapshot);
    const { result, documentRef } = renderCommit(snapshot, false);
    act(() => {
      result.current.setTaskStart(SAMPLE_TASK_IDS.t01, "2026-12-31");
    });
    expect(taskOf(documentRef.current).end).toBe("2026-12-31");
    act(() => {
      result.current.setTaskEnd(SAMPLE_TASK_IDS.t01, "2020-01-01");
    });
    expect(taskOf(documentRef.current).end).toBe("2026-12-31");
    expect(before.end < "2026-12-31").toBe(true);
  });

  it("rejects a duplicate tag, an empty name, and a missing field", () => {
    const snapshot = categorySnapshot();
    const before = taskOf(snapshot);
    const { result, documentRef } = renderCommit(snapshot, false);
    let duplicate: string | null = null;
    let nameError: string | null = null;
    let fieldError: string | null = null;
    act(() => {
      result.current.appendTaskTag(SAMPLE_TASK_IDS.t01, "共有");
      duplicate = result.current.appendTaskTag(SAMPLE_TASK_IDS.t01, "共有");
      nameError = result.current.applyTaskPatch(SAMPLE_TASK_IDS.t01, {
        name: "",
        start: before.start,
        end: before.end,
        assigneeIds: before.assigneeIds,
        status: before.status,
        progress: before.progress,
        confidence: before.confidence,
        predecessors: before.predecessors,
        successors: [],
        milestoneId: before.milestoneId,
        note: before.note ?? "",
      });
      fieldError = result.current.setTaskFieldValue(SAMPLE_TASK_IDS.t01, "missing", "1");
      result.current.saveTaskNote(SAMPLE_TASK_IDS.t01, "  確認済み  ");
      result.current.setTaskTodos(SAMPLE_TASK_IDS.t01, [{ text: "確認", done: true }]);
      result.current.setTaskConfidence(SAMPLE_TASK_IDS.t01, "tentative");
    });
    expect(duplicate).toBe("このタスクには、同じタグが付いています。");
    expect(nameError).not.toBeNull();
    expect(fieldError).toBe("追加項目の定義がありません");
    const after = taskOf(documentRef.current);
    expect(after.name).toBe(before.name);
    expect(after.note).toBe("確認済み");
    expect(after.todos).toEqual([{ text: "確認", done: true }]);
    expect(after.confidence).toBe("tentative");
  });

  it("moves an outline task by days and ignores a zero-day move", () => {
    const snapshot = outlineSnapshot();
    const before = taskOf(snapshot);
    const { result, documentRef } = renderCommit(snapshot, true);
    act(() => {
      result.current.moveTaskByDays(SAMPLE_TASK_IDS.t01, 0);
    });
    expect(taskOf(documentRef.current).start).toBe(before.start);
    act(() => {
      result.current.moveTaskByDays(SAMPLE_TASK_IDS.t01, 2);
    });
    expect(taskOf(documentRef.current).start).not.toBe(before.start);
    expect(documentRef.current.categories).toEqual([]);
  });

  // feature: EDIT-04
  it("applies a bulk status to selected category tasks", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderCommit(snapshot, false);
    let error: string | null = "pending";
    act(() => {
      error = result.current.applyBulkTaskDraft(
        [SAMPLE_TASK_IDS.t01, SAMPLE_TASK_IDS.t02],
        { status: "done" },
      );
    });
    expect(error).toBeNull();
    expect(taskOf(documentRef.current).status).toBe("done");
    const second = findTaskInDocument(
      documentRef.current.categories,
      documentRef.current.outline,
      SAMPLE_TASK_IDS.t02,
    );
    expect(second?.status).toBe("done");
  });

  // feature: EDIT-04
  it("returns the bulk error and leaves the document unchanged", () => {
    const snapshot = categorySnapshot();
    const before = taskOf(snapshot);
    const { result, documentRef } = renderCommit(snapshot, false);
    let error: string | null = null;
    act(() => {
      error = result.current.applyBulkTaskDraft([SAMPLE_TASK_IDS.t01], {
        start: "2026-12-31",
        end: "2026-01-01",
      });
    });
    expect(error).toContain("終了日は開始日以降にしてください");
    expect(taskOf(documentRef.current).start).toBe(before.start);
    expect(taskOf(documentRef.current).end).toBe(before.end);
  });

  // feature: EDIT-04
  it("applies a bulk status to an outline task", () => {
    const snapshot = outlineSnapshot();
    const { result, documentRef } = renderCommit(snapshot, true);
    let error: string | null = "pending";
    act(() => {
      error = result.current.applyBulkTaskDraft([SAMPLE_TASK_IDS.t01], {
        status: "in-progress",
      });
    });
    expect(error).toBeNull();
    expect(taskOf(documentRef.current).status).toBe("in-progress");
    expect(documentRef.current.categories).toEqual([]);
  });
});
