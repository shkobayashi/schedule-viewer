export type SpeechBubbleCollapseToggleDecision =
  | { kind: "toggle"; stopPropagation: true }
  | { kind: "start-edit"; stopPropagation: true }
  | { kind: "stop"; stopPropagation: true }
  | { kind: "pass"; stopPropagation: false };

export function speechBubbleCollapseToggleDecision(input: {
  phase: "pointerdown" | "click" | "dblclick";
  collapsed: boolean;
  stopCollapsedMarker: boolean;
}): SpeechBubbleCollapseToggleDecision {
  if (input.phase === "click") {
    return { kind: "toggle", stopPropagation: true };
  }

  if (input.phase === "pointerdown") {
    if (!input.collapsed) {
      return { kind: "stop", stopPropagation: true };
    }
    if (input.stopCollapsedMarker) {
      return { kind: "stop", stopPropagation: true };
    }
    return { kind: "pass", stopPropagation: false };
  }

  if (!input.collapsed) {
    return { kind: "start-edit", stopPropagation: true };
  }
  if (input.stopCollapsedMarker) {
    return { kind: "stop", stopPropagation: true };
  }
  return { kind: "pass", stopPropagation: false };
}