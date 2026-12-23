import { describe, expect, it } from "vitest";
import { previewMilestoneDateForDrag } from "./milestoneDragDate";

describe("previewMilestoneDateForDrag", () => {
  it("previewMilestoneDateForDrag_roundsDeltaPxToDropDate", () => {
    const pxPerDay = 22;
    const originX = 100;
    const currentX = originX + pxPerDay * 1.6;
    const preview = previewMilestoneDateForDrag({
      originDateIso: "2026-04-03",
      originX,
      currentX,
      pxPerDay,
    });
    expect(preview.dateLabel).toBe("4/5");
    expect(preview.dateIso).toBe("2026-04-05");
  });

  it("previewMilestoneDateForDrag_movesDateBackwardWhenDraggedLeft", () => {
    const pxPerDay = 22;
    const originX = 200;
    const currentX = originX - pxPerDay * 3;
    const preview = previewMilestoneDateForDrag({
      originDateIso: "2026-04-10",
      originX,
      currentX,
      pxPerDay,
    });
    expect(preview.dateLabel).toBe("4/7");
    expect(preview.dateIso).toBe("2026-04-07");
  });
});