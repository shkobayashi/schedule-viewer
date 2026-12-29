// 責務: バーの中の名前を、渡した文字幅で測って収まる文字列に省略する。

import { KONVA_FONT_FAMILY } from "../../../model/fontStack";

export type ChartTextWidthMeasure = (text: string, fontSize: number) => number;

export function measureChartCanvasTextWidth(
  text: string,
  fontSize: number,
): number {
  if (typeof document === "undefined") {
    return 0;
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return 0;
  }
  ctx.font = `${fontSize}px ${KONVA_FONT_FAMILY}`;
  const width = ctx.measureText(text).width;
  if (!Number.isFinite(width)) {
    return 0;
  }
  return width;
}

export function ellipsizeChartText(
  text: string,
  maxWidth: number,
  fontSize: number,
  measure: ChartTextWidthMeasure = measureChartCanvasTextWidth,
): { text: string; width: number } {
  const fullWidth = measure(text, fontSize);
  if (fullWidth <= maxWidth) {
    return { text, width: fullWidth };
  }

  const ellipsis = "…";
  const ellipsisWidth = measure(ellipsis, fontSize);
  if (ellipsisWidth > maxWidth) {
    return { text: ellipsis, width: ellipsisWidth };
  }

  let out = "";
  for (const ch of text) {
    const candidate = out + ch + ellipsis;
    if (measure(candidate, fontSize) > maxWidth) {
      break;
    }
    out += ch;
  }

  const displayText = out.length > 0 ? out + ellipsis : ellipsis;
  return { text: displayText, width: measure(displayText, fontSize) };
}