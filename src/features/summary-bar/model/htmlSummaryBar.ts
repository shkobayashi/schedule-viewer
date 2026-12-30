// 責務: HTML と SVG の書き出し用に親バーの塗り、点線、角を組み立てる。
import { layoutSummaryBar, type SummarySpan } from "./summary";

function n(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function renderSummaryBarSvg(
  summary: SummarySpan,
  y: number,
  rowHeight: number,
  barHeight: number,
  dateToX: (d: Date) => number,
  summaryCovered: string,
  summaryGap: string,
): string {
  const layout = layoutSummaryBar({
    summary,
    y,
    rowHeight,
    barHeight,
    dateToX,
  });
  const { x, width, height, barY, cap, covered, gaps } = layout;
  const parts: string[] = [];
  for (const span of covered) {
    parts.push(
      `<rect x="${n(x + span.x)}" y="${n(barY)}" width="${n(span.width)}" height="${n(height)}" fill="${summaryCovered}"/>`,
    );
  }
  for (const gap of gaps) {
    parts.push(
      `<line x1="${n(x + gap.x)}" y1="${n(barY + height / 2)}" x2="${n(x + gap.x + gap.width)}" y2="${n(barY + height / 2)}" stroke="${summaryGap}" stroke-width="1" stroke-dasharray="4 3"/>`,
    );
  }
  parts.push(
    `<polygon points="${n(x)},${n(barY + height)} ${n(x + cap)},${n(barY + height + cap)} ${n(x)},${n(barY + height + cap)}" fill="${summaryCovered}"/>`,
    `<polygon points="${n(x + width)},${n(barY + height)} ${n(x + width - cap)},${n(barY + height + cap)} ${n(x + width)},${n(barY + height + cap)}" fill="${summaryCovered}"/>`,
  );
  return parts.join("\n  ");
}