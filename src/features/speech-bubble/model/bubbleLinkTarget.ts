// 責務: 前後関係と繋がりの線に、吹き出しを付けられるかを判定する。

import { connectionPairKey } from "../../dependency-line/model/connectionGraph";
import { findTaskInDocument } from "../../../core/schedule/hierarchy";
import type {
  ScheduleDocument,
  ScheduleId,
  SpeechBubbleTarget,
} from "../../../core/schedule/types";

export function predecessorLinkExistsInDocument(
  doc: ScheduleDocument,
  peerId: ScheduleId,
  successorId: ScheduleId,
): boolean {
  const toTask = findTaskInDocument(doc.categories, doc.outline, successorId);
  return toTask?.predecessors.includes(peerId) ?? false;
}

export function connectionLinkExistsInDocument(
  doc: ScheduleDocument,
  id: ScheduleId,
  peer: ScheduleId,
): boolean {
  const connections = doc.connections;
  if (connections == null) return false;
  const key = connectionPairKey(id, peer);
  return connections.some(
    (item) => connectionPairKey(item.taskIds[0], item.taskIds[1]) === key,
  );
}

export function speechBubbleLineTargetPairKey(
  target: Extract<SpeechBubbleTarget, { kind: "predecessor" } | { kind: "connection" }>,
): string {
  if (target.kind === "predecessor") {
    return `pred:${target.peer}\0${target.id}`;
  }
  return `conn:${connectionPairKey(target.id, target.peer)}`;
}

export function connectionBubbleTargetIdsOrdered(
  a: ScheduleId,
  b: ScheduleId,
): { id: ScheduleId; peer: ScheduleId } | null {
  if (a === b) return null;
  return a < b ? { id: a, peer: b } : { id: b, peer: a };
}