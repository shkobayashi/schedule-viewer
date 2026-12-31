// 責務: マイルストン帯の日付チップを、帯上のアンカーに合わせて DOM で重ねる。

import { KONVA_FONT_FAMILY } from "../../../shared/design/fontStack";
import type { ChartPalette } from "../../../shared/design/palette";
import { ChartDomOverlay } from "../../../shared/chart-space/components/ChartDomOverlay";
import { CHART_LAYER_BAND_HOVER } from "../../../shared/chart-space/model/chartLayers";
import {
  milestoneDateChipSize,
  type ResolvedMilestoneDateChip,
} from "../model/milestoneDateChip";

export type MilestoneDateChipOverlayProps = {
  chip: ResolvedMilestoneDateChip | null;
  chartWidth: number;
  fontSize: number;
  padX: number;
  padY: number;
  gap: number;
  chart: ChartPalette;
};

export function MilestoneDateChipOverlay({
  chip,
  chartWidth,
  fontSize,
  padX,
  padY,
  gap,
  chart,
}: MilestoneDateChipOverlayProps) {
  if (!chip) return null;

  const size = milestoneDateChipSize(chip.text, fontSize, padX, padY);
  const cornerRadius = Math.min(3, size.height / 2);

  return (
    <ChartDomOverlay
      className="milestone-date-chip"
      coordSpace="viewport"
      stage="band"
      placement="above-center"
      allowHeaderOverflow={true}
      gap={gap}
      layer={CHART_LAYER_BAND_HOVER}
      anchor={{ x: chip.anchorX, y: chip.anchorY }}
      size={size}
      chartWidth={chartWidth}
    >
      <div
        className="milestone-date-chip-label"
        style={{
          fontSize,
          fontFamily: KONVA_FONT_FAMILY,
          color: chart.textPrimary,
          background: chart.dragDateFill,
          border: `1px solid ${chart.dragDateStroke}`,
          borderRadius: cornerRadius,
        }}
      >
        {chip.text}
      </div>
    </ChartDomOverlay>
  );
}