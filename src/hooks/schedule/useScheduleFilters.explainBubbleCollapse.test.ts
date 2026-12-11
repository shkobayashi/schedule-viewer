/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ExplanationViewState } from "../../model/explainView";
import { BUILTIN_STATUS_ITEMS } from "../../model/statusCatalog";
import type { ScheduleId } from "../../model/types";
import { useScheduleFilters, type UseScheduleFiltersParams } from "./useScheduleFilters";

const BUBBLE_ID = "b1000001-0000-4000-8000-000000000001" as ScheduleId;

function activeExplanationWithBubbleOverride(
  override: readonly ScheduleId[],
): ExplanationViewState {
  return {
    taskIds: null,
    collapseOverride: null,
    collapsedBubbleOverride: new Set(override),
    milestoneGroupIds: null,
    milestoneIds: null,
  };
}

function mountFiltersHarness(initial: {
  explanationView: ExplanationViewState | null;
  collapsedBubbleIds?: ScheduleId[];
}) {
  let explanationView = initial.explanationView;
  const clearExplanationOnHumanViewChange = vi.fn(() => {
    explanationView = null;
  });
  const setTaskSelection = vi.fn();

  const buildParams = (): UseScheduleFiltersParams => ({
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
    explanationView,
    clearExplanationOnHumanViewChange,
    setTaskSelection,
  });

  const hook = renderHook(() => useScheduleFilters(buildParams()));

  return {
    hook,
    clearExplanationOnHumanViewChange,
    rerenderWithClearedExplanation: () => {
      hook.rerender(buildParams());
    },
  };
}

describe("useScheduleFilters explain bubble collapse", () => {
  it("plusMinusDuringExplanation_clearsExplanationAndSetsOppositeOfDisplayedCollapse", () => {
    const { hook, clearExplanationOnHumanViewChange, rerenderWithClearedExplanation } =
      mountFiltersHarness({
        explanationView: activeExplanationWithBubbleOverride([BUBBLE_ID]),
        collapsedBubbleIds: [],
      });

    act(() => {
      hook.result.current.toggleSpeechBubbleCollapsed(BUBBLE_ID);
    });

    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    rerenderWithClearedExplanation();
    expect(hook.result.current.collapsedBubbleIds).toEqual([]);
  });

  it("keyboardShortcutDuringExplanation_clearsExplanationAndSetsOppositeOfDisplayedCollapse", () => {
    const { hook, clearExplanationOnHumanViewChange, rerenderWithClearedExplanation } =
      mountFiltersHarness({
        explanationView: activeExplanationWithBubbleOverride([]),
      });

    act(() => {
      hook.result.current.replaceCollapsedBubbleIds([BUBBLE_ID]);
    });
    act(() => {
      hook.result.current.toggleSpeechBubbleCollapsed(BUBBLE_ID);
    });

    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    rerenderWithClearedExplanation();
    expect(hook.result.current.collapsedBubbleIds).toEqual([BUBBLE_ID]);
  });

  it("toggleWithoutActiveExplanation_unchanged", () => {
    const { hook, clearExplanationOnHumanViewChange } = mountFiltersHarness({
      explanationView: null,
      collapsedBubbleIds: [],
    });

    act(() => {
      hook.result.current.toggleSpeechBubbleCollapsed(BUBBLE_ID);
    });

    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    expect(hook.result.current.collapsedBubbleIds).toEqual([BUBBLE_ID]);
  });
});