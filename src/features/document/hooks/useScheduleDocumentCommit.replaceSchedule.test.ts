/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import {
  REPLACE_SCHEDULE_REJECT_REASON,
} from "../../mcp/model/replaceSchedule";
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

describe("replaceScheduleDocument reject reason", () => {
  it("returns startup_recovery while blockDocumentEditsRef blocks edits", () => {
    const documentRef = { current: initialSnapshot() };
    const documentSetters = makeDocumentSetters();
    const selectionSetters = makeSelectionSetters();
    const bridgeRef = { current: makeBridge() };
    const blockDocumentEditsRef = { current: true };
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
        blockDocumentEditsRef,
      }),
    );
    const rejected = result.current.replaceScheduleDocument(sampleScheduleDocument());
    expect(rejected).toEqual({
      outcome: "rejected",
      reason: REPLACE_SCHEDULE_REJECT_REASON.startupRecovery,
    });
  });

  it("does not report startup_recovery after document edits are allowed", () => {
    const documentRef = { current: initialSnapshot() };
    const documentSetters = makeDocumentSetters();
    const selectionSetters = makeSelectionSetters();
    const bridgeRef = { current: makeBridge() };
    const blockDocumentEditsRef = { current: false };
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
        blockDocumentEditsRef,
      }),
    );
    const sameDoc = sampleScheduleDocument();
    const unchanged = result.current.replaceScheduleDocument(sameDoc);
    expect(unchanged.outcome).not.toBe("rejected");
    if (unchanged.outcome === "rejected") {
      expect(unchanged.reason).not.toBe(REPLACE_SCHEDULE_REJECT_REASON.startupRecovery);
    }
    const nextTitle = `${sameDoc.title}-mcp`;
    expect(
      result.current.replaceScheduleDocument({
        ...sameDoc,
        title: nextTitle,
      }).outcome,
    ).toBe("applied");
    expect(documentSetters.setTitle).toHaveBeenCalledWith(nextTitle);
    expect(documentSetters.setCategories).toHaveBeenCalled();
  });
});
