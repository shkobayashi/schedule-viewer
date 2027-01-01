// 責務: タイムライン上の繋がり円弧とラベルを描画する。
import { Group, Line, Text } from "react-konva";
import type { ChartHover } from "../../bar/model/chartHitTest";
import { collectTaskBarLabelObstacles } from "../../bar/model/chartTextMetrics";
import {
  CONNECTION_HALO_STROKE_WIDTH,
  CONNECTION_STROKE_WIDTH,
} from "../model/connectionArcGeometry";
import {
  connectionArcLabelFontSize,
  layoutConnectionArcLabelsInOrder,
} from "../model/connectionArcLabelLayout";
import { duplicateMemberNamesFromCatalog } from "../../catalogs/model/assigneeDisplay";
import { KONVA_FONT_FAMILY } from "../../../shared/design/fontStack";
import type { ChartPalette } from "../../../shared/design/palette";
import type { PreparedTimelineConnectionArc } from "../model/timelinePreparedConnectionArcs";
import type { TimelineLiveAnchor } from "../../bar/model/timelineLiveAnchors";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export function TimelineConnectionArcs({
  preparedConnectionArcs,
  hover,
  chart,
  visibleRows,
  scrollY,
  rowHeight,
  barHeight,
  bodyHeight,
  dateToX,
  pxPerDay,
  tier,
  memberCatalog,
  liveAnchors,
}: {
  preparedConnectionArcs: readonly PreparedTimelineConnectionArc[];
  hover: ChartHover;
  chart: ChartPalette;
  visibleRows: readonly VisibleRow[];
  scrollY: number;
  rowHeight: number;
  barHeight: number;
  bodyHeight: number;
  dateToX: (d: Date) => number;
  pxPerDay: number;
  tier: "day" | "week" | "month";
  memberCatalog: Map<MemberId, Member> | null;
  liveAnchors: ReadonlyMap<ScheduleId, TimelineLiveAnchor>;
}) {
  if (preparedConnectionArcs.length === 0) return null;
  const labelFontSize = connectionArcLabelFontSize(barHeight);
  const assigneeDuplicateNames = duplicateMemberNamesFromCatalog(memberCatalog);
  const barLabelObstacles = collectTaskBarLabelObstacles(
    visibleRows,
    scrollY,
    rowHeight,
    barHeight,
    bodyHeight,
    dateToX,
    pxPerDay,
    tier,
    memberCatalog,
    assigneeDuplicateNames,
    liveAnchors,
  );

  const labelLayouts = layoutConnectionArcLabelsInOrder(
    preparedConnectionArcs.map((item) => ({
      labelX: item.geom.labelX,
      labelY: item.geom.labelY,
      label: item.connection.label,
    })),
    barLabelObstacles,
    labelFontSize,
    0,
  );

  return preparedConnectionArcs.map((item, index) => {
    const layout = labelLayouts[index]!;
    const hovered =
      hover.link?.kind === "connection" &&
      hover.link.fromId === item.taskA &&
      hover.link.toId === item.taskB;
    const strokeBoost = hovered ? 1.5 : 0;
    const key = `${item.taskA}-${item.taskB}-${item.connection.label}`;
    return (
      <Group key={key} listening={false}>
        <Line
          points={item.geom.points}
          stroke={chart.connectionArcHalo}
          strokeWidth={CONNECTION_HALO_STROKE_WIDTH + strokeBoost}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
        <Line
          points={item.geom.points}
          stroke={chart.connectionArc}
          strokeWidth={CONNECTION_STROKE_WIDTH + strokeBoost}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
        <Text
          x={layout.x}
          y={layout.y}
          text={item.connection.label}
          fontSize={labelFontSize}
          fontFamily={KONVA_FONT_FAMILY}
          fill={chart.connectionArcLabel}
          align="center"
          offsetX={layout.offsetX}
          listening={false}
        />
      </Group>
    );
  });
}
