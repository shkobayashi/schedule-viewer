// 責務: カレンダー一覧 ID と週末の初期文書を返す。
import {
  CALENDAR_SCHEMA_VERSION,
  type CalendarDocument,
} from "../../../core/catalog/calendarTypes";

/** 既存の ID とぶつからないカレンダー一覧 ID。 */
export function nextCalendarCatalogId(
  existingIds: readonly string[],
  base = "custom",
): string {
  const used = new Set(existingIds);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export function defaultWeekendCalendarDocument(): CalendarDocument {
  return {
    schemaVersion: CALENDAR_SCHEMA_VERSION,
    weekends: ["sat", "sun"],
    nonWorkingDays: [],
    workingDays: [],
  };
}

export function calendarDocumentToJson(document: CalendarDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}