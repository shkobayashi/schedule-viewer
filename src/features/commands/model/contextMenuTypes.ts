// 責務: 右クリックメニューの項目と対象の型を持つ。

import type { ReactNode } from "react";
import type { ScheduleId } from "../../../core/schedule/types";

export type ContextMenuItem =
  | {
      type: "item";
      id: string;
      label: string;
      shortcut?: string;
      icon?: ReactNode;
      danger?: boolean;
      checked?: boolean;
      onSelect: () => void;
    }
  | {
      type: "label";
      id: string;
      label: string;
    }
  | {
      type: "color";
      id: string;
      label: string;
      value: string;
      onChange: (value: string) => void;
    }
  | { type: "separator"; id: string };

export type ContextMenuTarget =
  | { kind: "task"; taskId: ScheduleId }
  | { kind: "milestone"; milestoneId: ScheduleId }
  | { kind: "category"; id: ScheduleId }
  | { kind: "group"; id: ScheduleId }
  | { kind: "hierarchy"; id: ScheduleId }
  | {
      kind: "link";
      fromId: ScheduleId;
      toId: ScheduleId;
      linkKind: "predecessor" | "connection";
    }
  | {
      kind: "addMilestone";
      date: string;
      groupId: ScheduleId | null;
    }
  | { kind: "milestoneGroup"; groupId: ScheduleId }
  | { kind: "speechBubble"; bubbleId: ScheduleId };

export type ContextMenuTaskSurface = "chart" | "sidebar";

export type ContextMenuState =
  | (Extract<ContextMenuTarget, { kind: "task" }> & {
      x: number;
      y: number;
      surface: ContextMenuTaskSurface;
    })
  | (Exclude<ContextMenuTarget, { kind: "task" }> & {
      x: number;
      y: number;
    });

export function contextMenuTarget(state: ContextMenuState): ContextMenuTarget {
  switch (state.kind) {
    case "task":
      return { kind: "task", taskId: state.taskId };
    case "milestone":
      return { kind: "milestone", milestoneId: state.milestoneId };
    case "category":
      return { kind: "category", id: state.id };
    case "group":
      return { kind: "group", id: state.id };
    case "hierarchy":
      return { kind: "hierarchy", id: state.id };
    case "link":
      return {
        kind: "link",
        fromId: state.fromId,
        toId: state.toId,
        linkKind: state.linkKind,
      };
    case "addMilestone":
      return {
        kind: "addMilestone",
        date: state.date,
        groupId: state.groupId,
      };
    case "milestoneGroup":
      return { kind: "milestoneGroup", groupId: state.groupId };
    case "speechBubble":
      return { kind: "speechBubble", bubbleId: state.bubbleId };
  }
}
