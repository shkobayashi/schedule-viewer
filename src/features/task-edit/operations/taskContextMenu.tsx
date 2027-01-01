// 責務: タスク行の右クリック項目を組み立てる。

import { Copy, GitBranch, Pencil, StickyNote, Trash2 } from "lucide-react";
import { findTaskInDocument } from "../../../core/schedule/hierarchy";
import type {
  Category,
  OutlineRoot,
  ScheduleId,
  Task,
} from "../../../core/schedule/types";
import {
  confidenceToggleShortcutHint,
  connectionLinkShortcutHint,
  deleteShortcutHint,
  duplicateTaskShortcutHint,
  editShortcutHint,
  lineageToggleShortcutHint,
  noteShortcutHint,
} from "../../commands/model/shortcuts";
import { contextMenuLabel } from "../../../shared/operations/operationLabelLink";
import { OPERATION_ID } from "../../../shared/operations/operationIds";
import type {
  ContextMenuItem,
  ContextMenuTaskSurface,
} from "../../commands/model/contextMenuTypes";

export type TaskContextMenuHandlers = {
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
};

export function buildTaskContextMenuItems(params: {
  taskId: ScheduleId;
  categories: readonly Category[];
  outline: OutlineRoot | null | undefined;
  selectedTaskCount: number;
  lineageTaskId: ScheduleId | null | undefined;
  commandKey: boolean;
  handlers: TaskContextMenuHandlers;
  taskContextMenu?: {
    surface: ContextMenuTaskSurface;
    clientX: number;
    clientY: number;
  };
  addSpeechBubbleItem: Extract<ContextMenuItem, { type: "item" }>;
}): ContextMenuItem[] {
  const {
    taskId,
    categories,
    outline,
    selectedTaskCount,
    lineageTaskId,
    commandKey,
    handlers,
    taskContextMenu,
    addSpeechBubbleItem,
  } = params;
  const task = findTaskInDocument(
    [...categories],
    outline ?? undefined,
    taskId,
  );
  if (selectedTaskCount > 1) {
    return [
      {
        type: "item",
        id: OPERATION_ID.deleteTask,
        label: contextMenuLabel(OPERATION_ID.deleteTask),
        danger: true,
        icon: <Trash2 size={14} strokeWidth={2} />,
        shortcut: deleteShortcutHint(),
        onSelect: () => handlers.setDeleteOpen(true),
      },
    ];
  }
  const lineageActive = lineageTaskId === taskId;
  return [
    {
      type: "item",
      id: OPERATION_ID.editTask,
      label: contextMenuLabel(OPERATION_ID.editTask),
      icon: <Pencil size={14} strokeWidth={2} />,
      shortcut: editShortcutHint(),
      onSelect: () => {
        if (task) handlers.openTaskForEdit(task);
      },
    },
    {
      type: "item",
      id: OPERATION_ID.duplicateTask,
      label: contextMenuLabel(OPERATION_ID.duplicateTask),
      icon: <Copy size={14} strokeWidth={2} />,
      shortcut: duplicateTaskShortcutHint(),
      onSelect: () => handlers.openDuplicateDialog(taskId),
    },
    { type: "separator", id: "task-sep-1" },
    ...(task
      ? [
          {
            type: "item" as const,
            id: OPERATION_ID.toggleTaskConfidence,
            label: contextMenuLabel(OPERATION_ID.toggleTaskConfidence, {
              tentative: task.confidence === "tentative",
            }),
            shortcut: confidenceToggleShortcutHint(commandKey),
            onSelect: () => {
              handlers.setTaskConfidence(
                taskId,
                task.confidence === "tentative" ? "committed" : "tentative",
              );
            },
          },
        ]
      : []),
    {
      type: "item",
      id: OPERATION_ID.note,
      label: contextMenuLabel(OPERATION_ID.note),
      icon: <StickyNote size={14} strokeWidth={2} />,
      shortcut: noteShortcutHint(commandKey),
      onSelect: () => handlers.openTaskNoteDialog(taskId),
    },
    {
      ...addSpeechBubbleItem,
      onSelect: () => {
        if (taskContextMenu != null) {
          handlers.createSpeechBubbleForTaskContextMenu(
            taskId,
            taskContextMenu.surface,
            taskContextMenu.clientX,
            taskContextMenu.clientY,
          );
        } else {
          handlers.createSpeechBubbleForRow(taskId);
        }
      },
    },
    { type: "separator", id: "task-sep-2" },
    {
      type: "item",
      id: OPERATION_ID.toggleLineage,
      label: contextMenuLabel(OPERATION_ID.toggleLineage, { lineageActive }),
      icon: <GitBranch size={14} strokeWidth={2} />,
      shortcut: lineageToggleShortcutHint(commandKey),
      onSelect: () => {
        if (lineageActive) handlers.clearLineage();
        else handlers.showLineage(taskId);
      },
    },
    {
      type: "item",
      id: OPERATION_ID.addConnection,
      label: contextMenuLabel(OPERATION_ID.addConnection),
      shortcut: connectionLinkShortcutHint(commandKey),
      onSelect: () => handlers.startConnectionLink(taskId),
    },
    { type: "separator", id: "task-sep-3" },
    {
      type: "item",
      id: OPERATION_ID.deleteTask,
      label: contextMenuLabel(OPERATION_ID.deleteTask),
      danger: true,
      icon: <Trash2 size={14} strokeWidth={2} />,
      shortcut: deleteShortcutHint(),
      onSelect: () => handlers.setDeleteOpen(true),
    },
  ];
}
