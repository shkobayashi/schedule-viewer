import { addDays, daysBetween, isoDate } from "../shared/date/utcDays";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 実在する暦日の YYYY-MM-DD か（内部は UTC 暦日として保持）。 */
export function isIsoDateString(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = parseDate(value);
  if (Number.isNaN(parsed.getTime())) return false;
  return value === isoDate(parsed);
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** 実行時の本日（実行環境のローカル暦日、YYYY-MM-DD）。 */
export function todayIso(now: Date = new Date()): string {
  return isoDate(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())),
  );
}

export function utcMonthStart(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export function addUtcMonths(d: Date, n: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
}

export function fmtShort(d: Date): string {
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

/** 左一覧の列。YYYY-MM-DD の月日を `09/19` にする。 */
export function fmtMonthDay(iso: string): string {
  return `${iso.slice(5, 7)}/${iso.slice(8, 10)}`;
}

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"] as const;

export function fmtWeekday(d: Date): string {
  return WEEKDAY_LABELS[d.getUTCDay()] ?? "";
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function roundToDay(timelineStart: Date, d: Date): Date {
  return addDays(timelineStart, daysBetween(timelineStart, d));
}

export { isoDateAtChartX } from "../shared/chart-space/model/chartScrollMap";
export { addDays, daysBetween, isoDate, DAY_MS } from "../shared/date/utcDays";
