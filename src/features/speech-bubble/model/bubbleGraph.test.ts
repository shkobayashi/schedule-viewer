import { describe, expect, it } from "vitest";
import {
  bubbleRetargetWouldCycle,
  collectDescendantBubbleIds,
  findBubbleTargetCycles,
} from "./bubbleGraph";
import type {
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PARENT = "b1000001-0000-4000-8000-000000000001";
const CHILD = "b1000002-0000-4000-8000-000000000002";
const GRANDCHILD = "b1000003-0000-4000-8000-000000000003";
const BUBBLE_A = "b1000004-0000-4000-8000-000000000004";
const BUBBLE_B = "b1000005-0000-4000-8000-000000000005";
const UNRELATED = "b1000006-0000-4000-8000-000000000006";

function speechBubble(
  id: ScheduleId,
  target: SpeechBubble["target"],
): SpeechBubble {
  return {
    id,
    target,
    attach: { side: "right", ratio: 0.5 },
    dx: 0,
    dy: 0,
    width: 80,
    text: "x",
  };
}

describe("bubbleGraph", () => {
  // feature: EDIT-24
  it("bubbleRetargetWouldCycle_trueForSelfAndDescendant", () => {
    const nested = [
      speechBubble(PARENT, { kind: "bar", id: TASK }),
      speechBubble(CHILD, { kind: "bubble", id: PARENT }),
    ];
    expect(bubbleRetargetWouldCycle(nested, PARENT, PARENT)).toBe(true);
    expect(bubbleRetargetWouldCycle(nested, PARENT, CHILD)).toBe(true);
    expect(bubbleRetargetWouldCycle(nested, UNRELATED, PARENT)).toBe(false);
  });

  // feature: EDIT-24
  it("findBubbleTargetCycles_detectsTwoBubbleLoop", () => {
    const cyclic = [
      speechBubble(BUBBLE_A, { kind: "bubble", id: BUBBLE_B }),
      speechBubble(BUBBLE_B, { kind: "bubble", id: BUBBLE_A }),
    ];
    expect(findBubbleTargetCycles(cyclic)?.message).toBe(
      "吹き出し同士の取付に循環があります",
    );
    const acyclic = [
      speechBubble(PARENT, { kind: "bar", id: TASK }),
      speechBubble(CHILD, { kind: "bubble", id: PARENT }),
    ];
    expect(findBubbleTargetCycles(acyclic)).toBeNull();
  });

  // feature: EDIT-24
  it("collectDescendantBubbleIds_includesNestedChildren", () => {
    const bubbles = [
      speechBubble(PARENT, { kind: "bar", id: TASK }),
      speechBubble(CHILD, { kind: "bubble", id: PARENT }),
      speechBubble(GRANDCHILD, { kind: "bubble", id: CHILD }),
    ];
    expect(collectDescendantBubbleIds(bubbles, PARENT)).toEqual(
      new Set([CHILD, GRANDCHILD]),
    );
  });
});