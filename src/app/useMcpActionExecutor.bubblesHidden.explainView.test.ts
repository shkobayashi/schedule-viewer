/** @vitest-environment jsdom */
import { useRef } from "react";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BUILTIN_STATUS_ITEMS } from "../core/catalog/statusCatalog";
import { emptyTaskSelection, type TaskSelectionState } from "../features/task-edit/model/taskSelection";
import type {
  ScheduleDocument,
  ScheduleId,
} from "../core/schedule/types";
import type { VisibleRow } from "../features/row/model/visibleRow";
import { loadRegressionSchedule } from "../test-support/searchErrorKeysFixtures";
import { snapshotFromDocument } from "../features/document/model/documentSnapshot";
import { useScheduleExplain } from "../features/explain/hooks/useScheduleExplain";
import { useScheduleFilters } from "../features/filter/hooks/useScheduleFilters";
import { useMcpActionExecutor, type UseMcpActionExecutorInput } from "../features/mcp/hooks/useMcpActionExecutor";
import { DEFAULT_FILTERS } from "../features/filter/model/filterChips";
import {
  readExcelExportColumns,
  readExcelExportFieldColumns,
} from "../features/export/io/excelExportColumnsStore";
import type { ReplaceScheduleDocumentResult } from "../features/mcp/model/replaceSchedule";
import { SCHEDULE_SCHEMA_VERSION } from "../core/schedule/types";

const TASK_A = "e1000001-0000-4000-8000-000000000001" as ScheduleId;

function unchangedReplace(): ReplaceScheduleDocumentResult {
  return { outcome: "unchanged", screenJson: "" };
}

function baseMcpInput(
  overrides: Partial<UseMcpActionExecutorInput>,
): UseMcpActionExecutorInput {
  const sample = loadRegressionSchedule("smoke.schedule.json");
  return {
    getDocument: () => sample,
    visibleRows: [],
    levels: null,
    replaceScheduleDocument: () => unchangedReplace(),
    scheduleFilePath: null,
    getScheduleFilePath: () => null,
    fields: [],
    getCanonicalJson: () => "",
    documentTitle: sample.title,
    setBaselineAfterSave: vi.fn(),
    isDirty: false,
    getIsDirty: () => false,
    openPathWithoutDialog: async () => ({ ok: true, text: "" }),
    getCollapsed: () => new Set(),
    getFilterViewState: () => ({
      filters: DEFAULT_FILTERS,
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      collapsedCategoryIds: [],
      collapsedGroupIds: [],
      collapsedBubbleIds: [],
      bubblesHidden: false,
    }),
    applyPartialFilterViewState: vi.fn(),
    applyMcpSetViewLineage: vi.fn(),
    clearExplanationOnSetView: vi.fn(),
    runExplainViewAction: () => ({ ok: true, text: "" }),
    runExplainOverlayAction: () => ({ ok: true, text: "" }),
    getExplanationOverlay: () => null,
    applySetViewPreferences: vi.fn(),
    applySetViewTimeline: vi.fn(),
    applyCalendarAction: async () => ({ ok: true, text: "" }),
    runExport: async () => ({ ok: true, text: "" }),
    undo: () => false,
    redo: () => false,
    memberCatalogSave: async () => ({ ok: true, text: "" }),
    colorCatalogSave: async () => ({ ok: true, text: "" }),
    statusCatalogSave: async () => ({ ok: true, text: "" }),
    fieldCatalogSave: async () => ({ ok: true, text: "" }),
    exportWorkspaceToFolder: async () => ({ ok: true, text: "" }),
    mcpUiBlocking: () => false,
    readExcelExportColumns,
    readExcelExportFieldColumns,
    scheduleFileAccess: {
      resolveComparisonPath: async (path) => path,
      readOpenFile: async () => "",
      checkChanged: async () => false,
      saveAtPath: async (path) => path,
    },
    windowAccess: {
      createScheduleWindowViaTauri: async () => "main",
      focusScheduleWindowViaTauri: async () => {},
      readDroppedScheduleFileViaTauri: async () => "",
    },
    ...overrides,
  };
}

function useMcpBubblesHiddenIntegration() {
  const loaded = loadRegressionSchedule("smoke.schedule.json");
  const documentRef = useRef(snapshotFromDocument(loaded));
  const prunedHiddenMilestoneGroupIdsRef = useRef<ScheduleId[]>([]);
  const displayedCollapsedRef = useRef<ReadonlySet<string>>(new Set());
  const visibleRowsRef = useRef<VisibleRow[]>([]);
  let taskSelection = emptyTaskSelection();
  const setTaskSelection = (
    next: TaskSelectionState | ((prev: TaskSelectionState) => TaskSelectionState),
  ) => {
    taskSelection = typeof next === "function" ? next(taskSelection) : next;
  };
  const clearSpeechBubbleSelection = vi.fn();

  const explain = useScheduleExplain({
    documentRef,
    prunedHiddenMilestoneGroupIdsRef,
    displayedCollapsedRef,
    visibleRowsRef,
    setTaskSelection,
  });

  const filters = useScheduleFilters({
    title: loaded.title,
    categories: loaded.categories,
    milestoneGroups: loaded.milestoneGroups,
    milestones: loaded.milestones,
    levels: loaded.levels,
    outline: loaded.outline,
    memberCatalog: null,
    memberCatalogSettled: true,
    statuses: BUILTIN_STATUS_ITEMS,
    statusCatalogSettled: true,
    effectiveFieldDefs: [],
    fieldExtensionCatalogSettled: true,
    explanationView: explain.explanationView,
    clearExplanationOnHumanViewChange: explain.clearExplanationOnHumanViewChange,
    setTaskSelection,
    clearSpeechBubbleSelection,
  });

  const document = (): ScheduleDocument => ({
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    ...documentRef.current,
  });

  const mcp = useMcpActionExecutor(
    baseMcpInput({
      getDocument: document,
      getFilterViewState: filters.getFilterViewState,
      applyPartialFilterViewState: filters.applyPartialFilterViewState,
      clearExplanationOnSetView: explain.clearExplanationSession,
      clearSpeechBubbleSelection,
      runExplainViewAction: explain.runExplainViewAction,
      getExplanationOverlay: () => explain.explanationOverlayRef.current,
    }),
  );

  return { mcp, filters, explain };
}

describe("useMcpActionExecutor bubblesHidden and explain_view", () => {
  it("applyExplainView_leavesBubblesHiddenUnchangedAfterSetView", async () => {
    const { result } = renderHook(() => useMcpBubblesHiddenIntegration());

    await act(async () => {
      const setHidden = await result.current.mcp.applySetView({ bubblesHidden: true });
      expect(setHidden).toEqual({ ok: true, text: "見方を変えました。" });
    });
    expect(result.current.filters.bubblesHidden).toBe(true);
    expect(result.current.filters.getFilterViewState().bubblesHidden).toBe(true);

    await act(async () => {
      const explained = await result.current.mcp.applyExplainView({
        taskIds: [TASK_A],
      });
      expect(explained).toEqual({ ok: true, text: "説明のための見え方にしました。" });
    });
    expect(result.current.filters.bubblesHidden).toBe(true);
    expect(result.current.filters.getFilterViewState().bubblesHidden).toBe(true);
    expect(result.current.explain.explanationView?.taskIds).toEqual(new Set([TASK_A]));
  });
});