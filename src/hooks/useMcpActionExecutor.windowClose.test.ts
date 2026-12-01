/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useMcpActionExecutor, type UseMcpActionExecutorInput } from "./useMcpActionExecutor";
import { DEFAULT_FILTERS } from "../model/filterChips";
import { loadRegressionSchedule } from "../test/searchErrorKeysFixtures";
import { documentToJsonString } from "../model/serialize";
import type { ScheduleDocument } from "../model/types";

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
    ...overrides,
  };
}

describe("useMcpActionExecutor runCloseWindow", () => {
  it("does not unregister before window.close; the close handler flushes recovery", async () => {
    closeMock.mockClear();
    invokeMock.mockClear();
    const { result } = renderHook(() => useMcpActionExecutor(baseInput()));
    const out = await result.current.runCloseWindow(
      null,
      { discardUnsaved: true },
    );
    expect(out.ok).toBe(true);
    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).not.toHaveBeenCalledWith("unregister_window_session");
    expect(invokeMock).not.toHaveBeenCalledWith("write_schedule_recovery");
  });
});