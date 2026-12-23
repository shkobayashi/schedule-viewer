// 責務: 右クリックでメニューを出すか、編集中の確定にするかを決める。

import { speechBubbleEditPressDecision } from "./speechBubbleEditPress";

export type SpeechBubbleContextMenuDecision =
  | { kind: "keep-native" }
  | { kind: "suppress" }
  | { kind: "pass" }
  | { kind: "bubble-menu"; select: boolean };

function resolveTargetElement(target: EventTarget | null): Element | null {
  if (target == null) {
    return null;
  }
  if (
    target instanceof Node &&
    target.nodeType === Node.TEXT_NODE &&
    target.parentElement != null
  ) {
    return target.parentElement;
  }
  if (!(target instanceof Element)) {
    return null;
  }
  return target;
}

function isCollapseTogglePart(target: EventTarget | null): boolean {
  const element = resolveTargetElement(target);
  if (element == null) {
    return false;
  }
  return (
    element.closest(".sidebar-bubble-toggle") != null ||
    element.closest(".sidebar-bubble-collapsed-marker") != null
  );
}

export function speechBubbleContextMenuDecision(input: {
  target: EventTarget | null;
  editingBubbleId: string | null;
  linkMode: boolean;
  guardLinkMode: boolean;
}): SpeechBubbleContextMenuDecision {
  if (input.editingBubbleId != null) {
    const decision = speechBubbleEditPressDecision({
      eventType: "contextmenu",
      target: input.target,
      editingBubbleId: input.editingBubbleId,
    });
    switch (decision) {
      case "keep":
        return { kind: "keep-native" };
      case "commit-and-prevent":
      case "commit-and-pass":
        return { kind: "suppress" };
      case "ignore":
        break;
    }
  }
  if (input.linkMode && input.guardLinkMode) {
    return { kind: "pass" };
  }
  return {
    kind: "bubble-menu",
    select: !isCollapseTogglePart(input.target),
  };
}