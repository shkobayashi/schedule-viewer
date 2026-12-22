// 責務: 編集中の押下が、確定・継続・無視のどれかを決める。

export type SpeechBubbleEditPressEventType =
  | "pointerdown"
  | "click"
  | "contextmenu";

export type SpeechBubbleEditPressDecision =
  | "keep"
  | "commit-and-prevent"
  | "commit-and-pass"
  | "ignore";

function resolveElement(target: EventTarget | null): Element | null {
  if (target == null) {
    return null;
  }
  if (
    target instanceof Text ||
    (target instanceof Node && target.nodeType === Node.TEXT_NODE)
  ) {
    return target.parentElement;
  }
  if (target instanceof Element) {
    return target;
  }
  return null;
}

export function speechBubbleEditPressDecision(input: {
  eventType: SpeechBubbleEditPressEventType;
  target: EventTarget | null;
  editingBubbleId: string | null;
  button?: number;
}): SpeechBubbleEditPressDecision {
  if (input.editingBubbleId == null) {
    return "ignore";
  }
  if (input.target == null) {
    return "commit-and-pass";
  }
  if (
    !(input.target instanceof Element) &&
    !(
      input.target instanceof Text ||
      (input.target instanceof Node && input.target.nodeType === Node.TEXT_NODE)
    )
  ) {
    return "commit-and-pass";
  }
  const element = resolveElement(input.target);
  if (element == null) {
    return "commit-and-pass";
  }
  if (
    element.closest(".sidebar-bubble-toggle") != null ||
    element.closest(".sidebar-bubble-collapsed-marker") != null
  ) {
    if (
      input.eventType === "contextmenu" ||
      (input.eventType === "pointerdown" && input.button === 2)
    ) {
      return "commit-and-prevent";
    }
    return "ignore";
  }
  const textareaHost = element.closest(".sidebar-bubble-textarea");
  if (textareaHost instanceof HTMLElement) {
    const host = textareaHost.closest("[data-bubble-id]");
    if (host instanceof HTMLElement) {
      const bubbleId = host.getAttribute("data-bubble-id");
      if (bubbleId === input.editingBubbleId) {
        return "keep";
      }
    }
  }
  if (element.closest(".sidebar-bubble") != null) {
    return "commit-and-prevent";
  }
  if (element.closest(".konvajs-content") != null) {
    return "commit-and-prevent";
  }
  if (element instanceof HTMLCanvasElement || element.closest("canvas") != null) {
    return "commit-and-prevent";
  }
  if (element.closest("[data-konva-hit]") != null) {
    return "commit-and-prevent";
  }
  if (element.closest(".sidebar-row") != null) {
    return "commit-and-prevent";
  }
  if (
    element.closest('[role="menu"]') != null ||
    element.closest('[role="menuitem"]') != null
  ) {
    return "commit-and-prevent";
  }
  return "commit-and-pass";
}