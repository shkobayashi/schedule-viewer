/** @vitest-environment jsdom */
import { render, waitFor } from "@testing-library/react";
import {
  useCallback,
  useMemo,
  useState,
  type RefObject,
} from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { McpActionExecutorContext } from "../model/mcpActionExecutor";
import { useMcpActionExecutor } from "./useMcpActionExecutor";
import {
  useMcpScreenBridge,
  type UseMcpScreenBridgeInput,
} from "./useMcpScreenBridge";
import { DEFAULT_FILTERS } from "../../filter/model/filterChips";
import {
  DEFAULT_EXCEL_EXPORT_COLUMNS,
  defaultExcelExportFieldColumns,
} from "../../export/model/excelExportColumns";
import { todayIso } from "../../../shared/date/dates";
import {
  MCP_TOOL_FILE_ACTION,
  MCP_TOOL_SET_VIEW,
} from "../../../model/mcpToolNames";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";
import { taskMatchesFilter } from "../../filter/model/taskFilters";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type Task,
} from "../../../core/schedule/types";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";

const SEEDED_TASK = "現状業務ヒアリング";
const HIDDEN_TASK = "設計レビュー";

type InvokeMock = (command: string, args?: unknown) => Promise<undefined>;
const invoke = vi.hoisted(() => vi.fn<InvokeMock>(async () => undefined));

type Deferred = {
  event: string;
  resolve: (off: () => void) => void;
};

const pendingListens = vi.hoisted(() => [] as Deferred[]);
const screenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ label: "main" }),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (event: string, handler: (payload: { payload: McpScreenRequest }) => void) =>
      new Promise<() => void>((resolve) => {
        if (event === "mcp-screen-request") {
          screenRequestHandler.current = handler;
        }
        pendingListens.push({ event, resolve });
      }),
  ),
}));

function resolveListen(event: string, off: () => void) {
  const index = pendingListens.findIndex((item) => item.event === event);
  expect(index).toBeGreaterThanOrEqual(0);
  const [item] = pendingListens.splice(index, 1);
  item.resolve(off);
}

function makeTask(id: string, name: string): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

function makeDocument(): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "set-view-export",
    categories: [],
    milestoneGroups: [],
    milestones: [],
    outline: [
      makeTask("00000000-0000-4000-8000-000000000001", SEEDED_TASK),
      makeTask("00000000-0000-4000-8000-000000000002", HIDDEN_TASK),
    ],
  };
}

type HarnessProps = {
  lastRenderVisibleNamesRef: RefObject<string[]>;
  exportRecordedNamesRef: RefObject<string[] | null>;
};

function SetViewExportHarness({
  lastRenderVisibleNamesRef,
  exportRecordedNamesRef,
}: HarnessProps) {
  const doc = useMemo(() => makeDocument(), []);
  const tasks: Task[] = (doc.outline ?? []).filter(
    (node): node is Task => !("children" in node),
  );
  const [filters, setFilters] = useState<ScheduleFilters>(DEFAULT_FILTERS);
  const [searchField, setSearchField] = useState<"name" | "note">("name");
  const today = todayIso();

  const visibleTaskNames = useMemo(
    () =>
      tasks
        .filter((task) => taskMatchesFilter(task, filters, today, null))
        .map((task) => task.name),
    [filters, tasks, today],
  );

  lastRenderVisibleNamesRef.current = visibleTaskNames;

  const getFilterViewState = useCallback(
    () => ({
      filters,
      searchField,
      hiddenMilestoneGroupIds: [] as string[],
    }),
    [filters, searchField],
  );

  const applyPartialFilterViewState = useCallback(
    (update: {
      filters?: ScheduleFilters;
      searchField?: "name" | "note";
    }) => {
      if (update.filters !== undefined) {
        setFilters({ ...update.filters, tags: [...update.filters.tags] });
      }
      if (update.searchField !== undefined) {
        setSearchField(update.searchField);
      }
    },
    [],
  );

  const runExport = useCallback(async () => {
    exportRecordedNamesRef.current = [...lastRenderVisibleNamesRef.current];
    return { ok: true as const, text: "/tmp/export.html" };
  }, [exportRecordedNamesRef, lastRenderVisibleNamesRef]);

  const mcpActionExecutor = useMcpActionExecutor({
    getDocument: () => doc,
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
    documentTitle: doc.title,
    setBaselineAfterSave: () => {},
    isDirty: false,
    getIsDirty: () => false,
    openPathWithoutDialog: async () => ({ ok: true, text: "" }),
    getCollapsed: () => new Set(),
    getFilterViewState,
    applyPartialFilterViewState,
    applyMcpSetViewLineage: () => {},
    clearExplanationOnSetView: () => {},
    runExplainViewAction: () => ({ ok: true, text: "" }),
    runExplainOverlayAction: () => ({ ok: true, text: "" }),
    getExplanationOverlay: () => null,
    applySetViewPreferences: () => {},
    applySetViewTimeline: () => {},
    applyCalendarAction: async () => ({ ok: true, text: "" }),
    runExport,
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
  });

  const bridgeInput = {
    selectedTaskId: null,
    selectedTaskIds: [],
    getScheduleFilePath: () => null,
    scheduleCurrentJson: "{}",
    scheduleBaselineJson: "{}",
    startupSettled: true,
    startupRecoveryDialogOpen: false,
    fileBusy: false,
    mcpReplaceUiBlocking: () => false,
    mcpUiBlocking: () => false,
    onDiscardInProgress: vi.fn(),
    mcpActionExecutor: mcpActionExecutor as McpActionExecutorContext,
    replaceScheduleDocument: vi.fn(),
    explainOverlayLiveAnchorsRef: { current: new Map() },
    bubbleMeasuredHeightsRef: { current: new Map() },
    linkPolylinesRef: { current: [] },
    mainElement: null,
    collapsedBubbleIds: new Set(),
  } as unknown as UseMcpScreenBridgeInput;

  useMcpScreenBridge(bridgeInput);
  return null;
}

