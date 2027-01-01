import { Trash2 } from "lucide-react";
import {
  buildCategoryContextMenuItems,
  buildGroupContextMenuItems,
  buildOutlineContextMenuItems,
} from "../features/hierarchy-edit/operations/hierarchyContextMenu";
import {
  buildAddMilestoneContextMenuItems,
  buildMilestoneContextMenuItems,
  buildMilestoneGroupContextMenuItems,
} from "../features/milestone/operations/milestoneContextMenu";
import { buildTaskContextMenuItems } from "../features/task-edit/operations/taskContextMenu";
import {
  speechBubblePickerColor,
  type SpeechBubbleFontSizePatch,
  type SpeechBubbleTextAlignPatch,
} from "../features/speech-bubble/model/bubbles";
import type { ResolvedColorScheme } from "../shared/design/resolvedColorScheme";
import type {
  Category,
  Milestone,
  OutlineRoot,
  ScheduleId,
  ScheduleLevelDef,
  SpeechBubble,
  Task,
} from "../core/schedule/types";
import { contextMenuLabel } from "../shared/operations/operationLabelLink";
import { OPERATION_ID } from "../shared/operations/operationIds";
import { speechBubbleAddMenuItem } from "../features/speech-bubble/operations/speechBubbleAddMenu";
import type {
  ContextMenuItem,
  ContextMenuTarget,
  ContextMenuTaskSurface,
} from "./contextMenuTypes";

export type ContextMenuItemHandlers = {
  setMilestoneMarkVisible: (milestoneId: ScheduleId, visible: boolean) => void;
  showOnlyMilestoneMark: (milestoneId: ScheduleId) => void;
  openMilestoneEdit: (milestoneId: ScheduleId) => void;
  setMilestoneConfidence: (
    milestoneId: ScheduleId,
    confidence: Milestone["confidence"],
  ) => void;
  setDeleteMilestoneId: (milestoneId: ScheduleId) => void;
  removeTaskConnection: (fromId: ScheduleId, toId: ScheduleId) => void;
  removePredecessorLink: (fromId: ScheduleId, toId: ScheduleId) => void;
  openAddMilestone: (date: string, groupId: ScheduleId | null) => void;
  setMilestoneGroupVisible: (groupId: ScheduleId, visible: boolean) => void;
  showOnlyMilestoneGroup: (groupId: ScheduleId) => void;
  openHierarchyEdit: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
  openAddCategoryAfter: (id: ScheduleId) => void;
  openAddGroupToCategory: (id: ScheduleId) => void;
  openAddGroupAfter: (id: ScheduleId) => void;
  openAddOutlineSiblingAfter: (id: ScheduleId) => void;
  openAddOutlineChild: (id: ScheduleId) => void;
  openDeleteHierarchy: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
  setDeleteOpen: (open: boolean) => void;
  openTaskForEdit: (task: Task) => void;
  openDuplicateDialog: (taskId: ScheduleId) => void;
  setTaskConfidence: (
    taskId: ScheduleId,
    confidence: Task["confidence"],
  ) => void;
  openTaskNoteDialog: (taskId: ScheduleId) => void;
  clearLineage: () => void;
  showLineage: (taskId: ScheduleId) => void;
  startConnectionLink: (taskId: ScheduleId) => void;
  createSpeechBubbleForRow: (rowId: ScheduleId) => void;
  createSpeechBubbleForTaskContextMenu: (
    taskId: ScheduleId,
    surface: ContextMenuTaskSurface,
    clientX: number,
    clientY: number,
  ) => void;
  createSpeechBubbleForLinkContextMenu: (
    fromId: ScheduleId,
    toId: ScheduleId,
    linkKind: "predecessor" | "connection",
    clientX: number,
    clientY: number,
  ) => void;
  createSpeechBubbleForMilestoneContextMenu: (
    milestoneId: ScheduleId,
    clientX: number,
    clientY: number,
  ) => void;
  createSpeechBubbleForBubbleContextMenu: (
    bubbleId: ScheduleId,
    clientX: number,
    clientY: number,
  ) => void;
  deleteSpeechBubble: (bubbleId: ScheduleId) => void;
  toggleSpeechBubbleCollapsed: (bubbleId: ScheduleId) => void;
  commitSpeechBubbleStyle: (
    bubbleId: ScheduleId,
    patch: {
      fill?: string | null;
      textColor?: string | null;
      bold?: true | false | null;
      fontSize?: SpeechBubbleFontSizePatch;
      textAlign?: SpeechBubbleTextAlignPatch;
    },
  ) => void;
};

