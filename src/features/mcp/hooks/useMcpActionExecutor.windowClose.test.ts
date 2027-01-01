/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useMcpActionExecutor, type UseMcpActionExecutorInput } from "./useMcpActionExecutor";
import { DEFAULT_FILTERS } from "../../filter/model/filterChips";
import {
  DEFAULT_EXCEL_EXPORT_COLUMNS,
  defaultExcelExportFieldColumns,
} from "../../export/model/excelExportColumns";
import { loadRegressionSchedule } from "../../../test-support/searchErrorKeysFixtures";
import { documentToJsonString } from "../../../core/schedule/serialize";
import type { ScheduleDocument } from "../../../core/schedule/types";
import {
  finishWindowDestroyAfterMcpReply,
  resetMcpWindowCloseCoordinationForTest,
  resolveMcpWindowCloseUnregisterWait,
  setMcpWindowCloseFinishDestroy,
} from "../../window/model/windowCloseCoordination";

const closeMock = vi.hoisted(() => vi.fn(async () => {}));
const invokeMock = vi.hoisted(() =>
  vi.fn<(command: string) => Promise<unknown>>(async () => undefined),
);

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: invokeMock,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    close: closeMock,
    setFocus: vi.fn(),
  }),
}));

const savedDocument = (): ScheduleDocument =>
  structuredClone(loadRegressionSchedule("smoke.schedule.json"));

const canonicalJson = documentToJsonString(savedDocument());

function baseInput(
  overrides: Partial<UseMcpActionExecutorInput> = {},
): UseMcpActionExecutorInput {
  return {
    getDocument: () => savedDocument(),
    visibleRows: [],
    levels: null,
    replaceScheduleDocument: () => ({
      outcome: "unchanged",
      screenJson: canonicalJson,
    }),
    scheduleFilePath: "/tmp/regression/smoke.schedule.json",
    getScheduleFilePath: () => "/tmp/regression/smoke.schedule.json",
    fields: [],
    getCanonicalJson: () => canonicalJson,
    documentTitle: "T",
    setBaselineAfterSave: vi.fn(),
    isDirty: true,
    getIsDirty: () => true,
    openPathWithoutDialog: async () => ({ ok: true, text: "" }),
    getCollapsed: () => new Set(),
    getFilterViewState: () => ({
      filters: DEFAULT_FILTERS,
      searchField: "name" as const,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      collapsedCategoryIds: [],
      collapsedGroupIds: [],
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
      readOpenFile: async () => canonicalJson,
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

describe("useMcpActionExecutor runCloseWindow", () => {
  it("returns only after unregister completes; destroying close runs after the MCP reply", async () => {
    resetMcpWindowCloseCoordinationForTest();
    closeMock.mockClear();
    invokeMock.mockClear();
    setMcpWindowCloseFinishDestroy(async () => {
      await closeMock();
    });

    let releaseUnregister!: () => void;
    const unregisterBlocked = new Promise<void>((resolve) => {
      releaseUnregister = resolve;
    });
    invokeMock.mockImplementation(async (command) => {
      if (command === "unregister_window_session") {
        await unregisterBlocked;
      }
    });
    closeMock.mockImplementation(async () => {
      queueMicrotask(() => {
        void (async () => {
          await invokeMock("unregister_window_session");
          resolveMcpWindowCloseUnregisterWait();
        })();
      });
    });

    const { result } = renderHook(() => useMcpActionExecutor(baseInput()));
    const closePromise = Promise.resolve(
      result.current.runCloseWindow(null, { discardUnsaved: true }),
    );

    await vi.waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("unregister_window_session");
    });

    let settled = false;
    void closePromise.then(() => {
      settled = true;
    });
    await new Promise<void>((resolve) => {
      queueMicrotask(() => resolve());
    });
    expect(settled).toBe(false);

    releaseUnregister();
    await expect(closePromise).resolves.toEqual({
      ok: true,
      text: "閉じました。",
    });
    expect(closeMock).toHaveBeenCalledTimes(1);

    await finishWindowDestroyAfterMcpReply();
    expect(closeMock).toHaveBeenCalledTimes(2);

    resetMcpWindowCloseCoordinationForTest();
  });
});