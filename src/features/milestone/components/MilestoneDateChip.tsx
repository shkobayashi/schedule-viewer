// 責務: マイルストン帯の日付チップを DOM で描く。

import { KONVA_FONT_FAMILY } from "../../../model/fontStack";
import type { ChartPalette } from "../../../model/palette";

export type MilestoneDateChipVariant = "hover" | "drag";

type MilestoneDateChipProps = {
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
  text: string;
  fontSize: number;
  bandTopPx: number;
  chart: ChartPalette;
  variant: MilestoneDateChipVariant;
};

export function MilestoneDateChip({
  leftPx,
  topPx,
  widthPx,
  heightPx,
  text,
  fontSize,
  bandTopPx,
  chart,
  variant,
}: MilestoneDateChipProps) {
  const cornerRadius = Math.min(3, heightPx / 2);
  return (
    <div
      className="milestone-date-chip"
      data-milestone-date-chip={variant}
      style={{
        top: bandTopPx + topPx,
        left: leftPx,
        width: widthPx,
        height: heightPx,
        fontSize,
        lineHeight: `${heightPx}px`,
        fontFamily: KONVA_FONT_FAMILY,
        color: chart.textPrimary,
        background: chart.dragDateFill,
        borderColor: chart.dragDateStroke,
        borderRadius: cornerRadius,
      }}
      aria-hidden
    >
      {text}
    </div>
  );
}