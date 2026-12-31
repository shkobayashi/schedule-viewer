// 責務: 表示倍率と行の密度から、画面が使う行・バー・ヘッダー・マイルストン段の高さを返す。
import type { RowDensity } from "../features/settings/model/viewPreferences";
import {
  CHART_HEADER_HEIGHT,
  scaledChartHeaderHeight,
} from "../shared/chart-space/model/chartLayoutTokens";

export const LAYOUT_HEADER_HEIGHT = CHART_HEADER_HEIGHT;
export const LAYOUT_ROW_HEIGHT = 32;
export const LAYOUT_ROW_HEIGHT_COMPACT = 26;
export const LAYOUT_BAR_HEIGHT = 20;
export const LAYOUT_BAR_HEIGHT_COMPACT = 16;
export const LAYOUT_MILESTONE_LANE_HEIGHT = 26;
/** 帯の左右で、画面外のマイルストン印を描かない余白。 */
export const MILESTONE_BAND_OFFSCREEN_CULL_PX = 40;

export function rowHeightForDensity(density: RowDensity): number {
  return density === "compact" ? LAYOUT_ROW_HEIGHT_COMPACT : LAYOUT_ROW_HEIGHT;
}

export function barHeightForDensity(density: RowDensity): number {
  return density === "compact" ? LAYOUT_BAR_HEIGHT_COMPACT : LAYOUT_BAR_HEIGHT;
}

export function scaledLayoutSizes(
  uiScale: number,
  density: RowDensity = "comfortable",
) {
  const rowBase = rowHeightForDensity(density);
  const barBase = barHeightForDensity(density);
  return {
    headerHeight: scaledChartHeaderHeight(uiScale),
    rowHeight: Math.round(rowBase * uiScale),
    barHeight: Math.round(barBase * uiScale),
    milestoneLaneHeight: Math.round(LAYOUT_MILESTONE_LANE_HEIGHT * uiScale),
  };
}