import { describe, expect, it } from "vitest";
import { dragDateChipSize } from "./dragDateChipSize";

describe("dragDateChipSize", () => {
  // feature: EDIT-02
  it("sizes the date chip from the display font, not the timeline zoom", () => {
    const at11 = dragDateChipSize("12/31", 11, 4, 2);
    const at22 = dragDateChipSize("12/31", 22, 8, 4);
    expect(at22.width).toBeGreaterThan(at11.width * 1.5);
    expect(at22.height).toBeGreaterThan(at11.height);
  });

  it("counts code point 255 as half width and 256 as full width", () => {
    const half = dragDateChipSize("\u00ff", 10, 3, 2);
    const full = dragDateChipSize("\u0100", 10, 3, 2);
    expect(half.width).toBe(15);
    expect(full.width).toBe(19);
  });
});