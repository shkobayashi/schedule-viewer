// 責務: Excel の左の列の選びを読み書きする。
import { isTauri } from "@tauri-apps/api/core";
import {
  getDesktopWindowDisplayCache,
  isDesktopWindowDisplayHydrated,
  patchDesktopWindowDisplay,
} from "../../window/model/windowDisplayDesktopBridge";
import type { ScheduleFieldDef } from "../../../core/schedule/types";
import {
  DEFAULT_EXCEL_EXPORT_COLUMNS,
  EXCEL_EXPORT_COLUMNS_LS_KEY,
  EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY,
  defaultExcelExportFieldColumns,
  mergeExcelExportFieldColumnsPreference,
  parseExcelExportColumns,
  parseExcelExportFieldColumns,
  type ExcelExportColumnsPreference,
  type ExcelExportFieldColumnsPreference,
} from "../model/excelExportColumns";

export function readExcelExportColumns(): ExcelExportColumnsPreference {
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    return { ...cache.excelColumns };
  }
  try {
    return parseExcelExportColumns(
      localStorage.getItem(EXCEL_EXPORT_COLUMNS_LS_KEY),
    );
  } catch {
    return { ...DEFAULT_EXCEL_EXPORT_COLUMNS };
  }
}

export function writeExcelExportColumns(
  value: ExcelExportColumnsPreference,
): void {
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    patchDesktopWindowDisplay({ excelColumns: value });
    return;
  }
  try {
    localStorage.setItem(EXCEL_EXPORT_COLUMNS_LS_KEY, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function readExcelExportFieldColumns(
  fieldDefs: readonly Pick<ScheduleFieldDef, "key">[],
): ExcelExportFieldColumnsPreference {
  const keys = fieldDefs.map((field) => field.key);
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    const next = defaultExcelExportFieldColumns(keys);
    for (const key of keys) {
      if (typeof cache.excelFieldColumns[key] === "boolean") {
        next[key] = cache.excelFieldColumns[key]!;
      }
    }
    return next;
  }
  try {
    return parseExcelExportFieldColumns(
      localStorage.getItem(EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY),
      keys,
    );
  } catch {
    return defaultExcelExportFieldColumns(keys);
  }
}

export function writeExcelExportFieldColumns(
  value: ExcelExportFieldColumnsPreference,
): void {
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    const cache = getDesktopWindowDisplayCache();
    const merged = mergeExcelExportFieldColumnsPreference(
      cache?.excelFieldColumns ?? {},
      value,
    );
    patchDesktopWindowDisplay({ excelFieldColumns: merged });
    return;
  }
  try {
    localStorage.setItem(
      EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY,
      JSON.stringify(value),
    );
  } catch {
    // ignore
  }
}
