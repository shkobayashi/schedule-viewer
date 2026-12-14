import { describe, expect, it } from "vitest";
import {
  bubbleBorderWidthCss,
  bubbleBorderWidths,
  parseBubbleBorderWidth,
} from "./bubbleBorderWidth";

describe("bubbleBorderWidth", () => {
  it("parseBubbleBorderWidth_defaultsToNormal", () => {
    expect(parseBubbleBorderWidth(null)).toBe("normal");
    expect(parseBubbleBorderWidth("")).toBe("normal");
    expect(parseBubbleBorderWidth("wide")).toBe("normal");
  });

  it("parseBubbleBorderWidth_acceptsThinAndThick", () => {
    expect(parseBubbleBorderWidth("thin")).toBe("thin");
    expect(parseBubbleBorderWidth("thick")).toBe("thick");
  });

  it("bubbleBorderWidths_normalIgnoresUiScale", () => {
    expect(bubbleBorderWidths("normal", 1)).toEqual({ boxPx: 1, tailPx: 1.5 });
    expect(bubbleBorderWidths("normal", 2)).toEqual({ boxPx: 1, tailPx: 1.5 });
  });

  it("bubbleBorderWidths_thinAndThickScaleWithUiScale", () => {
    expect(bubbleBorderWidths("thin", 2)).toEqual({ boxPx: 2, tailPx: 2 });
    expect(bubbleBorderWidths("thick", 2)).toEqual({ boxPx: 5, tailPx: 5 });
  });

  it("bubbleBorderWidthCss_formatsPixels", () => {
    expect(bubbleBorderWidthCss("normal", 1)).toEqual({
      borderWidth: "1px",
      strokeWidth: "1.5px",
    });
    expect(bubbleBorderWidthCss("thick", 1)).toEqual({
      borderWidth: "2.5px",
      strokeWidth: "2.5px",
    });
  });
});