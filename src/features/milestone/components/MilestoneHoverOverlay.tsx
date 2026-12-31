// 責務: 切り詰めたマイルストン名のホバー全文を帯の上に重ねる。

import { useLayoutEffect, useState } from "react";
import {
  layoutMilestoneHoverLabel,
  type MilestoneHoverState,
  type ResolvedMilestoneHover,
} from "../model/milestoneHoverLabel";
import { KONVA_FONT_FAMILY } from "../../../shared/design/fontStack";
import type { ChartPalette } from "../../../shared/design/palette";
import { ChartDomOverlay } from "../../../shared/chart-space/components/ChartDomOverlay";
import { useChartSpace } from "../../../shared/chart-space/components/useChartSpace";
import { CHART_LAYER_BAND_HOVER } from "../../../shared/chart-space/model/chartLayers";

export type { MilestoneHoverState, ResolvedMilestoneHover };

type MilestoneHoverOverlayProps = {
  hover: ResolvedMilestoneHover | null;
  chartWidth: number;
  fontSize: number;
  chart: ChartPalette;
  bandBackground: string;
};

export function MilestoneHoverOverlay({
  hover,
  chartWidth,
  fontSize,
  chart,
  bandBackground,
}: MilestoneHoverOverlayProps) {
  const space = useChartSpace();
  const [maxHeightPx, setMaxHeightPx] = useState(fontSize * 1.25);

  useLayoutEffect(() => {
    if (!hover) return;
    const labelTopScreen = space.headerHeight + hover.labelTopY;
    setMaxHeightPx(
      Math.max(fontSize * 1.25, window.innerHeight - labelTopScreen - 8),
    );
  }, [space.headerHeight, fontSize, hover]);

  if (!hover) return null;

  const layout = layoutMilestoneHoverLabel({
    fullName: hover.fullName,
    fontSize,
    anchorX: hover.labelX,
    labelTopY: hover.labelTopY,
    chartWidth,
    maxHeightPx,
  });

  const lineHeight = fontSize * 1.25;

  return (
    <ChartDomOverlay
      className="milestone-hover-overlay"
      coordSpace="viewport"
      stage="band"
      anchor={{ x: layout.leftPx, y: layout.topPx }}
      placement="top-left"
      size={{ width: layout.widthPx, height: layout.heightPx }}
      chartWidth={chartWidth}
      layer={CHART_LAYER_BAND_HOVER}
    >
      <div
        style={{
          fontSize,
          lineHeight: `${lineHeight}px`,
          fontFamily: KONVA_FONT_FAMILY,
          color: chart.milestoneDiamond,
          background: bandBackground,
          maxHeight: maxHeightPx,
        }}
      >
        {layout.lines.map((line, index) => (
          <div key={index} className="milestone-hover-overlay-line">
            {line}
          </div>
        ))}
      </div>
    </ChartDomOverlay>
  );
}