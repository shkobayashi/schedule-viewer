// 責務: マイルストン帯のホバーで、切り詰め全文と日付チップを帯の上に重ねる。

import { useLayoutEffect, useState } from "react";
import {
  layoutMilestoneHoverLabel,
  type MilestoneHoverState,
  type ResolvedMilestoneHover,
} from "../model/milestoneHoverLabel";
import { layoutMilestoneHoverDateChip } from "../model/milestoneDateChip";
import { KONVA_FONT_FAMILY } from "../../../model/fontStack";
import type { ChartPalette } from "../../../model/palette";
import { MilestoneDateChip } from "./MilestoneDateChip";

export type { MilestoneHoverState, ResolvedMilestoneHover };

type MilestoneHoverOverlayProps = {
  hover: ResolvedMilestoneHover | null;
  bandTopPx: number;
  chartWidth: number;
  fontSize: number;
  dateFontSize: number;
  datePadX: number;
  datePadY: number;
  dateGap: number;
  chart: ChartPalette;
  bandBackground: string;
};

export function MilestoneHoverOverlay({
  hover,
  bandTopPx,
  chartWidth,
  fontSize,
  dateFontSize,
  datePadX,
  datePadY,
  dateGap,
  chart,
  bandBackground,
}: MilestoneHoverOverlayProps) {
  const [maxHeightPx, setMaxHeightPx] = useState(fontSize * 1.25);

  useLayoutEffect(() => {
    if (!hover) return;
    const labelTopScreen = bandTopPx + hover.labelTopY;
    setMaxHeightPx(
      Math.max(fontSize * 1.25, window.innerHeight - labelTopScreen - 8),
    );
  }, [bandTopPx, fontSize, hover]);

  if (!hover) return null;

  const labelLayout = hover.truncated
    ? layoutMilestoneHoverLabel({
        fullName: hover.fullName,
        fontSize,
        anchorX: hover.labelX,
        labelTopY: hover.labelTopY,
        chartWidth,
        maxHeightPx,
      })
    : null;

  const chipLayout = layoutMilestoneHoverDateChip({
    dateText: hover.dateText,
    fontSize: dateFontSize,
    padX: datePadX,
    padY: datePadY,
    gap: dateGap,
    chartWidth,
    truncated: hover.truncated,
    diamondX: hover.diamondX,
    diamondY: hover.diamondY,
    diamondSize: hover.diamondSize,
    nameLeftPx: hover.nameLeftPx,
    nameWidthPx: hover.nameWidthPx,
    nameTopPx: hover.nameTopPx,
    nameHeightPx: hover.nameHeightPx,
    fullNameBlock: labelLayout
      ? {
          leftPx: labelLayout.leftPx,
          topPx: labelLayout.topPx,
          widthPx: labelLayout.widthPx,
          heightPx: labelLayout.heightPx,
        }
      : null,
  });

  const lineHeight = fontSize * 1.25;

  return (
    <>
      {labelLayout != null ? (
        <div
          className="milestone-hover-overlay"
          style={{
            top: bandTopPx + labelLayout.topPx,
            left: labelLayout.leftPx,
            width: labelLayout.widthPx,
            maxHeight: maxHeightPx,
            fontSize,
            lineHeight: `${lineHeight}px`,
            fontFamily: KONVA_FONT_FAMILY,
            color: chart.milestoneDiamond,
            background: bandBackground,
          }}
          aria-hidden
        >
          {labelLayout.lines.map((line, index) => (
            <div key={index} className="milestone-hover-overlay-line">
              {line}
            </div>
          ))}
        </div>
      ) : null}
      <MilestoneDateChip
        leftPx={chipLayout.leftPx}
        topPx={chipLayout.topPx}
        widthPx={chipLayout.widthPx}
        heightPx={chipLayout.heightPx}
        text={chipLayout.text}
        fontSize={dateFontSize}
        bandTopPx={bandTopPx}
        chart={chart}
        variant="hover"
      />
    </>
  );
}