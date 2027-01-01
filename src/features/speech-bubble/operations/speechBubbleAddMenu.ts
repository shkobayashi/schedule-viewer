// 責務: 右クリックメニューの「吹き出しを追加」項目を組み立てる。

import { contextMenuLabel } from "../../../shared/operations/operationLabelLink";
import { OPERATION_ID } from "../../../shared/operations/operationIds";
import type { ContextMenuItem } from "../../commands/model/contextMenuTypes";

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