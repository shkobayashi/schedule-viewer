// 責務: バーの中の名前を測って省略し、未確定バーでその文字の後ろを抜く矩形を求める。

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

export type TaskBarLabelKnockoutRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function taskBarLabelKnockoutRect(input: {
  barWidth: number;
  barHeight: number;
  fontSize: number;
  labelWidth: number;
  tentative: boolean;
  labelInside: boolean;
}): TaskBarLabelKnockoutRect | null {
  const {
    barWidth,
    barHeight,
    fontSize,
    labelWidth,
    tentative,
    labelInside,
  } = input;

  if (!tentative || !labelInside || labelWidth <= 0) {
    return null;
  }

  const pad = Math.max(2, Math.round(barHeight * 0.1));

  let x = 6 - pad;
  let y = barHeight / 2 - fontSize / 2 - pad;
  let width = labelWidth + 2 * pad;
  let height = fontSize + 2 * pad;

  if (x < 0) {
    width += x;
    x = 0;
  }
  if (y < 0) {
    height += y;
    y = 0;
  }
  if (x + width > barWidth) {
    width = barWidth - x;
  }
  if (y + height > barHeight) {
    height = barHeight - y;
  }

  if (width <= 0 || height <= 0) {
    return null;
  }

  return { x, y, width, height };
}