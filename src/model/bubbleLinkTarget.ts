import { connectionPairKey } from "./connections";
import { findTaskInDocument } from "./hierarchy";
import type { ScheduleDocument, ScheduleId } from "./types";

export const BUBBLE_LINK_TARGET_ID_SEP = ":";

export function formatPredecessorBubbleTargetId(
  fromId: ScheduleId,
  toId: ScheduleId,
): string {
  return `${fromId}${BUBBLE_LINK_TARGET_ID_SEP}${toId}`;
}

export function formatConnectionBubbleTargetId(
  a: ScheduleId,
  b: ScheduleId,
): string {
  return a < b
    ? `${a}${BUBBLE_LINK_TARGET_ID_SEP}${b}`
    : `${b}${BUBBLE_LINK_TARGET_ID_SEP}${a}`;
}

export function parseBubbleLinkTargetId(
  id: string,
): { fromId: ScheduleId; toId: ScheduleId } | null {
  const sep = id.indexOf(BUBBLE_LINK_TARGET_ID_SEP);
  if (sep <= 0 || sep >= id.length - 1) return null;
  const fromId = id.slice(0, sep);
  const toId = id.slice(sep + 1);
  if (fromId.length === 0 || toId.length === 0 || fromId === toId) return null;
  return { fromId, toId };
}

export function predecessorLinkExistsInDocument(
  doc: ScheduleDocument,
  fromId: ScheduleId,
  toId: ScheduleId,
): boolean {
  const toTask = findTaskInDocument(doc.categories, doc.outline, toId);
  return toTask?.predecessors.includes(fromId) ?? false;
}

export function connectionLinkExistsInDocument(
  doc: ScheduleDocument,
  a: ScheduleId,
  b: ScheduleId,
): boolean {
  const connections = doc.connections;
  if (connections == null) return false;
  const key = connectionPairKey(a, b);
  return connections.some(
    (item) => connectionPairKey(item.taskIds[0], item.taskIds[1]) === key,
  );
}