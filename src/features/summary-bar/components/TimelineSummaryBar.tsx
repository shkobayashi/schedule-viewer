// 責務: カテゴリ・グループ・見出し行の親バーを Konva で描く。
import { Group, Line, Rect } from "react-konva";
import type { ChartPalette } from "../../../shared/design/palette";
import {
  layoutSummaryBar,
  type SummarySpan,
} from "../model/summary";

export function TimelineSummaryBar({
  summary,
  y,
  rowHeight,
  barHeight,
  dateToX,
  chart,
}: {
  summary: SummarySpan;
  y: number;
  rowHeight: number;
  barHeight: number;
  dateToX: (d: Date) => number;
  chart: ChartPalette;
}) {
  const layout = layoutSummaryBar({
    summary,
    y,
    rowHeight,
    barHeight,
    dateToX,
  });
  const { x, width, height, barY, cap, covered, gaps } = layout;
  return (
    <Group x={x} y={barY} listening={false}>
      {covered.map((span) => (
        <Rect
          key={`${span.start}-${span.end}`}
          x={span.x}
          y={0}
          width={span.width}
          height={height}
          fill={chart.summaryCovered}
          cornerRadius={1}
        />
      ))}
      {gaps.map((gap, i) => (
        <Line
          key={`gap-${i}`}
          points={[gap.x, height / 2, gap.x + gap.width, height / 2]}
          stroke={chart.summaryGap}
          strokeWidth={1}
          dash={[4, 3]}
          listening={false}
        />
      ))}
      <Line
        points={[0, height, cap, height + cap, 0, height + cap]}
        closed
        fill={chart.summaryCovered}
        listening={false}
      />
      <Line
        points={[width, height, width - cap, height + cap, width, height + cap]}
        closed
        fill={chart.summaryCovered}
        listening={false}
      />
    </Group>
  );
}