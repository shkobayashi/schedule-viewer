// 責務: 吹き出しの文字サイズ、色、枠の見た目の値を返す。

import { parseExplanationMarkColor } from "../../explain/model/explanationMarkColor";
import { paletteFor } from "../../../shared/design/palette";
import type { ResolvedColorScheme } from "../../../shared/design/resolvedColorScheme";
import type {
  SpeechBubble,
  SpeechBubbleFontSize,
} from "../../../core/schedule/types";

export const SPEECH_BUBBLE_FONT_SIZE_SM_PX = 10;
export const SPEECH_BUBBLE_FONT_SIZE_MD_PX = 12;
export const SPEECH_BUBBLE_FONT_SIZE_LG_PX = 16;

export const SPEECH_BUBBLE_FONT_SIZES = new Set<SpeechBubbleFontSize>(["sm", "lg"]);

export function parseSpeechBubbleFontSize(value: unknown): SpeechBubbleFontSize | null {
  if (value === "sm" || value === "lg") return value;
  return null;
}

export function speechBubbleFontSizePx(bubble: SpeechBubble): number {
  if (bubble.fontSize === "sm") return SPEECH_BUBBLE_FONT_SIZE_SM_PX;
  if (bubble.fontSize === "lg") return SPEECH_BUBBLE_FONT_SIZE_LG_PX;
  return SPEECH_BUBBLE_FONT_SIZE_MD_PX;
}

export function speechBubbleTextTypography(
  bubble: SpeechBubble,
  uiScale: number,
): {
  fontSize: string;
  fontWeight: number;
  lineHeight: number;
  textAlign?: "center" | "right";
} {
  const px = speechBubbleFontSizePx(bubble);
  return {
    fontSize: `calc(${px}px * ${uiScale})`,
    fontWeight: bubble.bold === true ? 700 : 400,
    lineHeight: 1.35,
    ...(bubble.textAlign === "center" ? { textAlign: "center" as const } : {}),
    ...(bubble.textAlign === "right" ? { textAlign: "right" as const } : {}),
  };
}

/** 吹き出しの `fill` / `textColor`。説明印の `color` と同じ規則。 */
export function parseSpeechBubbleColor(value: unknown): string | null {
  return parseExplanationMarkColor(value);
}

/** 右クリックの `<input type="color">` に渡す値（未設定時はテーマの地または文字色）。 */
export function speechBubblePickerColor(
  bubble: SpeechBubble,
  field: "fill" | "textColor",
  colorScheme: ResolvedColorScheme,
): string {
  const stored = field === "fill" ? bubble.fill : bubble.textColor;
  if (stored != null) return stored;
  const { css } = paletteFor(colorScheme);
  return field === "fill" ? css.surface : css.text;
}

export function speechBubbleChromeStyle(
  bubble: SpeechBubble,
): { backgroundColor?: string; color?: string } {
  const style: { backgroundColor?: string; color?: string } = {};
  if (bubble.fill != null) style.backgroundColor = bubble.fill;
  if (bubble.textColor != null) style.color = bubble.textColor;
  return style;
}