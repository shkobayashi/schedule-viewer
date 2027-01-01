// 責務: 右クリック対象ごとに、各機能の項目を組み立てて返す。

import {
  buildCategoryContextMenuItems,
  buildGroupContextMenuItems,
  buildOutlineContextMenuItems,
} from "../../hierarchy-edit/operations/hierarchyContextMenu";
import {
  buildAddMilestoneContextMenuItems,
  buildMilestoneContextMenuItems,
  buildMilestoneGroupContextMenuItems,
} from "../../milestone/operations/milestoneContextMenu";
import { buildTaskContextMenuItems } from "../../task-edit/operations/taskContextMenu";
import { buildSpeechBubbleContextMenuItems } from "../../speech-bubble/operations/speechBubbleContextMenu";
import { buildLinkContextMenuItems } from "../../dependency-line/operations/dependencyLineContextMenu";
import {
  type SpeechBubbleFontSizePatch,
  type SpeechBubbleTextAlignPatch,
} from "../../speech-bubble/model/bubbles";
import type { ResolvedColorScheme } from "../../../shared/design/resolvedColorScheme";
import type {
  Category,
  Milestone,
  OutlineRoot,
  ScheduleId,
  ScheduleLevelDef,
  SpeechBubble,
  Task,
} from "../../../core/schedule/types";
import { speechBubbleAddMenuItem } from "../../speech-bubble/operations/speechBubbleAddMenu";
import type {
  ContextMenuItem,
  ContextMenuTarget,
  ContextMenuTaskSurface,
} from "../model/contextMenuTypes";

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
    return buildSpeechBubbleContextMenuItems({
      bubbleId: target.bubbleId,
      bubbles,
      speechBubbleTextEditing,
      speechBubbleCollapsed,
      colorScheme,
      handlers,
      speechBubbleContextMenu,
    });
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
    return buildLinkContextMenuItems({
      fromId: target.fromId,
      toId: target.toId,
      linkKind: target.linkKind,
      handlers,
      linkContextMenu,
      addSpeechBubbleItem: speechBubbleAddMenuItem(() => undefined),
    });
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
