// 責務: 吹き出し枠の太さ段階を、描画用のピクセル幅へ変換する。

export type SpeechBubbleBorderWidthLevel = "thin" | "standard" | "thick";

export function speechBubbleBorderPx(
  level: SpeechBubbleBorderWidthLevel,
  uiScale: number,
): { box: number; tail: number } {
  switch (level) {
    case "thin":
      return { box: 1 * uiScale, tail: 1 * uiScale };
    case "thick":
      return { box: 2.5 * uiScale, tail: 2.5 * uiScale };
    case "standard":
    default:
      return { box: 1, tail: 1.5 };
  }
}