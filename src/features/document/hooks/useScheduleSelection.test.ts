/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../model/documentSnapshot";
import { useScheduleSelection } from "./useScheduleSelection";

describe("useScheduleSelection", () => {
  it("starts empty and selects one task", () => {
    const { result } = renderHook(() => useScheduleSelection());
    expect(result.current.selectedTaskIds).toEqual([]);
    expect(result.current.selectedTaskId).toBeNull();

    act(() => {
      result.current.selectTask("task-1");
    });
    expect(result.current.selectedTaskIds).toEqual(["task-1"]);
    expect(result.current.selectedTaskId).toBe("task-1");
  });

  it("clears the selection", () => {
    const { result } = renderHook(() => useScheduleSelection());
    act(() => {
      result.current.selectTask("task-1");
      result.current.clearSelection();
    });
    expect(result.current.selectedTaskIds).toEqual([]);
    expect(result.current.taskSelection.ids).toEqual([]);
  });

  // feature: EDIT-01
  it("drops a selected task that is gone from the document", () => {
    const snapshot = snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
    const gone: DocumentSnapshot = {
      ...snapshot,
      categories: snapshot.categories.map((category) => ({
        ...category,
        groups: category.groups.map((group) => ({
          ...group,
          tasks: group.tasks.filter((task) => task.id !== SAMPLE_TASK_IDS.t01),
        })),
      })),
    };
    const { result } = renderHook(() => useScheduleSelection());
    act(() => {
      result.current.selectTask(SAMPLE_TASK_IDS.t01);
      result.current.pruneTaskSelectionForDocument(gone);
    });
    expect(result.current.selectedTaskIds).toEqual([]);
  });

  // feature: EDIT-01
  it("keeps a selected task that remains in the document", () => {
    const snapshot = snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
    const { result } = renderHook(() => useScheduleSelection());
    act(() => {
      result.current.selectTask(SAMPLE_TASK_IDS.t01);
      result.current.pruneTaskSelectionForDocument(snapshot);
    });
    expect(result.current.selectedTaskIds).toEqual([SAMPLE_TASK_IDS.t01]);
  });
});
