import { speechBubbleEditPressDecision } from "./speechBubbleEditPress";

export type SpeechBubbleContextMenuDecision =
  | { kind: "keep-native" }
  | { kind: "suppress" }
  | { kind: "pass" }
  | { kind: "bubble-menu"; select: true };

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
  return { kind: "bubble-menu", select: true };
}