import { contextMenuLabel } from "./operationLabelLink";
import { OPERATION_ID } from "./operationIds";
import type { ContextMenuItem } from "./contextMenuTypes";

export function speechBubbleAddMenuItem(
  onSelect: () => void,
): Extract<ContextMenuItem, { type: "item" }> {
  return {
    type: "item",
    id: OPERATION_ID.addSpeechBubble,
    label: contextMenuLabel(OPERATION_ID.addSpeechBubble),
    onSelect,
  };
}