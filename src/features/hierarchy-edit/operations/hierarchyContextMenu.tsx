// 責務: カテゴリ、グループ、見出し行の右クリック項目を組み立てる。

import { Trash2 } from "lucide-react";
import {
  findOutlineBranchLevelIndex,
  taskParentLevelIndex,
} from "../model/outlineCrud";
import {
  canDeleteCategory,
  canDeleteGroup,
} from "../../task-edit/model/tasks";
import type {
  Category,
  OutlineRoot,
  ScheduleId,
  ScheduleLevelDef,
} from "../../../core/schedule/types";
import { contextMenuLabel } from "../../../shared/operations/operationLabelLink";
import { OPERATION_ID } from "../../../shared/operations/operationIds";
import type { ContextMenuItem } from "../../commands/model/contextMenuTypes";

export type HierarchyContextMenuHandlers = {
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
  createSpeechBubbleForRow: (rowId: ScheduleId) => void;
};

export function buildCategoryContextMenuItems(params: {
  id: ScheduleId;
  categories: readonly Category[];
  handlers: HierarchyContextMenuHandlers;
  addSpeechBubbleItem: Extract<ContextMenuItem, { type: "item" }>;
}): ContextMenuItem[] {
  const { id, categories, handlers, addSpeechBubbleItem } = params;
  const items: ContextMenuItem[] = [
    {
      type: "item",
      id: OPERATION_ID.renameHierarchy,
      label: contextMenuLabel(OPERATION_ID.renameHierarchy),
      onSelect: () => handlers.openHierarchyEdit("category", id),
    },
    {
      type: "item",
      id: OPERATION_ID.addCategoryBelow,
      label: contextMenuLabel(OPERATION_ID.addCategoryBelow),
      onSelect: () => handlers.openAddCategoryAfter(id),
    },
    {
      type: "item",
      id: OPERATION_ID.addGroupToCategory,
      label: contextMenuLabel(OPERATION_ID.addGroupToCategory),
      onSelect: () => handlers.openAddGroupToCategory(id),
    },
    {
      ...addSpeechBubbleItem,
      onSelect: () => handlers.createSpeechBubbleForRow(id),
    },
  ];
  if (canDeleteCategory([...categories], id)) {
    items.push(
      { type: "separator", id: "category-sep" },
      {
        type: "item",
        id: OPERATION_ID.deleteHierarchy,
        label: contextMenuLabel(OPERATION_ID.deleteHierarchy),
        danger: true,
        icon: <Trash2 size={14} strokeWidth={2} />,
        onSelect: () => handlers.openDeleteHierarchy("category", id),
      },
    );
  }
  return items;
}

export function buildGroupContextMenuItems(params: {
  id: ScheduleId;
  categories: readonly Category[];
  handlers: HierarchyContextMenuHandlers;
  addSpeechBubbleItem: Extract<ContextMenuItem, { type: "item" }>;
}): ContextMenuItem[] {
  const { id, categories, handlers, addSpeechBubbleItem } = params;
  const items: ContextMenuItem[] = [
    {
      type: "item",
      id: OPERATION_ID.renameHierarchy,
      label: contextMenuLabel(OPERATION_ID.renameHierarchy),
      onSelect: () => handlers.openHierarchyEdit("group", id),
    },
    {
      type: "item",
      id: OPERATION_ID.addGroupBelow,
      label: contextMenuLabel(OPERATION_ID.addGroupBelow),
      onSelect: () => handlers.openAddGroupAfter(id),
    },
    {
      ...addSpeechBubbleItem,
      onSelect: () => handlers.createSpeechBubbleForRow(id),
    },
  ];
  if (canDeleteGroup([...categories], id)) {
    items.push(
      { type: "separator", id: "group-sep" },
      {
        type: "item",
        id: OPERATION_ID.deleteHierarchy,
        label: contextMenuLabel(OPERATION_ID.deleteHierarchy),
        danger: true,
        icon: <Trash2 size={14} strokeWidth={2} />,
        onSelect: () => handlers.openDeleteHierarchy("group", id),
      },
    );
  }
  return items;
}

export function buildOutlineContextMenuItems(params: {
  id: ScheduleId;
  outline: OutlineRoot | null | undefined;
  levels: readonly ScheduleLevelDef[] | null | undefined;
  hierarchyAligned: boolean;
  canDeleteOutlineBranch: (id: ScheduleId) => boolean;
  handlers: HierarchyContextMenuHandlers;
  addSpeechBubbleItem: Extract<ContextMenuItem, { type: "item" }>;
}): ContextMenuItem[] {
  const {
    id,
    outline,
    levels,
    hierarchyAligned,
    canDeleteOutlineBranch,
    handlers,
    addSpeechBubbleItem,
  } = params;
  if (!hierarchyAligned || levels == null || outline == null) {
    return [];
  }
  const levelIndex = findOutlineBranchLevelIndex(outline, id);
  if (levelIndex == null) return [];
  const levelName = levels[levelIndex]?.name ?? "階層";
  const items: ContextMenuItem[] = [
    {
      type: "item",
      id: OPERATION_ID.renameHierarchy,
      label: contextMenuLabel(OPERATION_ID.renameHierarchy),
      onSelect: () => handlers.openHierarchyEdit("outline", id),
    },
    {
      type: "item",
      id: OPERATION_ID.addOutlineSibling,
      label: contextMenuLabel(OPERATION_ID.addOutlineSibling, { levelName }),
      onSelect: () => handlers.openAddOutlineSiblingAfter(id),
    },
  ];
  if (levelIndex < taskParentLevelIndex(levels.length)) {
    const childName = levels[levelIndex + 1]?.name ?? "階層";
    items.push({
      type: "item",
      id: OPERATION_ID.addOutlineChild,
      label: contextMenuLabel(OPERATION_ID.addOutlineChild, { childName }),
      onSelect: () => handlers.openAddOutlineChild(id),
    });
  }
  items.push({
    ...addSpeechBubbleItem,
    onSelect: () => handlers.createSpeechBubbleForRow(id),
  });
  if (canDeleteOutlineBranch(id)) {
    items.push(
      { type: "separator", id: "hierarchy-sep" },
      {
        type: "item",
        id: OPERATION_ID.deleteHierarchy,
        label: contextMenuLabel(OPERATION_ID.deleteHierarchy),
        danger: true,
        icon: <Trash2 size={14} strokeWidth={2} />,
        onSelect: () => handlers.openDeleteHierarchy("outline", id),
      },
    );
  }
  return items;
}
