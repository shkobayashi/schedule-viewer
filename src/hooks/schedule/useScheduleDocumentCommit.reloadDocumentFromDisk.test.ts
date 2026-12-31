/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DocumentSnapshot } from "../../core/schedule/history";
import { defaultScheduleFilterViewState } from "../../features/filter/model/scheduleFilterPersistence";
import { sampleScheduleDocument } from "../../sample/schedule";
import {
  useScheduleDocumentCommit,
  type ScheduleDocumentCommitBridge,
} from "./useScheduleDocumentCommit";

function makeBridge(): ScheduleDocumentCommitBridge {
  return {
    setTitle: vi.fn(),
    setCategories: vi.fn(),
    setMilestoneGroups: vi.fn(),
    setMilestones: vi.fn(),
    setLevels: vi.fn(),
    setOutline: vi.fn(),
    setConnections: vi.fn(),
    setBubbles: vi.fn(),
    setHiddenMilestoneGroupIds: vi.fn(),
    setHiddenMilestoneIds: vi.fn(),
    setTaskSelection: vi.fn(),
    setLineageTaskId: vi.fn(),
    setDuplicatingTaskId: vi.fn(),
    setEditingNoteTaskId: vi.fn(),
    setEditingMilestoneId: vi.fn(),
    setEditingHierarchy: vi.fn(),
    setAddingHierarchy: vi.fn(),
    setDeletingHierarchy: vi.fn(),
    setCollapsed: vi.fn(),
    setFilters: vi.fn(),
    setSearchField: vi.fn(),
    setExplanationView: vi.fn(),
    setExplanationOverlay: vi.fn(),
    setDiskEpoch: vi.fn(),
    setReorderPreview: vi.fn(),
    pruneUiForDocument: vi.fn(),
    skipBubbleAutoSelectIdsRef: { current: new Set() },
    applyPartialFilterViewState: vi.fn(),
    clearExplanationSession: vi.fn(),
    explanationViewRef: { current: null },
    explanationOverlayRef: { current: null },
  };
}

function initialSnapshot(): DocumentSnapshot {
  const doc = sampleScheduleDocument();
  return {
    title: doc.title,
    categories: doc.categories,
    milestoneGroups: doc.milestoneGroups,
    milestones: doc.milestones,
    levels: doc.levels,
    outline: doc.outline,
    connections: doc.connections,
  };
}

describe("reloadDocumentFromDisk — external reflect / same path", () => {
  it("does not reset filters, collapse, or selection defaults", () => {
    const documentRef = { current: initialSnapshot() };
    const bridgeRef = { current: makeBridge() };
    const { result } = renderHook(() =>
      useScheduleDocumentCommit({
        initialTitle: documentRef.current.title,
        initialCategories: documentRef.current.categories,
        initialMilestoneGroups: documentRef.current.milestoneGroups,
        initialMilestones: documentRef.current.milestones,
        effectiveFieldDefs: [],
        documentRef,
        bridgeRef,
      }),
    );
    const defaults = defaultScheduleFilterViewState();
    result.current.reloadDocumentFromDisk(sampleScheduleDocument());
    expect(bridgeRef.current.setFilters).not.toHaveBeenCalledWith(
      defaults.filters,
    );
    expect(bridgeRef.current.setSearchField).not.toHaveBeenCalledWith(
      defaults.searchField,
    );
    expect(bridgeRef.current.setCollapsed).not.toHaveBeenCalledWith(new Set());
    expect(bridgeRef.current.setTaskSelection).not.toHaveBeenCalled();
    expect(bridgeRef.current.setLineageTaskId).not.toHaveBeenCalled();
  });
});