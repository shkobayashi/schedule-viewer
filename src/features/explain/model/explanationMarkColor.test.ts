import { describe, expect, it } from "vitest";
import {
  explanationMarkHaloStroke,
  explanationMarkRelativeLuminance,
  explanationMarkRingDashStyle,
  parseExplanationMarkColor,
} from "./explanationMarkColor";

describe("parseExplanationMarkColor", () => {
  // feature: VIEW-16, MCP-01
  it("parseExplanationMarkColor_normalizesRgbAndRrggbb", () => {
    expect(parseExplanationMarkColor("#abc")).toBe("#aabbcc");
    expect(parseExplanationMarkColor("#ABC")).toBe("#aabbcc");
    expect(parseExplanationMarkColor("#2563eb")).toBe("#2563eb");
  });

  // feature: VIEW-16, MCP-01
  it("parseExplanationMarkColor_rejectsLeadingOrTrailingWhitespace", () => {
    expect(parseExplanationMarkColor("  #f00  ")).toBe(null);
    expect(parseExplanationMarkColor(" #abc")).toBe(null);
  });

  // feature: VIEW-16, MCP-01
  it("parseExplanationMarkColor_rejectsNonHex", () => {
    expect(parseExplanationMarkColor("blue")).toBe(null);
    expect(parseExplanationMarkColor("#rgba")).toBe(null);
    expect(parseExplanationMarkColor("rgb(1,2,3)")).toBe(null);
    expect(parseExplanationMarkColor("#gggggg")).toBe(null);
    expect(parseExplanationMarkColor("")).toBe(null);
    expect(parseExplanationMarkColor(1)).toBe(null);
  });

  // feature: VIEW-16, MCP-01
  it("returns null when color is omitted and the normalized hex when it is set", () => {
    expect(parseExplanationMarkColor(undefined)).toBe(null);
    expect(parseExplanationMarkColor("#0a0")).toBe("#00aa00");
  });
});

describe("explanationMarkRingDashStyle", () => {
  // feature: VIEW-16, MCP-01
  it("explanationMarkRingDashStyle_askStaysDashedWithCustomColor", () => {
    expect(explanationMarkRingDashStyle("ask")).toEqual({
      outlineStyle: "dashed",
      konvaDash: [4, 3],
    });
    expect(explanationMarkRingDashStyle("change")).toEqual({
      outlineStyle: "solid",
    });
  });
});

describe("explanationMarkHaloStroke", () => {
  // feature: VIEW-16, MCP-01
  it("explanationMarkHaloStroke_picksContrastingHalo", () => {
    expect(explanationMarkHaloStroke("#2563eb")).toBe("#ffffff");
    expect(explanationMarkHaloStroke("#facc15")).toBe("#000000");
    expect(
      explanationMarkRelativeLuminance("#2563eb") <
        explanationMarkRelativeLuminance("#facc15"),
    ).toBe(true);
    expect(explanationMarkHaloStroke("#000000")).toBe("#ffffff");
    expect(explanationMarkHaloStroke("#ffffff")).toBe("#000000");
    expect(explanationMarkRelativeLuminance("#000000")).toBe(0);
    expect(explanationMarkRelativeLuminance("#ffffff")).toBe(1);
  });
});
