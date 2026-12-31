// 責務: 行・棒・吹き出しの削除に合わせて、対象とその子孫の吹き出しを外す。

import { connectionPairKey } from "../../dependency-line/model/connectionGraph";
import type {
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import {
  collectDescendantBubbleIds,
  resolveBubbleAnchorRowId,
  speechBubblesById,
} from "./bubbleGraph";

export function removeBubblesForDeletedRows(
  bubbles: readonly SpeechBubble[] | undefined,
  deletedIds: ReadonlySet<ScheduleId>,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  const byId = speechBubblesById(bubbles);
  const removeIds = new Set<ScheduleId>();
  for (const bubble of bubbles) {
    const rowId = resolveBubbleAnchorRowId(bubble, byId);
    if (rowId != null && deletedIds.has(rowId)) removeIds.add(bubble.id);
  }
  if (removeIds.size === 0) return [...bubbles];
  const next = bubbles.filter((bubble) => !removeIds.has(bubble.id));
  return next.length > 0 ? next : undefined;
}

function rootSpeechBubbleTarget(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
): SpeechBubble["target"] | null {
  let current: SpeechBubble = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return null;
    visited.add(current.id);
    const parent = byId.get(current.target.id);
    if (parent == null) return null;
    current = parent;
  }
  return current.target;
}

function collectBubblesToRemoveWithDescendants(
  bubbles: readonly SpeechBubble[],
  matchRoot: (target: SpeechBubble["target"]) => boolean,
): SpeechBubble[] | undefined {
  if (bubbles.length === 0) return undefined;
  const byId = speechBubblesById(bubbles);
  const removeRoots = new Set<ScheduleId>();
  for (const bubble of bubbles) {
    const target = rootSpeechBubbleTarget(bubble, byId);
    if (target == null) continue;
    if (matchRoot(target)) removeRoots.add(bubble.id);
  }
  if (removeRoots.size === 0) return [...bubbles];
  const drop = new Set<ScheduleId>();
  for (const rootId of removeRoots) {
    drop.add(rootId);
    for (const id of collectDescendantBubbleIds(bubbles, rootId)) drop.add(id);
  }
  const next = bubbles.filter((bubble) => !drop.has(bubble.id));
  return next.length > 0 ? next : undefined;
}

export function removeBubblesForDeletedTasks(
  bubbles: readonly SpeechBubble[] | undefined,
  deletedTaskIds: ReadonlySet<ScheduleId>,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  return collectBubblesToRemoveWithDescendants(bubbles, (target) => {
    if (target.kind === "bar") return deletedTaskIds.has(target.id);
    if (target.kind === "predecessor") {
      return (
        deletedTaskIds.has(target.id) || deletedTaskIds.has(target.peer)
      );
    }
    if (target.kind === "connection") {
      return (
        deletedTaskIds.has(target.id) || deletedTaskIds.has(target.peer)
      );
    }
    return false;
  });
}

export function removeBubblesForDeletedMilestones(
  bubbles: readonly SpeechBubble[] | undefined,
  deletedMilestoneIds: ReadonlySet<ScheduleId>,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  return collectBubblesToRemoveWithDescendants(
    bubbles,
    (target) =>
      target.kind === "milestone" && deletedMilestoneIds.has(target.id),
  );
}

export function removeBubblesForDeletedPredecessorLink(
  bubbles: readonly SpeechBubble[] | undefined,
  predecessorId: ScheduleId,
  successorId: ScheduleId,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  return collectBubblesToRemoveWithDescendants(
    bubbles,
    (target) =>
      target.kind === "predecessor" &&
      target.peer === predecessorId &&
      target.id === successorId,
  );
}

export function removeBubblesForDeletedConnection(
  bubbles: readonly SpeechBubble[] | undefined,
  taskA: ScheduleId,
  taskB: ScheduleId,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  const pair = connectionPairKey(taskA, taskB);
  return collectBubblesToRemoveWithDescendants(bubbles, (target) => {
    if (target.kind !== "connection") return false;
    return connectionPairKey(target.id, target.peer) === pair;
  });
}

export function mergeBubbleRemoval(
  bubbles: readonly SpeechBubble[] | undefined,
  ...steps: Array<
    (
      value: readonly SpeechBubble[] | undefined,
    ) => SpeechBubble[] | undefined
  >
): SpeechBubble[] | undefined {
  let current: readonly SpeechBubble[] | undefined = bubbles;
  for (const step of steps) {
    current = step(current);
  }
  return current == null ? undefined : [...current];
}

export function removeSpeechBubbleAndDescendants(
  bubbles: readonly SpeechBubble[],
  bubbleId: ScheduleId,
): SpeechBubble[] | undefined {
  const drop = collectDescendantBubbleIds(bubbles, bubbleId);
  drop.add(bubbleId);
  const next = bubbles.filter((bubble) => !drop.has(bubble.id));
  return next.length > 0 ? next : undefined;
}