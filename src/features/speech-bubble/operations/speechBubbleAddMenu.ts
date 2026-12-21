import { contextMenuLabel } from "../../../operations/operationLabelLink";
import { OPERATION_ID } from "../../../operations/operationIds";
import type { ContextMenuItem } from "../../../operations/contextMenuTypes";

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