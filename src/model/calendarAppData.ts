import { isTauri } from "@tauri-apps/api/core";
import type { CalendarDocument } from "../core/catalog/calendarTypes";
import {
  formatCalendarValidationErrors,
  validateCalendar,
} from "../core/catalog/validateCalendar";
import { stripUtf8Bom } from "./memberAppData";
import {
  createCatalogAppDataAccess,
  type AppCatalogSettings,
  writeBrowserStorage,
} from "./catalogAppDataLoader";

export type AppCalendarSettings = AppCatalogSettings;

const LS_BODY_LEGACY = "schedule-viewer/calendar/body";
const LS_LABEL_LEGACY = "schedule-viewer/calendar/label";

const calendarCatalogAccess = createCatalogAppDataAccess({
  browser: {
    catalogs: "schedule-viewer/calendars/catalogs",
    selected: "schedule-viewer/calendars/selected",
  },
  tauri: {
    getSettings: "get_calendars_settings",
    readCatalog: "read_calendar_catalog",
    importCatalog: "import_calendar_catalog",
    deleteCatalog: "delete_calendar_catalog",
    setSelectedCatalog: "set_selected_calendar_catalog",
    saveJson: "save_calendar_json",
    writeAtPath: "write_calendar_at_path",
  },
  maxImportBytes: 2 * 1024 * 1024,
  importTooLargeError: "カレンダーファイルが大きすぎます（上限 2 MB）",
  defaultIdFromFilename: "calendar",
});

function readBrowserCatalogsRaw(): Record<string, string> {
  const raw = localStorage.getItem("schedule-viewer/calendars/catalogs");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

function migrateBrowserCalendarLibraryOnce(): void {
  if (Object.keys(readBrowserCatalogsRaw()).length > 0) {
    return;
  }
  const body = localStorage.getItem(LS_BODY_LEGACY);
  if (!body) return;
  let data: unknown;
  try {
    data = JSON.parse(stripUtf8Bom(body));
  } catch {
    return;
  }
  const parsed = validateCalendar(data);
  if (!parsed.ok) return;
  const label = localStorage.getItem(LS_LABEL_LEGACY);
  const id = calendarCatalogIdFromFilename(label ?? "calendar.json");
  writeBrowserStorage(() => {
    localStorage.setItem(
      "schedule-viewer/calendars/catalogs",
      JSON.stringify({ [id]: body }),
    );
    localStorage.setItem("schedule-viewer/calendars/selected", id);
    localStorage.removeItem(LS_BODY_LEGACY);
    localStorage.removeItem(LS_LABEL_LEGACY);
  });
}

export async function loadAppCalendarSettings(): Promise<AppCalendarSettings> {
  if (!isTauri()) {
    migrateBrowserCalendarLibraryOnce();
  }
  return calendarCatalogAccess.loadAppSettings();
}

export function parseCalendarText(text: string): CalendarDocument {
  let data: unknown;
  try {
    data = JSON.parse(stripUtf8Bom(text));
  } catch {
    throw new Error("カレンダー JSON の形式が正しくありません。");
  }
  const result = validateCalendar(data);
  if (!result.ok) {
    throw new Error(formatCalendarValidationErrors(result.errors));
  }
  return result.document;
}

export async function readCalendarCatalog(
  catalogId: string,
): Promise<CalendarDocument | null> {
  const text = await calendarCatalogAccess.readCatalogText(catalogId);
  if (text == null) return null;
  return parseCalendarText(text);
}

export async function importCalendarCatalog(
  catalogId: string,
  contents: string,
  overwrite: boolean,
): Promise<void> {
  const body = stripUtf8Bom(contents);
  parseCalendarText(body);
  return calendarCatalogAccess.importCatalog(catalogId, body, overwrite);
}

export async function deleteCalendarCatalog(catalogId: string): Promise<void> {
  return calendarCatalogAccess.deleteCatalog(catalogId);
}

export async function setSelectedCalendarCatalog(
  catalogId: string | null,
): Promise<void> {
  return calendarCatalogAccess.setSelectedCatalog(catalogId);
}

export function pickCalendarJsonFile(): Promise<{
  name: string;
  contents: string;
} | null> {
  return calendarCatalogAccess.pickJsonFile();
}

/** 取り込みファイル名からライブラリ ID を得る（`jp-2026.calendar.json` → `jp-2026`）。 */
export function calendarCatalogIdFromFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const trimmed = base.trim();
  if (trimmed.toLowerCase().endsWith(".calendar.json")) {
    const stem = trimmed.slice(0, -".calendar.json".length).trim();
    return stem || calendarCatalogAccess.catalogIdFromFilename(filename);
  }
  return calendarCatalogAccess.catalogIdFromFilename(filename);
}

/** @deprecated 表示名互換。一覧 ID を返す。 */
export function calendarLabelFromFilename(filename: string): string {
  return calendarCatalogIdFromFilename(filename);
}