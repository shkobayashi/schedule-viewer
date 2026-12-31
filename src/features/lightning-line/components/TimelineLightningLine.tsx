// 責務: チャート上のイナズマ線を Konva で描く。
import { Line } from "react-konva";
import type { ChartPalette } from "../../../shared/design/palette";

export function TimelineLightningLine({
  showLightningLine,
  lightningPoints,
  chart,
}: {
  showLightningLine: boolean;
  lightningPoints: number[];
  chart: ChartPalette;
}) {
  if (!showLightningLine) return null;
  return (
    <Line
      points={lightningPoints}
      stroke={chart.lightning}
      strokeWidth={1.5}
      opacity={0.55}
      lineJoin="round"
      lineCap="round"
      listening={false}
    />
  );
}