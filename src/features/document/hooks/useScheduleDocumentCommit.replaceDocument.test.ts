/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { defaultScheduleFilterViewState } from "../../filter/model/scheduleFilterPersistence";
import { sampleScheduleDocument } from "../../../sample/schedule";
import {
  useScheduleDocumentCommit,
  type ScheduleDocumentCommitBridge,
} from "./useScheduleDocumentCommit";
import type { ScheduleDocumentSetters } from "./useScheduleDocumentState";
import type { ScheduleSelectionSetters } from "./useScheduleDocumentCommit";

function makeDocumentSetters(): ScheduleDocumentSetters {
  return {
    setTitle: vi.fn(),
    setCategories: vi.fn(),
    setMilestoneGroups: vi.fn(),
    setMilestones: vi.fn(),
    setLevels: vi.fn(),
    setOutline: vi.fn(),
    setConnections: vi.fn(),
    setBubbles: vi.fn(),
  };
}

function makeSelectionSetters(): ScheduleSelectionSetters {
  return {
    setTaskSelection: vi.fn(),
  };
}

function makeBridge(): ScheduleDocumentCommitBridge {
  return {
    setHiddenMilestoneGroupIds: vi.fn(),
    setHiddenMilestoneIds: vi.fn(),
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

describe("replaceDocument file-bound view reset", () => {
  it("resets filters and band marks to defaults without touching display prefs", () => {
    const documentRef = { current: initialSnapshot() };
    const documentSetters = makeDocumentSetters();
    const selectionSetters = makeSelectionSetters();
    const bridgeRef = { current: makeBridge() };
    const { result } = renderHook(() =>
      useScheduleDocumentCommit({
        initialTitle: documentRef.current.title,
        initialCategories: documentRef.current.categories,
        initialMilestoneGroups: documentRef.current.milestoneGroups,
        initialMilestones: documentRef.current.milestones,
        effectiveFieldDefs: [],
        documentRef,
        documentSettersRef: { current: documentSetters },
        selectionSettersRef: { current: selectionSetters },
        bridgeRef,
      }),
    );
    const defaults = defaultScheduleFilterViewState();
    const opened = sampleScheduleDocument();
    result.current.replaceDocument(opened);
    expect(documentSetters.setTitle).toHaveBeenCalledWith(opened.title);
    expect(documentSetters.setCategories).toHaveBeenCalledWith(opened.categories);
    expect(documentSetters.setMilestoneGroups).toHaveBeenCalledWith(
      opened.milestoneGroups,
    );
    expect(documentSetters.setMilestones).toHaveBeenCalledWith(opened.milestones);
    expect(bridgeRef.current.setFilters).toHaveBeenCalledWith(defaults.filters);
    expect(bridgeRef.current.setSearchField).toHaveBeenCalledWith(
      defaults.searchField,
    );
    expect(bridgeRef.current.setHiddenMilestoneGroupIds).toHaveBeenCalledWith(
      defaults.hiddenMilestoneGroupIds,
    );
    expect(bridgeRef.current.setHiddenMilestoneIds).toHaveBeenCalledWith(
      defaults.hiddenMilestoneIds,
    );
    expect(selectionSetters.setTaskSelection).toHaveBeenCalled();
    expect(bridgeRef.current.setLineageTaskId).toHaveBeenCalledWith(null);
    expect(bridgeRef.current.setCollapsed).toHaveBeenCalledWith(new Set());
  });

  it("keeps filters and collapse when resetFileBoundView is false (same file reopen)", () => {
    const documentRef = { current: initialSnapshot() };
    const documentSetters = makeDocumentSetters();
    const selectionSetters = makeSelectionSetters();
    const bridgeRef = { current: makeBridge() };
    const { result } = renderHook(() =>
      useScheduleDocumentCommit({
        initialTitle: documentRef.current.title,
        initialCategories: documentRef.current.categories,
        initialMilestoneGroups: documentRef.current.milestoneGroups,
        initialMilestones: documentRef.current.milestones,
        effectiveFieldDefs: [],
        documentRef,
        documentSettersRef: { current: documentSetters },
        selectionSettersRef: { current: selectionSetters },
        bridgeRef,
      }),
    );
    vi.mocked(bridgeRef.current.setFilters).mockClear();
    vi.mocked(bridgeRef.current.setCollapsed).mockClear();
    vi.mocked(bridgeRef.current.setSearchField).mockClear();
    result.current.replaceDocument(sampleScheduleDocument(), {
      resetFileBoundView: false,
    });
    expect(bridgeRef.current.setFilters).not.toHaveBeenCalled();
    expect(bridgeRef.current.setSearchField).not.toHaveBeenCalled();
    expect(bridgeRef.current.setCollapsed).not.toHaveBeenCalled();
  });
});