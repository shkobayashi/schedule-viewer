import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { executeMcpActionTool } from "../model/mcpActionExecutor";
import { useMcpActionExecutor, type UseMcpActionExecutorInput } from "./useMcpActionExecutor";
import { MCP_TOOL_SET_VIEW } from "../model/mcpToolNames";
import { DEFAULT_FILTERS } from "../../filter/model/filterChips";
import {
  DEFAULT_EXCEL_EXPORT_COLUMNS,
  defaultExcelExportFieldColumns,
} from "../../export/model/excelExportColumns";
import {
  executeMcpCalendarAction,
  type McpCalendarActionDeps,
} from "../model/mcpCalendarAction";
import { loadRegressionSchedule } from "../../../test-support/searchErrorKeysFixtures";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
} from "../../../core/schedule/types";

const sampleDocument = (): ScheduleDocument =>
  structuredClone(loadRegressionSchedule("smoke.schedule.json"));

function baseInput(
  overrides: Partial<UseMcpActionExecutorInput> = {},
): UseMcpActionExecutorInput {
  return {
    getDocument: () => sampleDocument(),
    visibleRows: [],
    levels: null,
    replaceScheduleDocument: () => ({
      outcome: "unchanged",
      screenJson: "{}",
    }),
    scheduleFilePath: null,
    getScheduleFilePath: () => null,
    fields: [],
    getCanonicalJson: () => "{}",
    documentTitle: "T",
    setBaselineAfterSave: vi.fn(),
    isDirty: false,
    getIsDirty: () => false,
    openPathWithoutDialog: async () => ({ ok: true, text: "" }),
    getCollapsed: () => new Set(),
    getFilterViewState: () => ({
      filters: DEFAULT_FILTERS,
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: ["old-mark"],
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
    readExcelExportColumns: () => ({ ...DEFAULT_EXCEL_EXPORT_COLUMNS }),
    readExcelExportFieldColumns: (fieldDefs) =>
      defaultExcelExportFieldColumns(fieldDefs.map((field) => field.key)),
    scheduleFileAccess: {
      resolveComparisonPath: async (path) => path,
      readOpenFile: async () => "{}",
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

describe("useMcpActionExecutor set_view lineage and hidden marks", () => {
  // feature: MCP-01, VIEW-16, FILTER-08
  it("applySetView clears explanation for lineage but not for hiddenMilestoneIds", async () => {
    const clearExplanationOnSetView = vi.fn();
    const applyMcpSetViewLineage = vi.fn();
    const applyPartialFilterViewState = vi.fn();
    const { result } = renderHook(() =>
      useMcpActionExecutor(
        baseInput({
          clearExplanationOnSetView,
          applyMcpSetViewLineage,
          applyPartialFilterViewState,
        }),
      ),
    );

    const taskId = "e1000001-0000-4000-8000-000000000001";
    const lineageResult = await result.current.applySetView({
      lineage: { taskId, includesConnections: false },
    });
    expect(lineageResult).toEqual({ ok: true, text: "見方を変えました。" });
    expect(clearExplanationOnSetView).toHaveBeenCalledOnce();
    expect(applyMcpSetViewLineage).toHaveBeenCalledWith({
      taskId,
      includesConnections: false,
    });

    clearExplanationOnSetView.mockClear();
    const marksResult = await result.current.applySetView({
      hiddenMilestoneIds: [],
    });
    expect(marksResult).toEqual({ ok: true, text: "見方を変えました。" });
    expect(clearExplanationOnSetView).not.toHaveBeenCalled();
    expect(applyPartialFilterViewState).toHaveBeenCalledWith({
      hiddenMilestoneIds: [],
    });
  });

  // feature: MCP-01, VIEW-16, EDIT-24
  it("applySetView collapsedBubbleIds clears explanation then replaces person set", async () => {
    const clearExplanationOnSetView = vi.fn();
    const applyPartialFilterViewState = vi.fn();
    const bubbleId = "b1";
    const docWithBubble: ScheduleDocument = {
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: "T",
      categories: [],
      milestoneGroups: [],
      milestones: [],
      bubbles: [
        {
          id: bubbleId,
          target: { kind: "row", id: "t1" },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 8,
          dy: -40,
          width: 120,
          text: "note",
        },
      ],
    };
    const { result } = renderHook(() =>
      useMcpActionExecutor(
        baseInput({
          getDocument: () => docWithBubble,
          clearExplanationOnSetView,
          applyPartialFilterViewState,
        }),
      ),
    );
    const response = await result.current.applySetView({
      collapsedBubbleIds: [bubbleId],
    });
    expect(response).toEqual({ ok: true, text: "見方を変えました。" });
    expect(clearExplanationOnSetView).toHaveBeenCalledOnce();
    expect(applyPartialFilterViewState).toHaveBeenCalledWith({
      collapsedBubbleIds: [bubbleId],
    });
  });

  // feature: MCP-01, VIEW-16, EDIT-24
  it("applySetView bubblesHidden clears explanation then sets flag", async () => {
    const clearExplanationOnSetView = vi.fn();
    const applyPartialFilterViewState = vi.fn();
    const clearSpeechBubbleSelection = vi.fn();
    const { result } = renderHook(() =>
      useMcpActionExecutor(
        baseInput({
          clearExplanationOnSetView,
          applyPartialFilterViewState,
          clearSpeechBubbleSelection,
        }),
      ),
    );
    const response = await result.current.applySetView({ bubblesHidden: true });
    expect(response).toEqual({ ok: true, text: "見方を変えました。" });
    expect(clearExplanationOnSetView).toHaveBeenCalledOnce();
    expect(applyPartialFilterViewState).toHaveBeenCalledWith({
      bubblesHidden: true,
    });
    expect(clearSpeechBubbleSelection).toHaveBeenCalledOnce();
  });

  // feature: MCP-01, VIEW-16
  it("applySetView without collapsedBubbleIds during explanation does not clear", async () => {
    const clearExplanationOnSetView = vi.fn();
    const applySetViewPreferences = vi.fn();
    const { result } = renderHook(() =>
      useMcpActionExecutor(
        baseInput({
          clearExplanationOnSetView,
          applySetViewPreferences,
        }),
      ),
    );

    const response = await result.current.applySetView({
      scrollX: 0,
    });
    expect(response).toEqual({ ok: true, text: "見方を変えました。" });
    expect(clearExplanationOnSetView).not.toHaveBeenCalled();
    expect(applySetViewPreferences).toHaveBeenCalled();
  });

  // feature: MCP-01, SET-03
  it("applySetView calendar clear runs executeMcpCalendarAction and only deselects", async () => {
    const selectCatalog = vi.fn(async () => {});
    const calendarDeps: McpCalendarActionDeps = {
      workspaceBinding: null,
      scheduleFilePath: null,
      catalogSelection: {
        selectedMemberCatalogId: null,
        selectedStatusCatalogId: null,
        selectedColorCatalogId: null,
        selectedCalendarCatalogId: "jp-2026",
        selectedFieldExtensionIds: [],
      },
      collectWorkspaceSaveSlots: vi.fn(async () => ({
        members: { kind: "omit" as const },
        statuses: { kind: "omit" as const },
        calendar: { kind: "omit" as const },
        colors: { kind: "omit" as const },
        fieldExtensions: [],
        editableFieldExtension: { kind: "omit" as const },
      })),
      selectCatalog,
      importCatalog: vi.fn(async () => {}),
      readDroppedCalendarFile: vi.fn(async () => ""),
      readFileText: vi.fn(async () => null),
      saveWorkspace: vi.fn(async () => {}),
      applyWorkspaceFile: vi.fn(
        async (): Promise<{ ok: true; text: string } | { ok: false; message: string }> => ({
          ok: true,
          text: "",
        }),
      ),
    };
    const { result } = renderHook(() =>
      useMcpActionExecutor({
        ...baseInput(),
        applyCalendarAction: (action) =>
          executeMcpCalendarAction(calendarDeps, action),
      }),
    );
    const response = await result.current.applySetView({
      calendar: { kind: "clear" },
    });
    expect(response).toEqual({ ok: true, text: "見方を変えました。" });
    expect(selectCatalog).toHaveBeenCalledWith(null);
  });

  // feature: MCP-01, FILTER-08
  it("applySetView rejects unknown lineage task without touching filters", async () => {
    const applyPartialFilterViewState = vi.fn();
    const applyMcpSetViewLineage = vi.fn();
    const { result } = renderHook(() =>
      useMcpActionExecutor(
        baseInput({ applyPartialFilterViewState, applyMcpSetViewLineage }),
      ),
    );

    const response = await result.current.applySetView({
      lineage: {
        taskId: "00000000-0000-4000-8000-000000000099",
        includesConnections: false,
      },
      filters: { ...DEFAULT_FILTERS, status: "done" },
    });
    expect(response).toEqual({
      ok: false,
      message: "系統の起点のタスクが見つかりません。",
    });
    expect(applyMcpSetViewLineage).not.toHaveBeenCalled();
    expect(applyPartialFilterViewState).not.toHaveBeenCalled();
  });

  // feature: MCP-01, FILTER-08
  it("executeMcpActionTool_set_view passes parsed lineage with connections", async () => {
    const applyMcpSetViewLineage = vi.fn();
    const { result } = renderHook(() =>
      useMcpActionExecutor(baseInput({ applyMcpSetViewLineage })),
    );
    const taskId = "e1000001-0000-4000-8000-000000000001";
    await executeMcpActionTool(
      MCP_TOOL_SET_VIEW,
      {
        lineage: { taskId, includesConnections: true },
      },
      result.current,
    );
    expect(applyMcpSetViewLineage).toHaveBeenCalledWith({
      taskId,
      includesConnections: true,
    });
  });
});
