import { describe, expect, it } from "vitest";
import { connectionArcLabelFontSize } from "./connectionArcLabelFontSize";

describe("connectionArcLabelFontSize", () => {
  // feature: VIEW-04
  it("scales with bar height and keeps a readable minimum", () => {
    expect(connectionArcLabelFontSize(20)).toBe(11);
    expect(connectionArcLabelFontSize(8)).toBe(10);
  });
});
