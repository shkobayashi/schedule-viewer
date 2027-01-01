// 責務: マイルストン、帯の空き、グループ行の右クリック項目を組み立てる。

import { Pencil, Trash2 } from "lucide-react";
import {
  hasOtherVisibleMilestoneBandGroup,
  hasOtherVisibleMilestoneMark,
} from "../../filter/model/filterChips";
import type { Milestone, ScheduleId } from "../../../core/schedule/types";
import { contextMenuLabel } from "../../../shared/operations/operationLabelLink";
import { OPERATION_ID } from "../../../shared/operations/operationIds";
import type { ContextMenuItem } from "../../commands/model/contextMenuTypes";

export type MilestoneContextMenuHandlers = {
  setMilestoneMarkVisible: (milestoneId: ScheduleId, visible: boolean) => void;
  showOnlyMilestoneMark: (milestoneId: ScheduleId) => void;
  openMilestoneEdit: (milestoneId: ScheduleId) => void;
  setMilestoneConfidence: (
    milestoneId: ScheduleId,
    confidence: Milestone["confidence"],
  ) => void;
  setDeleteMilestoneId: (milestoneId: ScheduleId) => void;
  openAddMilestone: (date: string, groupId: ScheduleId | null) => void;
  setMilestoneGroupVisible: (groupId: ScheduleId, visible: boolean) => void;
  showOnlyMilestoneGroup: (groupId: ScheduleId) => void;
  createSpeechBubbleForMilestoneContextMenu: (
    milestoneId: ScheduleId,
    clientX: number,
    clientY: number,
  ) => void;
};

export function buildMilestoneContextMenuItems(params: {
  milestoneId: ScheduleId;
  milestones: readonly Milestone[];
  visibleMilestoneGroupIds: ReadonlySet<ScheduleId>;
  hiddenMilestoneIdSet: ReadonlySet<ScheduleId>;
  handlers: MilestoneContextMenuHandlers;
  milestoneContextMenu?: {
    clientX: number;
    clientY: number;
  };
  addSpeechBubbleItem: Extract<ContextMenuItem, { type: "item" }>;
}): ContextMenuItem[] {
  const {
    milestoneId,
    milestones,
    visibleMilestoneGroupIds,
    hiddenMilestoneIdSet,
    handlers,
    milestoneContextMenu,
    addSpeechBubbleItem,
  } = params;
  const milestone = milestones.find((item) => item.id === milestoneId);
  return [
    {
      ...addSpeechBubbleItem,
      onSelect: () => {
        if (milestoneContextMenu != null) {
          handlers.createSpeechBubbleForMilestoneContextMenu(
            milestoneId,
            milestoneContextMenu.clientX,
            milestoneContextMenu.clientY,
          );
        }
      },
    },
    {
      type: "item",
      id: OPERATION_ID.hideMilestoneMark,
      label: contextMenuLabel(OPERATION_ID.hideMilestoneMark),
      onSelect: () => handlers.setMilestoneMarkVisible(milestoneId, false),
    },
    ...(hasOtherVisibleMilestoneMark(
      visibleMilestoneGroupIds,
      milestones,
      hiddenMilestoneIdSet,
      milestoneId,
    )
      ? [
          {
            type: "item" as const,
            id: OPERATION_ID.showOnlyMilestoneMark,
            label: contextMenuLabel(OPERATION_ID.showOnlyMilestoneMark),
            onSelect: () => handlers.showOnlyMilestoneMark(milestoneId),
          },
        ]
      : []),
    {
      type: "item",
      id: OPERATION_ID.editMilestone,
      label: contextMenuLabel(OPERATION_ID.editMilestone),
      icon: <Pencil size={14} strokeWidth={2} />,
      onSelect: () => handlers.openMilestoneEdit(milestoneId),
    },
    ...(milestone
      ? [
          {
            type: "item" as const,
            id: OPERATION_ID.toggleMilestoneConfidence,
            label: contextMenuLabel(OPERATION_ID.toggleMilestoneConfidence, {
              tentative: milestone.confidence === "tentative",
            }),
            onSelect: () => {
              handlers.setMilestoneConfidence(
                milestoneId,
                milestone.confidence === "tentative"
                  ? "committed"
                  : "tentative",
              );
            },
          },
        ]
      : []),
    { type: "separator", id: "milestone-sep" },
    {
      type: "item",
      id: OPERATION_ID.deleteMilestone,
      label: contextMenuLabel(OPERATION_ID.deleteMilestone),
      danger: true,
      icon: <Trash2 size={14} strokeWidth={2} />,
      onSelect: () => handlers.setDeleteMilestoneId(milestoneId),
    },
  ];
}

export function buildAddMilestoneContextMenuItems(params: {
  date: string;
  groupId: ScheduleId | null;
  handlers: MilestoneContextMenuHandlers;
}): ContextMenuItem[] {
  const { date, groupId, handlers } = params;
  return [
    {
      type: "item",
      id: OPERATION_ID.addMilestone,
      label: contextMenuLabel(OPERATION_ID.addMilestone),
      onSelect: () => handlers.openAddMilestone(date, groupId),
    },
  ];
}

export function buildMilestoneGroupContextMenuItems(params: {
  groupId: ScheduleId;
  milestones: readonly Milestone[];
  visibleMilestoneGroupIds: ReadonlySet<ScheduleId>;
  handlers: MilestoneContextMenuHandlers;
}): ContextMenuItem[] {
  const { groupId, milestones, visibleMilestoneGroupIds, handlers } = params;
  const items: ContextMenuItem[] = [
    {
      type: "item",
      id: OPERATION_ID.hideMilestoneGroup,
      label: contextMenuLabel(OPERATION_ID.hideMilestoneGroup),
      onSelect: () => handlers.setMilestoneGroupVisible(groupId, false),
    },
  ];
  if (
    hasOtherVisibleMilestoneBandGroup(
      visibleMilestoneGroupIds,
      milestones,
      groupId,
    )
  ) {
    items.push({
      type: "item",
      id: OPERATION_ID.showOnlyMilestoneGroup,
      label: contextMenuLabel(OPERATION_ID.showOnlyMilestoneGroup),
      onSelect: () => handlers.showOnlyMilestoneGroup(groupId),
    });
  }
  return items;
}
