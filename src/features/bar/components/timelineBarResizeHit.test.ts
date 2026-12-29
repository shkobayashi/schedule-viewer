import { describe, expect, it, vi } from "vitest";
import {
  exclusiveResizeHit,
  swallowResizeClick,
} from "./timelineBarResizeHit";

function fakeHitContext() {
  return {
    beginPath: vi.fn(),
    rect: vi.fn(),
    closePath: vi.fn(),
    fillStrokeShape: vi.fn(),
  };
}

function fakeShape(width = 8) {
  return { width: () => width };
}

describe("timelineBarResizeHit", () => {
  // feature: EDIT-03
  // spec: EDIT-03-HIT
  it("draws the left exclusive hit rect at x -8 width 23", () => {
    const context = fakeHitContext();
    const shape = fakeShape();
    const hit = exclusiveResizeHit(16, 2.5, 1, 11);
    hit(context as never, shape as never);

    expect(context.rect).toHaveBeenCalledTimes(1);
    expect(context.rect).toHaveBeenCalledWith(-8, -2.5, 23, 16);
  });

  // feature: EDIT-03
  // spec: EDIT-03-HIT
  it("draws the right exclusive hit rect at x -7 width 23", () => {
    const context = fakeHitContext();
    const shape = fakeShape();
    const hit = exclusiveResizeHit(16, 2.5, -1, 11);
    hit(context as never, shape as never);

    expect(context.rect).toHaveBeenCalledTimes(1);
    expect(context.rect).toHaveBeenCalledWith(-7, -2.5, 23, 16);
  });

  // feature: EDIT-03
  // spec: EDIT-03-HIT
  it("sets cancelBubble true after swallowResizeClick", () => {
    const e = { cancelBubble: false };
    expect(e.cancelBubble).toBe(false);
    swallowResizeClick(e as never);
    expect(e.cancelBubble).toBe(true);
  });
});
