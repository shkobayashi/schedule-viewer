// 責務: 未確定バーの内側ラベルについて、描く文字列と斜線を抜く矩形を返す。

import { taskBarLabelFontSize } from "./connections";
import { KONVA_FONT_FAMILY } from "./fontStack";

export type ChartTextMeasure = (text: string, fontSize: number) => number;

export type TaskBarInsideLabelKnockout = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type TaskBarInsideLabelLayout = {
  drawnText: string | null;
  fontSize: number;
  textX: number;
  textY: number;
  textWidth: number;
  maxTextWidth: number;
  knockout: TaskBarInsideLabelKnockout | null;
};

const INSIDE_LABEL_TEXT_X = 6;
const INSIDE_LABEL_HORIZONTAL_PADDING = 12;
const ELLIPSIS = "\u2026";

function fitInsideLabelText(
  insideText: string,
  fontSize: number,
  maxTextWidth: number,
  measureText: ChartTextMeasure,
): string {
  if (measureText(insideText, fontSize) <= maxTextWidth) {
    return insideText;
  }
  if (measureText(ELLIPSIS, fontSize) > maxTextWidth) {
    return "";
  }
  let best = ELLIPSIS;
  let prefix = "";
  for (const ch of insideText) {
    const candidate = `${prefix}${ch}${ELLIPSIS}`;
    if (measureText(candidate, fontSize) > maxTextWidth) {
      break;
    }
    prefix += ch;
    best = candidate;
  }
  return best;
}

export function layoutTaskBarInsideLabel(input: {
  confidence: "tentative" | "committed";
  barWidthPx: number;
  barHeight: number;
  insideText: string | null;
  measureText: ChartTextMeasure;
}): TaskBarInsideLabelLayout {
  const { confidence, barWidthPx, barHeight, insideText, measureText } = input;
  const fontSize = taskBarLabelFontSize(barHeight);
  const textX = INSIDE_LABEL_TEXT_X;
  const textY = barHeight / 2 - fontSize / 2;
  const maxTextWidth = Math.max(0, barWidthPx - INSIDE_LABEL_HORIZONTAL_PADDING);

  if (insideText === null || insideText === "") {
    return {
      drawnText: null,
      fontSize,
      textX,
      textY,
      textWidth: 0,
      maxTextWidth,
      knockout: null,
    };
  }

  const drawnText = fitInsideLabelText(
    insideText,
    fontSize,
    maxTextWidth,
    measureText,
  );
  const textWidth =
    drawnText === "" ? 0 : measureText(drawnText, fontSize);

  let knockout: TaskBarInsideLabelKnockout | null = null;
  if (
    confidence === "tentative" &&
    drawnText !== null &&
    drawnText !== ""
  ) {
    const pad = Math.max(2, Math.round(barHeight * 0.1));
    const x = Math.max(0, textX - pad);
    const y = Math.max(0, textY - pad);
    const right = Math.min(barWidthPx, textX + textWidth + pad);
    const bottom = Math.min(barHeight, textY + fontSize + pad);
    const width = right - x;
    const height = bottom - y;
    if (width > 0 && height > 0) {
      knockout = { x, y, width, height };
    }
  }

  return {
    drawnText,
    fontSize,
    textX,
    textY,
    textWidth,
    maxTextWidth,
    knockout,
  };
}

export function measureCanvasChartText(text: string, fontSize: number): number {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context === null) {
    return 0;
  }
  context.font = `${fontSize}px ${KONVA_FONT_FAMILY}`;
  return context.measureText(text).width;
}