/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
});
