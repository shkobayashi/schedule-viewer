// 責務: MCP の行種別と行名、パレットの追加先、画面上の表示順を返す。

import { visibleRowId } from "./bubbleLayout";
import {
  resolveBubbleAnchorRowId,
  speechBubblesById,
} from "./bubbleGraph";
import { isOutlineBranch } from "../../../core/schedule/hierarchy";
import type {
  OutlineChild,
  OutlineRoot,
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

/** MCP `selected_bubbles` の `target.kind`（ファイルは `row` のまま）。 */
export type SpeechBubbleRowKindMcp = "task" | "category" | "group" | "heading";

function outlineSpeechBubbleRowKind(
  nodes: OutlineChild[],
  rowId: ScheduleId,
): SpeechBubbleRowKindMcp | null {
  for (const node of nodes) {
    if (isOutlineBranch(node)) {
      if (node.id === rowId) return "heading";
      const nested = outlineSpeechBubbleRowKind(node.children, rowId);
      if (nested != null) return nested;
    } else if (node.id === rowId) {
      return "task";
    }
  }
  return null;
}

/** 吹き出しの行ターゲット id から MCP 用の行種別を返す。無い id は null。 */
export function resolveSpeechBubbleRowKind(
  doc: ScheduleDocument,
  rowId: ScheduleId,
): SpeechBubbleRowKindMcp | null {
  for (const category of doc.categories) {
    if (category.id === rowId) return "category";
    for (const group of category.groups) {
      if (group.id === rowId) return "group";
      for (const task of group.tasks) {
        if (task.id === rowId) return "task";
      }
    }
  }
  if (doc.outline != null) {
    return outlineSpeechBubbleRowKind(doc.outline, rowId);
  }
  return null;
}

export function rowNameMap(doc: ScheduleDocument): Map<ScheduleId, string> {
  const map = new Map<ScheduleId, string>();
  if (doc.outline != null && doc.outline.length > 0) {
    const walk = (nodes: OutlineRoot) => {
      for (const node of nodes) {
        if (isOutlineBranch(node)) {
          map.set(node.id, node.name);
          walk(node.children);
        } else {
          map.set(node.id, node.name);
        }
      }
    };
    walk(doc.outline);
    return map;
  }
  for (const category of doc.categories) {
    map.set(category.id, category.name);
    for (const group of category.groups) {
      map.set(group.id, group.name);
      for (const task of group.tasks) {
        map.set(task.id, task.name);
      }
    }
  }
  return map;
}

const SPEECH_BUBBLE_ROW_KINDS: readonly SpeechBubbleRowKindMcp[] = [
  "task",
  "category",
  "group",
  "heading",
];

export function isSpeechBubblePaletteRowKind(
  kind: SpeechBubbleRowKindMcp | null,
): kind is SpeechBubbleRowKindMcp {
  return kind != null && SPEECH_BUBBLE_ROW_KINDS.includes(kind);
}

/** パレットの「吹き出しを追加」先。単一タスク選択、または吹き出し1件選択時の行。 */
export function speechBubblePaletteTargetRow(input: {
  doc: ScheduleDocument;
  selectedTaskId: ScheduleId | null;
  selectedTaskCount: number;
  selectedBubbleId: ScheduleId | null;
  bubbles: readonly SpeechBubble[] | undefined;
}): { rowId: ScheduleId; kind: SpeechBubbleRowKindMcp } | null {
  if (input.selectedBubbleId != null) {
    const bubble = (input.bubbles ?? []).find(
      (item) => item.id === input.selectedBubbleId,
    );
    if (bubble != null) {
      const byId = speechBubblesById(input.bubbles);
      const rowId = resolveBubbleAnchorRowId(bubble, byId);
      if (rowId != null) {
        const kind = resolveSpeechBubbleRowKind(input.doc, rowId);
        if (isSpeechBubblePaletteRowKind(kind)) {
          return { rowId, kind };
        }
      }
    }
  }
  if (input.selectedTaskCount === 1 && input.selectedTaskId != null) {
    const kind = resolveSpeechBubbleRowKind(input.doc, input.selectedTaskId);
    if (isSpeechBubblePaletteRowKind(kind)) {
      return { rowId: input.selectedTaskId, kind };
    }
  }
  return null;
}

function appendVisibleBubbleSubtree(
  bubbleId: ScheduleId,
  bubbles: readonly SpeechBubble[],
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  visibleIds: ReadonlySet<ScheduleId>,
  order: ScheduleId[],
): void {
  if (!visibleIds.has(bubbleId)) return;
  order.push(bubbleId);
  for (const child of bubbles) {
    if (
      child.target.kind === "bubble" &&
      child.target.id === bubbleId &&
      visibleIds.has(child.id)
    ) {
      appendVisibleBubbleSubtree(child.id, bubbles, byId, visibleIds, order);
    }
  }
}

/** 画面上に見えている吹き出し id（行の上から、配列順・子は親の直後）。 */
export function visibleSpeechBubbleOrder(
  bubbles: readonly SpeechBubble[] | undefined,
  visibleIds: ReadonlySet<ScheduleId>,
  visibleRows: readonly VisibleRow[],
): ScheduleId[] {
  if (bubbles == null || bubbles.length === 0 || visibleIds.size === 0) {
    return [];
  }
  const byId = speechBubblesById(bubbles);
  const rootsByRow = new Map<ScheduleId, SpeechBubble[]>();
  for (const bubble of bubbles) {
    if (!visibleIds.has(bubble.id)) continue;
    if (bubble.target.kind !== "row") continue;
    const list = rootsByRow.get(bubble.target.id) ?? [];
    list.push(bubble);
    rootsByRow.set(bubble.target.id, list);
  }
  const order: ScheduleId[] = [];
  for (const row of visibleRows) {
    const rowId = visibleRowId(row);
    const roots = rootsByRow.get(rowId);
    if (roots == null) continue;
    for (const root of roots) {
      appendVisibleBubbleSubtree(root.id, bubbles, byId, visibleIds, order);
    }
  }
  for (const bubble of bubbles) {
    if (!visibleIds.has(bubble.id)) continue;
    if (
      bubble.target.kind !== "bar" &&
      bubble.target.kind !== "milestone" &&
      bubble.target.kind !== "predecessor" &&
      bubble.target.kind !== "connection"
    ) {
      continue;
    }
    if (order.includes(bubble.id)) continue;
    appendVisibleBubbleSubtree(bubble.id, bubbles, byId, visibleIds, order);
  }
  return order;
}

export function stepVisibleSpeechBubbleSelection(
  order: readonly ScheduleId[],
  currentId: ScheduleId | null,
  direction: "prev" | "next",
): ScheduleId | null {
  if (order.length === 0) return null;
  if (currentId == null) {
    return direction === "next" ? order[0]! : order[order.length - 1]!;
  }
  const index = order.indexOf(currentId);
  if (index < 0) {
    return direction === "next" ? order[0]! : order[order.length - 1]!;
  }
  const nextIndex = direction === "next" ? index + 1 : index - 1;
  if (nextIndex < 0 || nextIndex >= order.length) return currentId;
  return order[nextIndex]!;
}