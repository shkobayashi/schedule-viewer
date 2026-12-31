// 責務: Excel の図形と吹き出しの型を置く。
export type ExcelExportShape = {
  row: number;
  anchorCol: number;
  xOffsetPx: number;
  yOffsetPx: number;
  widthPx: number;
  heightPx: number;
  fillRgb: string;
  pattern: "solid" | "tentative";
  patternForeRgb: string | null;
  fillTransparency?: number;
  text?: string;
  textRgb?: string;
};

export type ExcelExportSpeechBubbleShape = {
  row: number;
  anchorCol: number;
  xOffsetPx: number;
  yOffsetPx: number;
  widthPx: number;
  heightPx: number;
  fillRgb: string;
  textRgb: string;
  borderRgb: string;
  text: string;
  fontSizePt: number;
  bold: boolean;
  collapsedMarker: boolean;
};

export type ExcelExportSpeechBubbleLeader = {
  fromRow: number;
  fromAnchorCol: number;
  fromXOffsetPx: number;
  fromYOffsetPx: number;
  toRow: number;
  toAnchorCol: number;
  toXOffsetPx: number;
  toYOffsetPx: number;
  strokeRgb: string;
};
