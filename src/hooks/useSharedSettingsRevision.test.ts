import { describe, expect, it } from "vitest";
import { AUTO_UPDATE_LS_KEY } from "../model/autoUpdate";
import { COLOR_SCHEME_LS_KEY } from "../model/colorScheme";
import { SETTINGS_REVISION_KEY } from "../model/sharedSettingsRevision";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import {
  ROW_DENSITY_LS_KEY,
  SHOW_LIGHTNING_LS_KEY,
  SIDEBAR_COLUMNS_LS_KEY,
} from "../model/viewPreferences";
import { SIDEBAR_WIDTH_LS_KEY } from "../model/sidebarWidth";
import {
  EXCEL_EXPORT_COLUMNS_LS_KEY,
  EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY,
} from "../model/excelExportColumns";
import { SHARED_STORAGE_KEYS } from "./useSharedSettingsRevision";

describe("SHARED_STORAGE_KEYS", () => {
  it("keeps app-scope keys only", () => {
    expect(SHARED_STORAGE_KEYS.has(COLOR_SCHEME_LS_KEY)).toBe(true);
    expect(SHARED_STORAGE_KEYS.has(AUTO_UPDATE_LS_KEY)).toBe(true);
    expect(SHARED_STORAGE_KEYS.has(SETTINGS_REVISION_KEY)).toBe(true);
    expect(SHARED_STORAGE_KEYS.has(DISPLAY_SCALE_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(SIDEBAR_WIDTH_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(ROW_DENSITY_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(SHOW_LIGHTNING_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(SIDEBAR_COLUMNS_LS_KEY)).toBe(false);
    expect(EXCEL_EXPORT_COLUMNS_LS_KEY).toBeTruthy();
    expect(SHARED_STORAGE_KEYS.has(EXCEL_EXPORT_COLUMNS_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY)).toBe(false);
  });
});