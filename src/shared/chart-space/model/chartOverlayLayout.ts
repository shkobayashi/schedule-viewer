// 責務: チャート座標とレイヤーと寄せ方から、重ねる DOM の位置と z 順を計算する。

import type { ChartSpace } from "./chartDateScale";
import type { ChartStageKind } from "./chartVerticalMap";
import {
  CHART_LAYER_BAND_HOVER,
  CHART_LAYER_CHART_BUBBLES,
  CHART_LAYER_EXPLAIN_BALLOONS,
  CHART_LAYER_Z_INDEX_BAND_HOVER,
  CHART_LAYER_Z_INDEX_CHART_BUBBLES,
  CHART_LAYER_Z_INDEX_EXPLAIN_BALLOONS,
} from "./chartLayers";

export type ChartDomOverlayPlacement =
  | "above-center"
  | "below-center"
  | "center"
  | "top-left";

export type ChartDomOverlayCoordSpace = "content" | "viewport";

export type LayoutChartDomOverlayInput = {
  space: ChartSpace;
  coordSpace: ChartDomOverlayCoordSpace;
  stage: ChartStageKind;
  anchor: { x: number; y: number };
  placement: ChartDomOverlayPlacement;
  allowHeaderOverflow?: boolean;
  size: { width: number; height: number };
  chartWidth: number;
  layer:
    | typeof CHART_LAYER_CHART_BUBBLES
    | typeof CHART_LAYER_BAND_HOVER
    | typeof CHART_LAYER_EXPLAIN_BALLOONS;
  gap?: number;
};

export type ChartDomOverlayLayout = {
  left: number;
  top: number;
  width: number;
  height: number;
  zIndex: number;
};

const Z_INDEX_BY_LAYER = {
  [CHART_LAYER_CHART_BUBBLES]: CHART_LAYER_Z_INDEX_CHART_BUBBLES,
  [CHART_LAYER_BAND_HOVER]: CHART_LAYER_Z_INDEX_BAND_HOVER,
  [CHART_LAYER_EXPLAIN_BALLOONS]: CHART_LAYER_Z_INDEX_EXPLAIN_BALLOONS,
} as const satisfies Record<LayoutChartDomOverlayInput["layer"], number>;

function zIndexForLayer(
  layer: LayoutChartDomOverlayInput["layer"],
): number {
  return Z_INDEX_BY_LAYER[layer];
}

export function layoutChartDomOverlay(
  input: LayoutChartDomOverlayInput,
): ChartDomOverlayLayout {
  const {
    space,
    coordSpace,
    stage,
    anchor,
    placement,
    allowHeaderOverflow = false,
    size,
    chartWidth,
    layer,
    gap = 0,
  } = input;

  const viewportX =
    coordSpace === "content"
      ? space.contentXToViewportX(anchor.x)
      : anchor.x;
  const viewportY =
    coordSpace === "content"
      ? space.contentYToViewportY(anchor.y)
      : anchor.y;

  const anchorX = viewportX;
  const anchorTimelineY = space.stageYToTimelineY(stage, viewportY);

  const width = size.width;
  const height = size.height;

  let left: number;
  let top: number;

  switch (placement) {
    case "above-center":
      left = anchorX - width / 2;
      top = anchorTimelineY - height - gap;
      break;
    case "below-center":
      left = anchorX - width / 2;
      top = anchorTimelineY + gap;
      break;
    case "center":
      left = anchorX - width / 2;
      top = anchorTimelineY - height / 2;
      break;
    case "top-left":
      left = anchorX;
      top = anchorTimelineY;
      break;
  }

  const maxLeft = Math.max(0, chartWidth - width);
  left = Math.max(0, Math.min(left, maxLeft));

  if (!allowHeaderOverflow) {
    top = Math.max(top, space.headerHeight);
  }

  return {
    left,
    top,
    width,
    height,
    zIndex: zIndexForLayer(layer),
  };
}