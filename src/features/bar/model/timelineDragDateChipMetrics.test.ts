import { describe, expect, it } from "vitest";
import { timelineDragDateChipMetrics } from "./timelineDragDateChipMetrics";
import { LAYOUT_HEADER_HEIGHT } from "../../settings/model/layoutSizes";

describe("timelineDragDateChipMetrics", () => {
  // feature: EDIT-02
  // spec: EDIT-02-CHIP-DRAW
  it("scales chip typography with header height", () => {
    const atDefault = timelineDragDateChipMetrics(LAYOUT_HEADER_HEIGHT);
    expect(atDefault.dateFontSize).toBe(11);
    expect(atDefault.dateGap).toBe(4);
  });

  // feature: EDIT-02
  // spec: EDIT-02-CHIP-DRAW
  it("scales chip typography when header height is twice the layout header", () => {
    const doubled = timelineDragDateChipMetrics(LAYOUT_HEADER_HEIGHT * 2);
    expect(doubled.dateFontSize).toBe(22);
    expect(doubled.dateGap).toBe(8);
  });
});
