// 責務: クリック回数に応じて、選択・編集開始・文字範囲のどれにするかを決める。

import { hitTest } from "./speechBubbleGesture";

export type SpeechBubbleClickDecision =
  | "none"
  | "select"
  | "start-edit"
  | "keep-native"
  | "select-all";

function resolveTargetElement(target: EventTarget | null): Element | null {
  if (target == null) return null;
  if (
    target instanceof Node &&
    target.nodeType === Node.TEXT_NODE &&
    target.parentElement != null
  ) {
    return target.parentElement;
  }
  if (!(target instanceof Element)) return null;
  return target;
}

function isInsideSidebarBubbleTextarea(target: EventTarget | null): boolean {
  const element = resolveTargetElement(target);
  if (element == null) return false;
  return element.closest(".sidebar-bubble-textarea") != null;
}

export function speechBubbleClickDecision(input: {
  target: EventTarget | null;
  clickCount: number;
  linkMode: boolean;
}): SpeechBubbleClickDecision {
  if (input.clickCount === 3) {
    return "select-all";
  }
  if (input.clickCount >= 2) {
    if (isInsideSidebarBubbleTextarea(input.target)) {
      return "keep-native";
    }
    if (input.clickCount === 2) {
      const hit = hitTest({ target: input.target });
      if (hit.kind === "outside") {
        const element = resolveTargetElement(input.target);
        if (
          element != null &&
          (element.closest(".sidebar-bubble-text") != null ||
            element.closest(".sidebar-bubble-body") != null ||
            element.closest(".sidebar-bubble-toggle") != null ||
            element.closest(".sidebar-bubble-collapsed-marker") != null)
        ) {
          return "start-edit";
        }
        return input.linkMode ? "none" : "select";
      }
      if (
        hit.kind === "hit" &&
        (hit.region === "edge" || hit.region === "tail")
      ) {
        return input.linkMode ? "none" : "select";
      }
      return "start-edit";
    }
    return "start-edit";
  }
  if (input.clickCount === 1) {
    return input.linkMode ? "none" : "select";
  }
  return "none";
}

export function speechBubbleClickTextRange(
  decision: "select-all",
  valueLength: number,
): { start: number; end: number } {
  void decision;
  return { start: 0, end: valueLength };
}