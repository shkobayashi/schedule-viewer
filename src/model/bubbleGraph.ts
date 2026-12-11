import {
  bubbleAttachPointOnBox,
  type BubbleBoxRect,
  type SidebarBubblePaintLayout,
} from "./bubbleLayout";
import type { BubbleAttach, ScheduleId, SpeechBubble, SpeechBubbleTarget } from "./types";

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

export type BubbleKeepReattachParams = {
  child: SpeechBubble;
  deletedTarget: SpeechBubbleTarget;
  deletedAttach: BubbleAttach;
  childBoxLeft: number;
  childBoxTop: number;
  newAnchorPoint: { x: number; y: number };
  scale: number;
};

export function targetAndAttachAfterDeleteKeep(
  deleted: SpeechBubble,
): { target: SpeechBubbleTarget; attach: BubbleAttach } {
  if (deleted.target.kind === "row") {
    return {
      target: deleted.target,
      attach: { side: "right", ratio: 0.5 },
    };
  }
  return {
    target: deleted.target,
    attach: { side: deleted.attach.side, ratio: deleted.attach.ratio },
  };
}

export function layoutAnchorPointForBubbleTarget(params: {
  bubble: SpeechBubble;
  parentLayout: SidebarBubblePaintLayout;
  parentCollapsed: boolean;
  scale: number;
}): { x: number; y: number } | null {
  if (params.parentCollapsed) return null;
  const parentBox: BubbleBoxRect = params.parentLayout.box;
  return bubbleAttachPointOnBox(parentBox, params.bubble.attach);
}