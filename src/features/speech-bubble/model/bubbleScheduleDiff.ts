// 責務: 画面とファイルの吹き出し差分行を作る。

import { bubblesEqual, rowNameMap } from "./bubbles";
import { isOutlineBranch } from "../../../core/schedule/hierarchy";
import type { DiffNavTarget } from "../../diff/model/scheduleDiffEntry";
import type {
  OutlineChild,
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

function outlineRowNavKind(
  nodes: OutlineChild[],
  rowId: ScheduleId,
): "branch" | "task" | null {
  for (const node of nodes) {
    if (isOutlineBranch(node)) {
      if (node.id === rowId) return "branch";
      const nested = outlineRowNavKind(node.children, rowId);
      if (nested != null) return nested;
    } else if (node.id === rowId) {
      return "task";
    }
  }
  return null;
}

function rowNavForBubbleTarget(
  doc: ScheduleDocument,
  rowId: ScheduleId,
): DiffNavTarget {
  for (const category of doc.categories) {
    if (category.id === rowId) {
      return { kind: "category", categoryId: rowId };
    }
    for (const group of category.groups) {
      if (group.id === rowId) {
        return { kind: "group", groupId: rowId };
      }
      for (const task of group.tasks) {
        if (task.id === rowId) {
          return { kind: "task", taskId: rowId };
        }
      }
    }
  }
  const outline = doc.outline;
  if (outline != null) {
    const kind = outlineRowNavKind(outline, rowId);
    if (kind === "branch") return { kind: "none" };
    if (kind === "task") return { kind: "task", taskId: rowId };
  }
  return { kind: "none" };
}

function indexBubbles(
  list: readonly SpeechBubble[] | undefined,
): Map<ScheduleId, SpeechBubble> {
  const map = new Map<ScheduleId, SpeechBubble>();
  for (const bubble of list ?? []) {
    map.set(bubble.id, bubble);
  }
  return map;
}

function bubbleLine(
  bubble: SpeechBubble,
  names: Map<ScheduleId, string>,
): string {
  const rowName = names.get(bubble.target.id) ?? bubble.target.id;
  const lines = [
    `id: ${bubble.id}`,
    `${rowName} (${bubble.target.id})`,
    `text: ${bubble.text}`,
  ];
  if (bubble.fill !== undefined) lines.push(`fill: ${bubble.fill}`);
  if (bubble.textColor !== undefined) lines.push(`textColor: ${bubble.textColor}`);
  if (bubble.bold === true) lines.push("bold: true");
  if (bubble.fontSize !== undefined) lines.push(`fontSize: ${bubble.fontSize}`);
  if (bubble.textAlign !== undefined) {
    lines.push(`textAlign: ${bubble.textAlign}`);
  }
  return lines.join("\n");
}

/** 画面とファイルの bubbles 差分行。行削除による吹き出しの削除は別途。 */
export function appendBubbleScheduleDiff(
  push: (text: string, nav: DiffNavTarget) => void,
  screen: ScheduleDocument,
  file: ScheduleDocument,
  deletedRowIds: ReadonlySet<ScheduleId>,
): void {
  const screenMap = indexBubbles(screen.bubbles);
  const fileMap = indexBubbles(file.bubbles);
  const screenNames = rowNameMap(screen);
  const fileNames = rowNameMap(file);

  for (const bubble of screen.bubbles ?? []) {
    const fileBubble = fileMap.get(bubble.id);
    if (!fileBubble) {
      if (deletedRowIds.has(bubble.target.id)) continue;
      push(
        `追加 吹き出し\n${bubbleLine(bubble, screenNames)}`,
        rowNavForBubbleTarget(screen, bubble.target.id),
      );
      continue;
    }
    if (!bubblesEqual(bubble, fileBubble)) {
      push(
        `変更 吹き出し\n${bubbleLine(bubble, screenNames)}`,
        rowNavForBubbleTarget(screen, bubble.target.id),
      );
    }
  }

  for (const bubble of file.bubbles ?? []) {
    if (screenMap.has(bubble.id)) continue;
    push(
      `削除 吹き出し\n${bubbleLine(bubble, fileNames)}`,
      rowNavForBubbleTarget(file, bubble.target.id),
    );
  }
}

export function deletedRowIdsFromTaskDiff(
  screen: ScheduleDocument,
  file: ScheduleDocument,
): Set<ScheduleId> {
  const screenRowIds = rowNameMap(screen);
  const deleted = new Set<ScheduleId>();
  for (const id of rowNameMap(file).keys()) {
    if (!screenRowIds.has(id)) deleted.add(id);
  }
  return deleted;
}