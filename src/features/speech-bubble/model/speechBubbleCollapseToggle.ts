// 責務: 畳む操作と展開操作のどちらを行うかを決める。

import { BUBBLE_MOVE_THRESHOLD_PX } from "./speechBubbleGesture";

export type SpeechBubbleCollapseToggleDecision =
  | { kind: "toggle"; stopPropagation: true }
  | { kind: "start-edit"; stopPropagation: true }
  | { kind: "stop"; stopPropagation: true }
  | { kind: "pass"; stopPropagation: false };

export function speechBubbleCollapseToggleDecision(input: {
  phase: "pointerdown" | "click" | "dblclick";
  collapsed: boolean;
  distancePx: number;
}): SpeechBubbleCollapseToggleDecision {
  if (input.phase === "click") {
    if (input.distancePx >= BUBBLE_MOVE_THRESHOLD_PX) {
      return { kind: "stop", stopPropagation: true };
    }
    return { kind: "toggle", stopPropagation: true };
  }

  if (input.phase === "pointerdown" || input.phase === "dblclick") {
    return { kind: "stop", stopPropagation: true };
  }

  return { kind: "stop", stopPropagation: true };
}