export type BuildContextMenuItemsParams = {
  target: ContextMenuTarget;
  categories: readonly Category[];
  outline: OutlineRoot | null | undefined;
  levels: readonly ScheduleLevelDef[] | null | undefined;
  milestones: readonly Milestone[];
  hierarchyAligned: boolean;
  visibleMilestoneGroupIds: ReadonlySet<ScheduleId>;
  hiddenMilestoneIdSet: ReadonlySet<ScheduleId>;
  selectedTaskCount: number;
  lineageTaskId: ScheduleId | null | undefined;
  commandKey: boolean;
  canDeleteOutlineBranch: (id: ScheduleId) => boolean;
  bubbles: readonly SpeechBubble[] | undefined;
  speechBubbleTextEditing: boolean;
  speechBubbleCollapsed: boolean;
  colorScheme: ResolvedColorScheme;
  handlers: ContextMenuItemHandlers;
  taskContextMenu?: {
    surface: ContextMenuTaskSurface;
    clientX: number;
    clientY: number;
  };
  linkContextMenu?: {
    clientX: number;
    clientY: number;
  };
  milestoneContextMenu?: {
    clientX: number;
    clientY: number;
  };
  speechBubbleContextMenu?: {
    clientX: number;
    clientY: number;
  };
};

export function buildContextMenuItems(
  params: BuildContextMenuItemsParams,
): ContextMenuItem[] {
  const {
    target,
    categories,
    outline,
    levels,
    milestones,
    hierarchyAligned,
    visibleMilestoneGroupIds,
    hiddenMilestoneIdSet,
    selectedTaskCount,
    lineageTaskId,
    commandKey,
    canDeleteOutlineBranch,
    bubbles,
    speechBubbleTextEditing,
    speechBubbleCollapsed,
    colorScheme,
    handlers,
    taskContextMenu,
    linkContextMenu,
    milestoneContextMenu,
    speechBubbleContextMenu,
  } = params;

  if (target.kind === "speechBubble") {
    const bubbleId = target.bubbleId;
    const bubble = bubbles?.find((item) => item.id === bubbleId);
    const items: ContextMenuItem[] = [];
    if (!speechBubbleTextEditing && bubble != null) {
      items.push(
        {
          type: "color",
          id: OPERATION_ID.speechBubbleFillColor,
          label: contextMenuLabel(OPERATION_ID.speechBubbleFillColor),
          value: speechBubblePickerColor(bubble, "fill", colorScheme),
          onChange: (value) =>
            handlers.commitSpeechBubbleStyle(bubbleId, { fill: value }),
        },
        {
          type: "color",
          id: OPERATION_ID.speechBubbleTextColor,
          label: contextMenuLabel(OPERATION_ID.speechBubbleTextColor),
          value: speechBubblePickerColor(bubble, "textColor", colorScheme),
          onChange: (value) =>
            handlers.commitSpeechBubbleStyle(bubbleId, { textColor: value }),
        },
      );
      if (bubble.fill != null) {
        items.push({
          type: "item",
          id: OPERATION_ID.resetSpeechBubbleFill,
          label: contextMenuLabel(OPERATION_ID.resetSpeechBubbleFill),
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { fill: null }),
        });
      }
      if (bubble.textColor != null) {
        items.push({
          type: "item",
          id: OPERATION_ID.resetSpeechBubbleTextColor,
          label: contextMenuLabel(OPERATION_ID.resetSpeechBubbleTextColor),
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { textColor: null }),
        });
      }
      items.push(
        { type: "separator", id: "speechBubbleTypographySep" },
        {
          type: "item",
          id: OPERATION_ID.speechBubbleBold,
          label: contextMenuLabel(OPERATION_ID.speechBubbleBold),
          checked: bubble.bold === true,
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, {
              bold: bubble.bold === true ? false : true,
            }),
        },
        {
          type: "label",
          id: "speechBubbleFontSizeHeading",
          label: "文字の大きさ",
        },
        {
          type: "item",
          id: OPERATION_ID.speechBubbleFontSizeSm,
          label: contextMenuLabel(OPERATION_ID.speechBubbleFontSizeSm),
          checked: bubble.fontSize === "sm",
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { fontSize: "sm" }),
        },
        {
          type: "item",
          id: OPERATION_ID.speechBubbleFontSizeMd,
          label: contextMenuLabel(OPERATION_ID.speechBubbleFontSizeMd),
          checked: bubble.fontSize == null,
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { fontSize: "md" }),
        },
        {
          type: "item",
          id: OPERATION_ID.speechBubbleFontSizeLg,
          label: contextMenuLabel(OPERATION_ID.speechBubbleFontSizeLg),
          checked: bubble.fontSize === "lg",
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { fontSize: "lg" }),
        },
        { type: "label", id: "speechBubbleTextAlignHeading", label: "文字の寄せ" },
        {
          type: "item",
          id: OPERATION_ID.speechBubbleTextAlignLeft,
          label: contextMenuLabel(OPERATION_ID.speechBubbleTextAlignLeft),
          checked: bubble.textAlign == null,
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { textAlign: "left" }),
        },
        {
          type: "item",
          id: OPERATION_ID.speechBubbleTextAlignCenter,
          label: contextMenuLabel(OPERATION_ID.speechBubbleTextAlignCenter),
          checked: bubble.textAlign === "center",
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { textAlign: "center" }),
        },
        {
          type: "item",
          id: OPERATION_ID.speechBubbleTextAlignRight,
          label: contextMenuLabel(OPERATION_ID.speechBubbleTextAlignRight),
          checked: bubble.textAlign === "right",
          onSelect: () =>
            handlers.commitSpeechBubbleStyle(bubbleId, { textAlign: "right" }),
        },
      );
      if (items.length > 0) {
        items.push({ type: "separator", id: "speechBubbleStyleSep" });
      }
      items.push({
        type: "item",
        id: OPERATION_ID.toggleSpeechBubbleCollapsed,
        label: contextMenuLabel(OPERATION_ID.toggleSpeechBubbleCollapsed, {
          collapsedOnScreen: speechBubbleCollapsed,
        }),
        onSelect: () => handlers.toggleSpeechBubbleCollapsed(bubbleId),
      });
    }
    if (!speechBubbleTextEditing) {
      items.push(
        speechBubbleAddMenuItem(() => {
          if (speechBubbleContextMenu != null) {
            handlers.createSpeechBubbleForBubbleContextMenu(
              bubbleId,
              speechBubbleContextMenu.clientX,
              speechBubbleContextMenu.clientY,
            );
          }
        }),
      );
    }
    items.push({
      type: "item",
      id: OPERATION_ID.deleteSpeechBubble,
      label: contextMenuLabel(OPERATION_ID.deleteSpeechBubble),
      danger: true,
      icon: <Trash2 size={14} strokeWidth={2} />,
      onSelect: () => handlers.deleteSpeechBubble(bubbleId),
    });
    return items;
  }
  if (target.kind === "milestone") {
    return buildMilestoneContextMenuItems({
      milestoneId: target.milestoneId,
      milestones,
      visibleMilestoneGroupIds,
      hiddenMilestoneIdSet,
      handlers,
      milestoneContextMenu,
      addSpeechBubbleItem: speechBubbleAddMenuItem(() => undefined),
    });
  }
  if (target.kind === "link") {
    const { fromId, toId, linkKind } = target;
    const unlinkOperationId =
      linkKind === "connection"
        ? OPERATION_ID.unlinkConnection
        : OPERATION_ID.unlinkPredecessor;
    return [
      speechBubbleAddMenuItem(() => {
        if (linkContextMenu != null) {
          handlers.createSpeechBubbleForLinkContextMenu(
            fromId,
            toId,
            linkKind,
            linkContextMenu.clientX,
            linkContextMenu.clientY,
          );
        }
      }),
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
  if (target.kind === "addMilestone") {
    return buildAddMilestoneContextMenuItems({
      date: target.date,
      groupId: target.groupId,
      handlers,
    });
  }
  if (target.kind === "milestoneGroup") {
    return buildMilestoneGroupContextMenuItems({
      groupId: target.groupId,
      milestones,
      visibleMilestoneGroupIds,
      handlers,
    });
  }
  if (target.kind === "category") {
    return buildCategoryContextMenuItems({
      id: target.id,
      categories,
      handlers,
      addSpeechBubbleItem: speechBubbleAddMenuItem(() => undefined),
    });
  }
  if (target.kind === "group") {
    return buildGroupContextMenuItems({
      id: target.id,
      categories,
      handlers,
      addSpeechBubbleItem: speechBubbleAddMenuItem(() => undefined),
    });
  }
  if (target.kind === "hierarchy") {
    return buildOutlineContextMenuItems({
      id: target.id,
      outline,
      levels,
      hierarchyAligned,
      canDeleteOutlineBranch,
      handlers,
      addSpeechBubbleItem: speechBubbleAddMenuItem(() => undefined),
    });
  }
  return buildTaskContextMenuItems({
    taskId: target.taskId,
    categories,
    outline,
    selectedTaskCount,
    lineageTaskId,
    commandKey,
    handlers,
    taskContextMenu,
    addSpeechBubbleItem: speechBubbleAddMenuItem(() => undefined),
  });
}
