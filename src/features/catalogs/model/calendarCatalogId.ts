// 責務: カレンダー取り込みファイル名から一覧 ID を返す。
function catalogIdFromFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const stem = base.replace(/\.json$/i, "").trim();
  return stem || "calendar";
}

/** 取り込みファイル名からライブラリ ID を得る（`jp-2026.calendar.json` → `jp-2026`）。 */
export function calendarCatalogIdFromFilename(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const trimmed = base.trim();
  if (trimmed.toLowerCase().endsWith(".calendar.json")) {
    const stem = trimmed.slice(0, -".calendar.json".length).trim();
    return stem || catalogIdFromFilename(filename);
  }
  return catalogIdFromFilename(filename);
}

/** @deprecated 表示名互換。一覧 ID を返す。 */
export function calendarLabelFromFilename(filename: string): string {
  return calendarCatalogIdFromFilename(filename);
}