async function mountHarnessReady(
  lastRenderVisibleNamesRef: RefObject<string[]>,
  exportRecordedNamesRef: RefObject<string[] | null>,
) {
  render(
    <SetViewExportHarness
      lastRenderVisibleNamesRef={lastRenderVisibleNamesRef}
      exportRecordedNamesRef={exportRecordedNamesRef}
    />,
  );
  resolveListen("mcp-in-progress-invalidated", vi.fn());
  resolveListen("mcp-screen-request", vi.fn());
  await waitFor(() => expect(screenRequestHandler.current).not.toBeNull());
}

function sendRequest(payload: McpScreenRequest) {
  expect(screenRequestHandler.current).not.toBeNull();
  screenRequestHandler.current!({ payload });
}

describe("useMcpScreenBridge set_view then export", () => {
  afterEach(() => {
    pendingListens.length = 0;
    screenRequestHandler.current = null;
    invoke.mockClear();
  });

  // feature: MCP-01, EXPORT-02
  it("set_view reply commits the name filter before file_action export records visible task names", async () => {
    const lastRenderVisibleNamesRef: RefObject<string[]> = { current: [] };
    const exportRecordedNamesRef: RefObject<string[] | null> = { current: null };

    let resolveSetViewReply!: () => void;
    const setViewReplySeen = new Promise<void>((resolve) => {
      resolveSetViewReply = resolve;
    });
    let resolveExportReply!: () => void;
    const exportReplySeen = new Promise<void>((resolve) => {
      resolveExportReply = resolve;
    });
    let visibleNamesAtSetViewReply: string[] | null = null;

    invoke.mockImplementation(async (command: string, args?: unknown) => {
      if (command === "mcp_reply") {
        const { id } = args as { id: string };
        if (id === "set-view-filter") {
          visibleNamesAtSetViewReply = [...lastRenderVisibleNamesRef.current];
          resolveSetViewReply();
        }
        if (id === "export-html") {
          resolveExportReply();
        }
      }
    });

    await mountHarnessReady(lastRenderVisibleNamesRef, exportRecordedNamesRef);

    expect(lastRenderVisibleNamesRef.current).toEqual([
      SEEDED_TASK,
      HIDDEN_TASK,
    ]);

    sendRequest({
      id: "set-view-filter",
      generation: 1,
      tool: MCP_TOOL_SET_VIEW,
      arguments: {
        filters: { ...DEFAULT_FILTERS, search: SEEDED_TASK },
        searchField: "name",
      },
    });

    await setViewReplySeen;

    expect(visibleNamesAtSetViewReply).toEqual([SEEDED_TASK]);
    expect(visibleNamesAtSetViewReply).not.toContain(HIDDEN_TASK);

    sendRequest({
      id: "export-html",
      generation: 2,
      tool: MCP_TOOL_FILE_ACTION,
      arguments: {
        action: "export",
        format: "html",
        path: "/tmp/export.html",
      },
    });

    await exportReplySeen;

    expect(exportRecordedNamesRef.current).toEqual([SEEDED_TASK]);
    expect(exportRecordedNamesRef.current).not.toContain(HIDDEN_TASK);
  });
});