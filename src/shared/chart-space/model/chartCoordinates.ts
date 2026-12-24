// 責務: チャートの5種類の座標の型だけを定義する。

/** 内容座標。timelineStart 原点、スクロール前。 */
export type ChartContentPoint = { x: number; y: number };

/** 表示座標。scrollX / scrollY を引いたあと。dateToX の戻りと同じ空間。 */
export type ChartViewportPoint = { x: number; y: number };

/** Konva Stage 相対。ヘッダー・帯・本体で原点が違う。 */
export type ChartStagePoint = { x: number; y: number };

/** Konva の Stage 左上からの絶対座標。dragBoundFunc が受け取る空間。 */
export type KonvaAbsolutePoint = { x: number; y: number };

/** ブラウザの client 座標。getBoundingClientRect と同じ。 */
export type ClientPoint = { x: number; y: number };