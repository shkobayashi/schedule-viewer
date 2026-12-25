// 責務: タスク棒の内側ラベル文字列の省略、描画幅、仮確定バー用ノックアウト矩形をバー内座標で返す。

import { taskBarLabelFontSize } from "./connections";
import { APP_FONT_STACK } from "./fontStack";

export function measureChartLabelWidth(text: string, fontSize: number): number {
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = `${fontSize}px ${APP_FONT_STACK}`;
      return Math.ceil(ctx.measureText(text).width);
    }
  }
  return [...text].length * fontSize;
}

export function taskBarInsideLabelPadPx(barHeight: number): number {
  return Math.max(2, Math.round(barHeight * 0.1));
}

export type TaskBarInsideLabelKnockout = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type TaskBarInsideLabelLayout = {
  drawnText: string | null;
  textWidth: number;
  knockout: TaskBarInsideLabelKnockout | null;
};

const INSIDE_LABEL_ELLIPSIS = "…";

function ellipsizeInsideLabel(
  text: string,
  availableWidth: number,
  fontSize: number,
  measureWidth: (text: string, fontSize: number) => number,
): string {
  if (availableWidth <= 0) return "";
  if (measureWidth(text, fontSize) <= availableWidth) return text;

  const ellipsisWidth = measureWidth(INSIDE_LABEL_ELLIPSIS, fontSize);
  let out = "";
  for (const ch of text) {
    const next = out + ch;
    if (measureWidth(`${next}${INSIDE_LABEL_ELLIPSIS}`, fontSize) > availableWidth) {
      break;
    }
    out = next;
  }
  if (out.length > 0) return `${out}${INSIDE_LABEL_ELLIPSIS}`;
  if (ellipsisWidth <= availableWidth) return INSIDE_LABEL_ELLIPSIS;
  return "";
}

function clampKnockoutToBar(
  knockout: TaskBarInsideLabelKnockout,
  barWidth: number,
  barHeight: number,
): TaskBarInsideLabelKnockout | null {
  let { x, y, width, height } = knockout;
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
  if (width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

export function layoutTaskBarInsideLabel(input: {
  insideText: string | null;
  barWidth: number;
  barHeight: number;
  tentative: boolean;
  measureWidth: (text: string, fontSize: number) => number;
}): TaskBarInsideLabelLayout {
  const { insideText, barWidth, barHeight, tentative, measureWidth } = input;

  if (insideText == null) {
    return { drawnText: null, textWidth: 0, knockout: null };
  }

  const fontSize = taskBarLabelFontSize(barHeight);
  const availableWidth = Math.max(0, barWidth - 12);
  const drawnText = ellipsizeInsideLabel(
    insideText,
    availableWidth,
    fontSize,
    measureWidth,
  );
  const textWidth =
    drawnText.length > 0 ? measureWidth(drawnText, fontSize) : 0;

  if (!tentative || drawnText.length === 0 || textWidth === 0) {
    return { drawnText, textWidth, knockout: null };
  }

  const pad = taskBarInsideLabelPadPx(barHeight);
  const textX = 6;
  const textY = barHeight / 2 - fontSize / 2;
  const rawKnockout: TaskBarInsideLabelKnockout = {
    x: textX - pad,
    y: textY - pad,
    width: textWidth + pad * 2,
    height: fontSize + pad * 2,
  };
  const knockout = clampKnockoutToBar(rawKnockout, barWidth, barHeight);

  return { drawnText, textWidth, knockout };
}