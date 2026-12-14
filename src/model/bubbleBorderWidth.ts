export type BubbleBorderWidthStep = "thin" | "normal" | "thick";

export function parseBubbleBorderWidth(raw: string | null): BubbleBorderWidthStep {
  if (raw === "thin" || raw === "thick") return raw;
  return "normal";
}

export function bubbleBorderWidths(
  step: BubbleBorderWidthStep,
  uiScale: number,
): { boxPx: number; tailPx: number } {
  switch (step) {
    case "thin":
      return { boxPx: 1 * uiScale, tailPx: 1 * uiScale };
    case "thick":
      return { boxPx: 2.5 * uiScale, tailPx: 2.5 * uiScale };
    default:
      return { boxPx: 1, tailPx: 1.5 };
  }
}

export function bubbleBorderWidthCss(
  step: BubbleBorderWidthStep,
  uiScale: number,
): { borderWidth: string; strokeWidth: string } {
  const { boxPx, tailPx } = bubbleBorderWidths(step, uiScale);
  return { borderWidth: `${boxPx}px`, strokeWidth: `${tailPx}px` };
}