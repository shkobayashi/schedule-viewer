// 責務: 前後関係と繋がりの線の右クリック項目を組み立てる。

import type { ScheduleId } from "../../../core/schedule/types";
import { contextMenuLabel } from "../../../shared/operations/operationLabelLink";
import { OPERATION_ID } from "../../../shared/operations/operationIds";
import type { ContextMenuItem } from "../../commands/model/contextMenuTypes";

export type DependencyLineContextMenuHandlers = {
  removeTaskConnection: (fromId: ScheduleId, toId: ScheduleId) => void;
  removePredecessorLink: (fromId: ScheduleId, toId: ScheduleId) => void;
  createSpeechBubbleForLinkContextMenu: (
    fromId: ScheduleId,
    toId: ScheduleId,
    linkKind: "predecessor" | "connection",
    clientX: number,
    clientY: number,
  ) => void;
};

export function buildLinkContextMenuItems(params: {
  fromId: ScheduleId;
  toId: ScheduleId;
  linkKind: "predecessor" | "connection";
  handlers: DependencyLineContextMenuHandlers;
  linkContextMenu?: {
    clientX: number;
    clientY: number;
  };
  addSpeechBubbleItem: Extract<ContextMenuItem, { type: "item" }>;
}): ContextMenuItem[] {
  const {
    fromId,
    toId,
    linkKind,
    handlers,
    linkContextMenu,
    addSpeechBubbleItem,
  } = params;
  const unlinkOperationId =
    linkKind === "connection"
      ? OPERATION_ID.unlinkConnection
      : OPERATION_ID.unlinkPredecessor;
  return [
    {
      ...addSpeechBubbleItem,
      onSelect: () => {
        if (linkContextMenu != null) {
          handlers.createSpeechBubbleForLinkContextMenu(
            fromId,
            toId,
            linkKind,
            linkContextMenu.clientX,
            linkContextMenu.clientY,
          );
        }
      },
    },
    {
      type: "item",
      id: unlinkOperationId,
      label: contextMenuLabel(unlinkOperationId),
      onSelect: () =>
        linkKind === "connection"
          ? handlers.removeTaskConnection(fromId, toId)
          : handlers.removePredecessorLink(fromId, toId),
    },
  ];
}
