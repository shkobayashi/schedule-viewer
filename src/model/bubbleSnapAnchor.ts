import { bubbleRetargetWouldCycle } from "./bubbleGraph";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
  SpeechBubbleTarget,
} from "./types";

export type BubbleSnapAnchor = {
  key: string;
  x: number;
  y: number;
  target: SpeechBubbleTarget;
  attach: BubbleAttach;
  dataset: Record<string, string>;
  matches: (bubble: SpeechBubble) => boolean;
  cycleBubbleId: ScheduleId | null;
};

export type SpeechBubbleAddOffer = {
  target: SpeechBubbleTarget;
  attach: BubbleAttach;
};

export function snapAnchorDistance(
  pointer: { x: number; y: number },
  anchor: BubbleSnapAnchor,
  rowCandidateYOffset = 0,
): number {
  const y =
    anchor.target.kind === "row"
      ? anchor.y + rowCandidateYOffset
      : anchor.y;
  return Math.hypot(pointer.x - anchor.x, pointer.y - y);
}

export function isBubbleSnapAnchorUncommittable(
  anchor: BubbleSnapAnchor,
  dragging: SpeechBubble,
  bubbles: readonly SpeechBubble[],
): boolean {
  if (anchor.cycleBubbleId == null) return false;
  if (anchor.cycleBubbleId === dragging.id) return true;
  return bubbleRetargetWouldCycle(bubbles, dragging.id, anchor.cycleBubbleId);
}

export function nearestSnapAnchor(
  pointer: { x: number; y: number },
  anchors: readonly BubbleSnapAnchor[],
  radius: number,
  rowCandidateYOffset = 0,
): BubbleSnapAnchor | null {
  let best: BubbleSnapAnchor | null = null;
  let bestDistance = radius;
  for (const anchor of anchors) {
    const distance = snapAnchorDistance(pointer, anchor, rowCandidateYOffset);
    if (distance > radius) continue;
    if (best == null || distance < bestDistance) {
      best = anchor;
      bestDistance = distance;
    }
  }
  return best;
}