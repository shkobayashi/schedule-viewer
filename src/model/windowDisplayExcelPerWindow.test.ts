import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getDesktopWindowDisplayCache,
  setDesktopWindowDisplayCache,
  resetDesktopWindowDisplayCacheForTests,
} from "../features/window/model/windowDisplayDesktopBridge";
import { DEFAULT_WINDOW_DISPLAY_STATE } from "../features/window/model/windowDisplayTypes";
import {
  DEFAULT_EXCEL_EXPORT_COLUMNS,
} from "../features/export/model/excelExportColumns";
import {
  readExcelExportColumns,
  writeExcelExportColumns,
} from "../features/export/io/excelExportColumnsStore";

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: vi.fn(),
}));

describe("per-window excel export columns", () => {
  afterEach(() => {
    resetDesktopWindowDisplayCacheForTests();
  });

  it("keeps separate excel column maps per in-memory entry", () => {
    setDesktopWindowDisplayCache({
      ...DEFAULT_WINDOW_DISPLAY_STATE,
      excelColumns: { ...DEFAULT_EXCEL_EXPORT_COLUMNS, note: false },
    });
    const first = readExcelExportColumns();
    expect(first.note).toBe(false);

    setDesktopWindowDisplayCache({
      ...DEFAULT_WINDOW_DISPLAY_STATE,
      excelColumns: { ...DEFAULT_EXCEL_EXPORT_COLUMNS, note: true },
    });
    const second = readExcelExportColumns();
    expect(second.note).toBe(true);
    expect(getDesktopWindowDisplayCache()?.excelColumns.note).toBe(true);
  });

  it("round-trips note checkbox without collapsing entries", () => {
    setDesktopWindowDisplayCache({
      ...DEFAULT_WINDOW_DISPLAY_STATE,
      excelColumns: { ...DEFAULT_EXCEL_EXPORT_COLUMNS, note: false },
    });
    writeExcelExportColumns({
      ...DEFAULT_EXCEL_EXPORT_COLUMNS,
      note: true,
    });
    expect(readExcelExportColumns().note).toBe(true);
    expect(getDesktopWindowDisplayCache()?.excelColumns.note).toBe(true);
  });
});