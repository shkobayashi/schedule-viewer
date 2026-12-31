import { describe, expect, it } from "vitest";
import {
  isBubbleSnapAnchorUncommittable,
  nearestSnapAnchor,
  snapAnchorDistance,
  type BubbleSnapAnchor,
} from "./bubbleSnapAnchor";
import type { SpeechBubble } from "../../../core/schedule/types";

describe("bubbleSnapAnchor", () => {
  // feature: EDIT-24
  it("snapAnchorDistance_addsOffsetWithoutReadingTargetKind", () => {
    const anchor: BubbleSnapAnchor = {
      x: 0,
      y: 10,
      target: { kind: "bar", id: "task-b" },
      attach: { side: "right", ratio: 0.5 },
      key: "bar-task-b-right",
      cycleBubbleId: null,
      matches: () => false,
      dataset: {
        "data-retarget-bar-id": "task-b",
        "data-retarget-side": "right",
      },
    };
    expect(snapAnchorDistance({ x: 0, y: 10 }, anchor, 7)).toBe(7);
  });

  function minimalAnchor(
    overrides: Partial<BubbleSnapAnchor>,
  ): BubbleSnapAnchor {
    return {
      x: 0,
      y: 0,
      target: { kind: "bar", id: "task-b" },
      attach: { side: "right", ratio: 0.5 },
      key: "k",
      cycleBubbleId: null,
      matches: () => false,
      dataset: {},
      ...overrides,
    };
  }

  // feature: EDIT-24
  it("nearestSnapAnchor_picksClosestWithinRadius", () => {
    const anchors = [
      minimalAnchor({ x: 0, y: 0, key: "far" }),
      minimalAnchor({ x: 10, y: 0, key: "near" }),
    ];
    expect(nearestSnapAnchor({ x: 9, y: 0 }, anchors, 100)).toBe(anchors[1]);
  });

  // feature: EDIT-24
  it("nearestSnapAnchor_returnsNullOutsideRadius", () => {
    const anchors = [
      minimalAnchor({ x: 100, y: 0 }),
      minimalAnchor({ x: 200, y: 0 }),
    ];
    expect(nearestSnapAnchor({ x: 0, y: 0 }, anchors, 50)).toBeNull();
  });

  // feature: EDIT-24
  it("isBubbleSnapAnchorUncommittable_trueForSelfAndCycle", () => {
    const dragging: SpeechBubble = {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      target: { kind: "bar", id: "task-a" },
      attach: { side: "right", ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 80,
      text: "x",
    };
    expect(
      isBubbleSnapAnchorUncommittable(
        minimalAnchor({ cycleBubbleId: dragging.id }),
        dragging,
        [],
      ),
    ).toBe(true);
    expect(
      isBubbleSnapAnchorUncommittable(
        minimalAnchor({ cycleBubbleId: null }),
        dragging,
        [],
      ),
    ).toBe(false);
    const child: SpeechBubble = {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      target: { kind: "bubble", id: dragging.id },
      attach: { side: "right", ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 80,
      text: "child",
    };
    expect(
      isBubbleSnapAnchorUncommittable(
        minimalAnchor({ cycleBubbleId: child.id }),
        dragging,
        [dragging, child],
      ),
    ).toBe(true);
  });
});