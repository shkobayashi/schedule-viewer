// 責務: チャート上の前後関係の矢印と系統プレビュー矢印を Konva で描く。
import { Arrow } from "react-konva";
import {
  LINK_BROKEN_STROKE_WIDTH,
  LINK_POINTER_LENGTH,
  LINK_STROKE_WIDTH,
} from "../model/dependencyLineGeometry";
import type { ChartHover } from "../../bar/model/chartHitTest";
import type { ChartPalette } from "../../../shared/design/palette";
import type { TimelineLinkPolyline } from "../model/timelineLinkPolylines";

export function TimelinePredecessorLinks({
  linkPolylines,
  hover,
  chart,
}: {
  linkPolylines: readonly TimelineLinkPolyline[];
  hover: ChartHover;
  chart: ChartPalette;
}) {
  return linkPolylines.flatMap((link) => {
    if ((link.kind ?? "predecessor") !== "predecessor") return [];
    const hovered =
      hover.link?.fromId === link.fromId &&
      hover.link.toId === link.toId &&
      (hover.link.kind ?? "predecessor") === (link.kind ?? "predecessor");
    const color = link.broken ? chart.linkBroken : chart.linkOk;
    const strokeWidth = link.broken
      ? LINK_BROKEN_STROKE_WIDTH
      : LINK_STROKE_WIDTH;
    return [
      <Arrow
        key={`${link.fromId}-${link.toId}`}
        points={link.points}
        stroke={color}
        fill={color}
        strokeWidth={hovered ? strokeWidth + 1.5 : strokeWidth}
        pointerLength={LINK_POINTER_LENGTH}
        pointerWidth={LINK_POINTER_LENGTH}
        listening={false}
      />,
    ];
  });
}

export function TimelineLinkPreviewArrow({
  previewPoints,
  chart,
}: {
  previewPoints: number[] | null;
  chart: ChartPalette;
}) {
  if (previewPoints == null) return null;
  return (
    <Arrow
      points={previewPoints}
      stroke={chart.linkOk}
      fill={chart.linkOk}
      strokeWidth={LINK_STROKE_WIDTH}
      pointerLength={LINK_POINTER_LENGTH}
      pointerWidth={LINK_POINTER_LENGTH}
      listening={false}
    />
  );
}
