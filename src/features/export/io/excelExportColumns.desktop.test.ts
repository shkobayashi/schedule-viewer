import { afterEach, describe, expect, it, vi } from "vitest";
import { writeExcelExportFieldColumns } from "./excelExportColumnsStore";
import {
  getDesktopWindowDisplayCache,
  resetDesktopWindowDisplayCacheForTests,
  setDesktopWindowDisplayCache,
} from "../../window/model/windowDisplayDesktopBridge";
import { DEFAULT_WINDOW_DISPLAY_STATE } from "../../window/model/windowDisplayTypes";

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
}));

describe("desktop excel field column persistence", () => {
  afterEach(() => {
    resetDesktopWindowDisplayCacheForTests();
  });

  it("merges unknown field keys when writing on desktop", () => {
    setDesktopWindowDisplayCache({
      ...DEFAULT_WINDOW_DISPLAY_STATE,
      excelFieldColumns: { other_file_key: true },
    });
    writeExcelExportFieldColumns({ current_key: false });
    expect(getDesktopWindowDisplayCache()?.excelFieldColumns).toEqual({
      other_file_key: true,
      current_key: false,
    });
  });
});