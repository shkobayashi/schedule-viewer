/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { findTaskInDocument } from "../../../core/schedule/hierarchy";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useTaskEditDialogs } from "./useTaskEditDialogs";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
}

function taskOf(snapshot: DocumentSnapshot) {
  const task = findTaskInDocument(snapshot.categories, snapshot.outline, SAMPLE_TASK_IDS.t01);
  if (task == null) throw new Error("missing sample task");
  return task;
}

describe("useTaskEditDialogs", () => {
  // feature: EDIT-04, EDIT-14, EDIT-06
  it("opens and closes duplicate and note dialogs, and clears the other target", () => {
    const snapshot = categorySnapshot();
    const selectTask = vi.fn();
    const { result } = renderHook(() =>
      useTaskEditDialogs({
        categories: snapshot.categories,
        outline: snapshot.outline,
        selectTask,
      }),
    );
    act(() => {
      result.current.openTaskNoteDialog(SAMPLE_TASK_IDS.t01);
    });
    expect(result.current.editingNoteTask?.id).toBe(SAMPLE_TASK_IDS.t01);
    act(() => {
      result.current.openDuplicateDialog(SAMPLE_TASK_IDS.t01);
    });
    expect(result.current.duplicatingTask?.id).toBe(SAMPLE_TASK_IDS.t01);
    expect(result.current.editingNoteTask).toBeNull();
    act(() => {
      result.current.closeDuplicateDialog();
      result.current.openTaskNoteDialog(SAMPLE_TASK_IDS.t01);
      result.current.closeTaskNoteDialog();
    });
    expect(result.current.duplicatingTask).toBeNull();
    expect(result.current.editingNoteTask).toBeNull();
  });

  // feature: EDIT-04
  it("clears the duplicate target and selects the task when opening edit", () => {
    const snapshot = categorySnapshot();
    const selectTask = vi.fn();
    const { result } = renderHook(() =>
      useTaskEditDialogs({
        categories: snapshot.categories,
        outline: snapshot.outline,
        selectTask,
      }),
    );
    act(() => {
      result.current.openDuplicateDialog(SAMPLE_TASK_IDS.t01);
      result.current.openEditDialog(taskOf(snapshot));
    });
    expect(result.current.duplicatingTask).toBeNull();
    expect(selectTask).toHaveBeenCalledWith(SAMPLE_TASK_IDS.t01);
  });

  // feature: EDIT-14, EDIT-06
  it("drops dialog targets whose tasks are gone from the document", () => {
    const snapshot = categorySnapshot();
    const { result } = renderHook(() =>
      useTaskEditDialogs({
        categories: snapshot.categories,
        outline: snapshot.outline,
        selectTask: vi.fn(),
      }),
    );
    act(() => {
      result.current.openDuplicateDialog(SAMPLE_TASK_IDS.t01);
      result.current.openTaskNoteDialog(SAMPLE_TASK_IDS.t02);
    });
    act(() => {
      result.current.pruneTaskEditDialogsForDocument({
        ...snapshot,
        categories: snapshot.categories.map((category) => ({
          ...category,
          groups: category.groups.map((group) => ({
            ...group,
            tasks: group.tasks.filter((task) => task.id !== SAMPLE_TASK_IDS.t01),
          })),
        })),
      });
    });
    expect(result.current.duplicatingTask).toBeNull();
    expect(result.current.editingNoteTask?.id).toBe(SAMPLE_TASK_IDS.t02);
  });
});
