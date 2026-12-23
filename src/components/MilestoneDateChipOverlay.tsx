import { useLayoutEffect, useState } from "react";
import { KONVA_FONT_FAMILY } from "../model/fontStack";
import {
  layoutMilestoneDateChip,
  layoutMilestoneHoverLabel,
  type ResolvedMilestoneHover,
} from "../model/milestoneHoverLabel";
import { MILESTONE_LABEL_GAP } from "../model/milestones";
import type { ChartPalette } from "../model/palette";

export type MilestoneDragChipState = {
  originDateIso: string;
  originX: number;
  currentX: number;
  labelTopY: number;
  dateLabel: string;
};

type MilestoneDateChipOverlayProps = {
  hover: ResolvedMilestoneHover | null;
  drag: MilestoneDragChipState | null;
  bandTopPx: number;
  chartWidth: number;
  diamondSize: number;
  milestoneFontSize: number;
  dateFontSize: number;
  datePadX: number;
  datePadY: number;
  chart: ChartPalette;
};

export function MilestoneDateChipOverlay({
  hover,
  drag,
  bandTopPx,
  chartWidth,
  diamondSize,
  milestoneFontSize,
  dateFontSize,
  datePadX,
  datePadY,
  chart,
}: MilestoneDateChipOverlayProps) {
  const [hoverMaxHeightPx, setHoverMaxHeightPx] = useState(
    milestoneFontSize * 1.25,
  );

  useLayoutEffect(() => {
    if (!hover?.showFullName) return;
    const labelTopScreen = bandTopPx + hover.labelTopY;
    setHoverMaxHeightPx(
      Math.max(milestoneFontSize * 1.25, window.innerHeight - labelTopScreen - 8),
    );
  }, [bandTopPx, hover, milestoneFontSize]);

  const anchorGap = diamondSize / 2 + MILESTONE_LABEL_GAP;

  let dateLabel: string | null = null;
  let layout: ReturnType<typeof layoutMilestoneDateChip> | null = null;

  if (drag) {
    dateLabel = drag.dateLabel;
    layout = layoutMilestoneDateChip({
      dateLabel,
      fontSize: dateFontSize,
      padX: datePadX,
      padY: datePadY,
      anchorX: drag.currentX + anchorGap,
      anchorTopY: drag.labelTopY,
      chartWidth,
    });
  } else if (hover) {
    dateLabel = hover.dateLabel;
    let avoid: ReturnType<typeof layoutMilestoneHoverLabel> | undefined;
    if (hover.showFullName) {
      avoid = layoutMilestoneHoverLabel({
        fullName: hover.fullName,
        fontSize: milestoneFontSize,
        anchorX: hover.labelX,
        labelTopY: hover.labelTopY,
        chartWidth,
        maxHeightPx: hoverMaxHeightPx,
      });
    }
    layout = layoutMilestoneDateChip({
      dateLabel,
      fontSize: dateFontSize,
      padX: datePadX,
      padY: datePadY,
      anchorX: hover.labelX,
      anchorTopY: hover.labelTopY,
      chartWidth,
      avoid: avoid
        ? {
            leftPx: avoid.leftPx,
            topPx: avoid.topPx,
            widthPx: avoid.widthPx,
            heightPx: avoid.heightPx,
          }
        : undefined,
    });
  }

  if (!dateLabel || !layout) return null;

  const cornerRadius = Math.min(3, layout.heightPx / 2);

  return (
    <div
      className="milestone-date-chip"
      style={{
        top: bandTopPx + layout.topPx,
        left: layout.leftPx,
        width: layout.widthPx,
        height: layout.heightPx,
        fontSize: dateFontSize,
        fontFamily: KONVA_FONT_FAMILY,
        color: chart.textPrimary,
        background: chart.dragDateFill,
        borderColor: chart.dragDateStroke,
        borderRadius: cornerRadius,
      }}
      aria-hidden
    >
      {dateLabel}
    </div>
  );
}