// 責務: チャートに重ねるレイヤーの名前と、下から上への重なり順を定数で持つ。

/** 日付ヘッダー Konva */
export const CHART_LAYER_HEADER = "layer-header";

/** マイルストン帯 Konva */
export const CHART_LAYER_BAND = "layer-band";

/** チャート本体 Konva */
export const CHART_LAYER_BODY = "layer-body";

/** チャート吹き出し DOM */
export const CHART_LAYER_CHART_BUBBLES = "layer-chart-bubbles";

/** マイルストン名ホバー DOM */
export const CHART_LAYER_BAND_HOVER = "layer-band-hover";

/** 説明吹き出し DOM */
export const CHART_LAYER_EXPLAIN_BALLOONS = "layer-explain-balloons";

/** 下から上への重なり順 */
export const CHART_LAYER_ORDER = [
  CHART_LAYER_HEADER,
  CHART_LAYER_BAND,
  CHART_LAYER_BODY,
  CHART_LAYER_CHART_BUBBLES,
  CHART_LAYER_BAND_HOVER,
  CHART_LAYER_EXPLAIN_BALLOONS,
] as const;

export const CHART_LAYER_Z_INDEX_CHART_BUBBLES = 4;
export const CHART_LAYER_Z_INDEX_BAND_HOVER = 4;
export const CHART_LAYER_Z_INDEX_EXPLAIN_BALLOONS = 6;