// 責務: 表示倍率を掛けて丸めたチャートのヘッダー高さと、CSS 変数名を返す。

export const CHART_HEADER_HEIGHT = 40;

export const CHART_HEADER_HEIGHT_CSS_VAR = "--chart-header-height";

export function scaledChartHeaderHeight(uiScale: number): number {
  return Math.round(CHART_HEADER_HEIGHT * uiScale);
}