/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ExplanationViewState } from "../../explain/model/explainView";
import { BUILTIN_STATUS_ITEMS } from "../../../core/catalog/statusCatalog";
import type { ScheduleId } from "../../../core/schedule/types";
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

function expectedDisplayedBubbleIdSet(
  explanationView: ExplanationViewState | null,
  personCollapsedBubbleIds: readonly ScheduleId[],
): Set<ScheduleId> {
  if (explanationView?.collapsedBubbleOverride != null) {
    return new Set(explanationView.collapsedBubbleOverride);
  }
  return new Set(personCollapsedBubbleIds);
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
  const clearSpeechBubbleSelection = vi.fn();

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
    clearSpeechBubbleSelection,
  });

  const hook = renderHook(() => useScheduleFilters(buildParams()));

  const personSeed = initial.collapsedBubbleIds;
  if (personSeed !== undefined) {
    act(() => {
      hook.result.current.replaceCollapsedBubbleIds(personSeed);
    });
    clearExplanationOnHumanViewChange.mockClear();
    act(() => {
      hook.rerender(buildParams());
    });
  }

  const assertStartingPreconditions = (expectedPersonCollapsedBubbleIds: ScheduleId[]) => {
    expect(hook.result.current.collapsedBubbleIds).toEqual(
      [...expectedPersonCollapsedBubbleIds].sort(),
    );
    expect(hook.result.current.displayedCollapsedBubbleIdSet).toEqual(
      expectedDisplayedBubbleIdSet(initial.explanationView, expectedPersonCollapsedBubbleIds),
    );
  };

  return {
    hook,
    clearExplanationOnHumanViewChange,
    assertStartingPreconditions,
    rerenderWithClearedExplanation: () => {
      hook.rerender(buildParams());
    },
  };
}

describe("useScheduleFilters explain bubble collapse", () => {
  // feature: VIEW-16, EDIT-24
  // spec: VIEW-16-COLLAPSE-OVERRIDE
  it("duringExplanation_whenOverrideShowsCollapsed_toggleClearsExplanationAndExpandsPersonSet", () => {
    const {
      hook,
      clearExplanationOnHumanViewChange,
      assertStartingPreconditions,
      rerenderWithClearedExplanation,
    } = mountFiltersHarness({
      explanationView: activeExplanationWithBubbleOverride([BUBBLE_ID]),
      collapsedBubbleIds: [],
    });

    assertStartingPreconditions([]);

    act(() => {
      hook.result.current.toggleSpeechBubbleCollapsed(BUBBLE_ID);
    });

    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    rerenderWithClearedExplanation();
    expect(hook.result.current.collapsedBubbleIds).toEqual([]);
  });

  // feature: VIEW-16, EDIT-24
  // spec: VIEW-16-COLLAPSE-OVERRIDE
  it("duringExplanation_whenOverrideShowsExpanded_toggleClearsExplanationAndCollapsesPersonSet", () => {
    const {
      hook,
      clearExplanationOnHumanViewChange,
      assertStartingPreconditions,
      rerenderWithClearedExplanation,
    } = mountFiltersHarness({
      explanationView: activeExplanationWithBubbleOverride([]),
      collapsedBubbleIds: [BUBBLE_ID],
    });

    assertStartingPreconditions([BUBBLE_ID]);

    act(() => {
      hook.result.current.toggleSpeechBubbleCollapsed(BUBBLE_ID);
    });

    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    rerenderWithClearedExplanation();
    expect(hook.result.current.collapsedBubbleIds).toEqual([BUBBLE_ID]);
  });

  // feature: VIEW-16, EDIT-24, NAV-08
  // spec: VIEW-16-COLLAPSE-OVERRIDE
  it("keyboardShortcutDuringExplanation_whenOnScreenExpanded_toggleClearsExplanationAndCollapsesPersonSet", () => {
    const {
      hook,
      clearExplanationOnHumanViewChange,
      assertStartingPreconditions,
      rerenderWithClearedExplanation,
    } = mountFiltersHarness({
      explanationView: activeExplanationWithBubbleOverride([]),
      collapsedBubbleIds: [],
    });

    assertStartingPreconditions([]);

    act(() => {
      hook.result.current.toggleSpeechBubbleCollapsed(BUBBLE_ID);
    });

    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    rerenderWithClearedExplanation();
    expect(hook.result.current.collapsedBubbleIds).toEqual([BUBBLE_ID]);
  });

  // feature: EDIT-24
  // spec: VIEW-16-COLLAPSE-OVERRIDE
  it("withoutExplanation_togglePersonCollapsedSetOnly", () => {
    const { hook, clearExplanationOnHumanViewChange, assertStartingPreconditions } =
      mountFiltersHarness({
        explanationView: null,
        collapsedBubbleIds: [],
      });

    assertStartingPreconditions([]);

    act(() => {
      hook.result.current.toggleSpeechBubbleCollapsed(BUBBLE_ID);
    });

    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    expect(hook.result.current.collapsedBubbleIds).toEqual([BUBBLE_ID]);
  });
});