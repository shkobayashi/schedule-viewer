// 責務: 吹き出しの親子関係を辿り、付け替えや循環を判定する。

import type {
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

export function isChartSpeechBubbleTarget(
  target: SpeechBubble["target"],
): boolean {
  return (
    target.kind === "bar" ||
    target.kind === "milestone" ||
    target.kind === "predecessor" ||
    target.kind === "connection" ||
    target.kind === "bubble"
  );
}

export function rootChartSpeechBubbleTarget(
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
  if (!isChartSpeechBubbleTarget(current.target)) return null;
  return current.target;
}

/** 根まで辿った `target.kind` が `acceptRootKind` を満たす吹き出しだけ残す。 */
export function speechBubblesFollowingRoot(
  bubbles: readonly SpeechBubble[] | undefined,
  acceptRootKind: (kind: SpeechBubble["target"]["kind"]) => boolean,
): SpeechBubble[] {
  if (bubbles == null || bubbles.length === 0) return [];
  const byId = speechBubblesById(bubbles);
  const followsRoot = (bubble: SpeechBubble): boolean => {
    let current: SpeechBubble = bubble;
    const visited = new Set<ScheduleId>();
    while (current.target.kind === "bubble") {
      if (visited.has(current.id)) return false;
      visited.add(current.id);
      const parent = byId.get(current.target.id);
      if (parent == null) return false;
      current = parent;
    }
    return acceptRootKind(current.target.kind);
  };
  return bubbles.filter(followsRoot);
}

export function speechBubblesById(
  bubbles: readonly SpeechBubble[] | undefined,
): Map<ScheduleId, SpeechBubble> {
  const map = new Map<ScheduleId, SpeechBubble>();
  if (bubbles == null) return map;
  for (const bubble of bubbles) map.set(bubble.id, bubble);
  return map;
}

export function directChildrenOfBubble(
  bubbles: readonly SpeechBubble[] | undefined,
  parentId: ScheduleId,
): SpeechBubble[] {
  if (bubbles == null) return [];
  return bubbles.filter(
    (bubble) =>
      bubble.target.kind === "bubble" && bubble.target.id === parentId,
  );
}

export function collectDescendantBubbleIds(
  bubbles: readonly SpeechBubble[] | undefined,
  rootId: ScheduleId,
): Set<ScheduleId> {
  const ids = new Set<ScheduleId>();
  if (bubbles == null) return ids;
  const walk = (parentId: ScheduleId) => {
    for (const child of directChildrenOfBubble(bubbles, parentId)) {
      if (ids.has(child.id)) continue;
      ids.add(child.id);
      walk(child.id);
    }
  };
  walk(rootId);
  return ids;
}

/** 親バブルへ付け替えたとき、childId から newParentId へ辿って循環になるか。 */
export function bubbleRetargetWouldCycle(
  bubbles: readonly SpeechBubble[] | undefined,
  childId: ScheduleId,
  newParentId: ScheduleId,
): boolean {
  if (childId === newParentId) return true;
  const byId = speechBubblesById(bubbles);
  let current: ScheduleId | null = newParentId;
  const visited = new Set<ScheduleId>();
  while (current != null) {
    if (current === childId) return true;
    if (visited.has(current)) return true;
    visited.add(current);
    const node = byId.get(current);
    if (node == null || node.target.kind !== "bubble") return false;
    current = node.target.id;
  }
  return false;
}

export function resolveBubbleAnchorRowId(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
): ScheduleId | null {
  let current: SpeechBubble | undefined = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return null;
    visited.add(current.id);
    current = byId.get(current.target.id);
    if (current == null) return null;
  }
  return current.target.id;
}

export type BubbleAttachCycleIssue = {
  bubbleId: ScheduleId;
  message: string;
};

/** 吹き出し同士の target グラフに循環が無いか。 */
export function findBubbleTargetCycles(
  bubbles: readonly SpeechBubble[] | undefined,
): BubbleAttachCycleIssue | null {
  if (bubbles == null) return null;
  const byId = speechBubblesById(bubbles);
  for (const bubble of bubbles) {
    const visited = new Set<ScheduleId>();
    let current: SpeechBubble | undefined = bubble;
    while (current.target.kind === "bubble") {
      if (visited.has(current.id)) {
        return {
          bubbleId: bubble.id,
          message: "吹き出し同士の取付に循環があります",
        };
      }
      visited.add(current.id);
      const parent = byId.get(current.target.id);
      if (parent == null) break;
      current = parent;
    }
  }
  return null;
}
