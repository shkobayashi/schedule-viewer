import { describe, expect, it } from "vitest";
import { snapAnchorDistance, type BubbleSnapAnchor } from "./bubbleSnapAnchor";

describe("bubbleSnapAnchor", () => {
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
});