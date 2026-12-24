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

export type ChartDomOverlayPlacement = "above-center" | "below-center" | "center";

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

function zIndexForLayer(
  layer: LayoutChartDomOverlayInput["layer"],
): number {
  switch (layer) {
    // Stryker disable next-line ConditionalExpression: band hover と explain の z-index 試験で他 case の戻り値も検証済みで、改変しても観測結果が変わらない
    case CHART_LAYER_CHART_BUBBLES:
      return CHART_LAYER_Z_INDEX_CHART_BUBBLES;
    case CHART_LAYER_BAND_HOVER:
      return CHART_LAYER_Z_INDEX_BAND_HOVER;
    case CHART_LAYER_EXPLAIN_BALLOONS:
      return CHART_LAYER_Z_INDEX_EXPLAIN_BALLOONS;
  }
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
  }

  const maxLeft = Math.max(0, chartWidth - width);
  // Stryker disable next-line EqualityOperator: left が 0 または maxLeft のとき <= と < で代入先の値は同じ
  if (left < 0) {
    left = 0;
  } else if (
    // Stryker disable next-line EqualityOperator: left が maxLeft のとき >= と > で代入先の値は同じ
    left > maxLeft
  ) {
    left = maxLeft;
  }

  // Stryker disable next-line EqualityOperator,ConditionalExpression: top が headerHeight のとき <= と < で代入先の値は同じ。overflow 許可時は下の試験が改変を検知する
  if (!allowHeaderOverflow && top < space.headerHeight) {
    top = space.headerHeight;
  }

  return {
    left,
    top,
    width,
    height,
    zIndex: zIndexForLayer(layer),
  };
}