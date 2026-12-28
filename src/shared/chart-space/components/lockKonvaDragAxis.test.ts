import { describe, expect, it } from "vitest";
import { lockKonvaDragAxis } from "./lockKonvaDragAxis";

describe("lockKonvaDragAxis", () => {
  // feature: EDIT-07
  it("keeps the node absolute y and uses the proposed x", () => {
    const node = {
      getAbsolutePosition: () => ({ x: 10, y: 80 }),
    };
    const result = lockKonvaDragAxis(node, { x: 50, y: 12 });
    expect(result).toEqual({ x: 50, y: 80 });
  });

  // feature: EDIT-07
  it("does not return a group-relative y as the absolute y", () => {
    const groupRelativeY = 13;
    const absoluteY = 80;
    const node = {
      getAbsolutePosition: () => ({ x: 0, y: absoluteY }),
    };
    const result = lockKonvaDragAxis(node, { x: 40, y: groupRelativeY });
    expect(result.y).toBe(80);
    expect(result.y).not.toBe(13);
  });

  // feature: EDIT-07
  it("does not keep the proposed absolute y when it differs from the node", () => {
    const node = {
      getAbsolutePosition: () => ({ x: 0, y: 80 }),
    };
    const result = lockKonvaDragAxis(node, { x: 30, y: 12 });
    expect(result.y).toBe(80);
  });
});