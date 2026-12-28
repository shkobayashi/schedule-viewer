import { describe, expect, it } from "vitest";
import { finiteExcelPx } from "./exportSpeechBubble";

describe("exportSpeechBubble", () => {
  // feature: EXPORT-01, EDIT-24
  it("finiteExcelPx_nonFiniteBecomesZero", () => {
    expect(finiteExcelPx(Number.NaN)).toBe(0);
    expect(finiteExcelPx(Number.POSITIVE_INFINITY)).toBe(0);
    expect(finiteExcelPx(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(finiteExcelPx(12.4)).toBe(12);
    expect(finiteExcelPx(-132.6)).toBe(-133);
  });
});