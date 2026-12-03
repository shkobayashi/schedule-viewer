/** Excel で日付セルとして安全に書ける最小の暦日（この日より前は文字列のまま）。 */
export const EXCEL_EXPORT_MIN_ISO_DATE = "1900-03-01";

/** 左の日付列の幅（`yyyy-mm-dd` の 10 文字と見出しに足りる文字数）。 */
export const EXCEL_LEFT_DATE_COLUMN_WIDTH = 13;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isExcelExportDateCell(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return false;
  }
  return trimmed >= EXCEL_EXPORT_MIN_ISO_DATE;
}

/** 暦日のみ。タイムゾーンでずれないよう UTC 暦日で Excel シリアル（1899-12-30 起点）を出す。 */
export function excelSerialFromIsoDate(iso: string): number {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) {
    throw new Error(`invalid iso date: ${iso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return (Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000;
}