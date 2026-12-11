/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BUILTIN_STATUS_ITEMS } from "../../model/statusCatalog";
import type { ScheduleId } from "../../model/types";
import { emptyTaskSelection } from "../../model/taskSelection";
import { useScheduleFilters, type UseScheduleFiltersParams } from "./useScheduleFilters";

const BUBBLE_ID = "b1000001-0000-4000-8000-000000000001" as ScheduleId;

function mount(overrides: Partial<UseScheduleFiltersParams> = {}) {
  const clearExplanationOnHumanViewChange = vi.fn();
  const setTaskSelection = vi.fn();
  const clearSpeechBubbleSelection = vi.fn();
  const params: UseScheduleFiltersParams = {
    title: "t",
    categories: [],
    milestoneGroups: [],
    milestones: [],
    levels: undefined,
    outline: undefined,
    memberCatalog: null,
    memberCatalogSettled: true,
    statuses: BUILTIN_STATUS_ITEMS,
    statusCatalogSettled: true,
    effectiveFieldDefs: [],
    fieldExtensionCatalogSettled: true,
    explanationView: null,
    clearExplanationOnHumanViewChange,
    setTaskSelection,
    clearSpeechBubbleSelection,
    ...overrides,
  };
  const hook = renderHook(() => useScheduleFilters(params));
  return { hook, clearExplanationOnHumanViewChange, clearSpeechBubbleSelection };
}

describe("useScheduleFilters bubblesHidden", () => {
  it("hideSpeechBubbles_keepsCollapsedIds", () => {
    const { hook } = mount();
    act(() => {
      hook.result.current.applyPartialFilterViewState({
        collapsedBubbleIds: [BUBBLE_ID],
      });
    });
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(hook.result.current.bubblesHidden).toBe(true);
    expect(hook.result.current.collapsedBubbleIds).toEqual([BUBBLE_ID]);
  });

  it("hideSpeechBubbles_clearsSelection", () => {
    const { hook, clearSpeechBubbleSelection } = mount();
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(clearSpeechBubbleSelection).toHaveBeenCalledOnce();
  });

  it("hideSpeechBubbles_leavesDocumentUnchanged", () => {
    const setTaskSelection = vi.fn();
    const { hook } = mount({ setTaskSelection });
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(setTaskSelection).not.toHaveBeenCalled();
    expect(hook.result.current.getFilterViewState().filters).toEqual(
      expect.objectContaining({ assignee: "all" }),
    );
    act(() => {
      setTaskSelection.mockClear();
      hook.result.current.setFilters((prev) => prev);
    });
    expect(setTaskSelection).not.toHaveBeenCalledWith(emptyTaskSelection());
  });
});