// 責務: 子の期間をつなぎ、親バーの開始・終了・塗り区間と、画面と HTML で使う配置寸法を返す。
import { addDays } from "../../../shared/date/utcDays";
import { parseDate } from "../../../shared/date/dates";

export type DateSpan = {
  start: string;
  end: string;
};

/** 終了日（含む）の翌日。タスクバーと同じ exclusive end。 */
export function spanExclusiveEnd(end: string): Date {
  return addDays(parseDate(end), 1);
}

export function summaryBarWidthPx(
  start: string,
  end: string,
  dateToX: (d: Date) => number,
  minWidth: number,
): { x: number; width: number } {
  const x = dateToX(parseDate(start));
  const width = Math.max(minWidth, dateToX(spanExclusiveEnd(end)) - x);
  return { x, width };
}

export function coveredSpanWidthPx(
  start: string,
  end: string,
  dateToX: (d: Date) => number,
  minWidth: number,
): number {
  return Math.max(
    minWidth,
    dateToX(spanExclusiveEnd(end)) - dateToX(parseDate(start)),
  );
}

export type SummarySpan = {
  start: string;
  end: string;
  /** 子が覆っている区間。隣り合う区間のあいだは空白。 */
  covered: DateSpan[];
};

/** 子の最早開始から最遅終了まで。接している区間はつなぎ、離れている区間は空白として残す。 */
export function summarizeSpans(
  spans: DateSpan[],
): SummarySpan | null {
  if (spans.length === 0) return null;
  const sorted = [...spans].sort((a, b) =>
    a.start < b.start ? -1 : a.start > b.start ? 1 : 0,
  );
  const covered: DateSpan[] = [];
  let current = { start: sorted[0].start, end: sorted[0].end };
  for (let i = 1; i < sorted.length; i += 1) {
    const next = sorted[i];
    const currentExclusiveEnd = spanExclusiveEnd(current.end);
    const nextStart = parseDate(next.start);
    if (nextStart.getTime() <= currentExclusiveEnd.getTime()) {
      if (next.end > current.end) current = { ...current, end: next.end };
    } else {
      covered.push(current);
      current = { start: next.start, end: next.end };
    }
  }
  covered.push(current);
  return {
    start: covered[0].start,
    end: covered[covered.length - 1].end,
    covered,
  };
}

/** 親行バーの高さ（px）。チャートの barHeight から求める。 */
export function summaryBarHeightPx(barHeight: number): number {
  return Math.max(3, Math.round(barHeight * 0.35));
}

/** 親行バー両端の三角キャップの高さ（px）。 */
export function summaryBarCapPx(summaryBarHeight: number): number {
  return Math.max(3, Math.round(summaryBarHeight * 0.9));
}

export type SummaryBarCoveredRect = {
  start: string;
  end: string;
  x: number;
  width: number;
};

export type SummaryBarGapLine = {
  x: number;
  width: number;
};

export type SummaryBarDrawLayout = {
  x: number;
  width: number;
  height: number;
  barY: number;
  cap: number;
  covered: SummaryBarCoveredRect[];
  gaps: SummaryBarGapLine[];
};

export function layoutSummaryBar(input: {
  summary: SummarySpan;
  y: number;
  rowHeight: number;
  barHeight: number;
  dateToX: (d: Date) => number;
}): SummaryBarDrawLayout {
  const { summary, y, rowHeight, barHeight, dateToX } = input;
  const { x, width } = summaryBarWidthPx(
    summary.start,
    summary.end,
    dateToX,
    6,
  );
  const height = summaryBarHeightPx(barHeight);
  const barY = y + (rowHeight - height) / 2;
  const cap = summaryBarCapPx(height);
  const sorted = [...summary.covered].sort((a, b) =>
    a.start.localeCompare(b.start),
  );
  const covered: SummaryBarCoveredRect[] = sorted.map((span) => ({
    start: span.start,
    end: span.end,
    x: dateToX(parseDate(span.start)) - x,
    width: coveredSpanWidthPx(span.start, span.end, dateToX, 2),
  }));
  const gaps: SummaryBarGapLine[] = [];
  let cursor = summary.start;
  for (const span of sorted) {
    if (span.start > cursor) {
      const gx = dateToX(parseDate(cursor)) - x;
      const gw = dateToX(parseDate(span.start)) - x - gx;
      if (gw > 2) {
        gaps.push({ x: gx, width: gw });
      }
    }
    cursor = span.end > cursor ? span.end : cursor;
  }
  if (cursor < summary.end) {
    const gx = dateToX(parseDate(cursor)) - x;
    const gw = dateToX(parseDate(summary.end)) - x - gx;
    if (gw > 2) {
      gaps.push({ x: gx, width: gw });
    }
  }
  return { x, width, height, barY, cap, covered, gaps };
}
