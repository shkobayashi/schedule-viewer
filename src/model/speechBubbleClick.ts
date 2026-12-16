export type SpeechBubbleClickDecision =
  | "none"
  | "select"
  | "start-edit"
  | "place-caret"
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
      return "place-caret";
    }
    return "start-edit";
  }
  if (input.clickCount === 1) {
    return input.linkMode ? "none" : "select";
  }
  return "none";
}

export function speechBubbleClickTextRange(
  decision: "place-caret" | "select-all",
  valueLength: number,
): { start: number; end: number } {
  if (decision === "place-caret") {
    return { start: valueLength, end: valueLength };
  }
  return { start: 0, end: valueLength };
}