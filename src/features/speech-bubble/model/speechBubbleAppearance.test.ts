import { describe, expect, it } from "vitest";
import {
  parseSpeechBubbleColor,
  parseSpeechBubbleFontSize,
  speechBubbleChromeStyle,
  speechBubbleFontSizePx,
} from "./speechBubbleAppearance";
import type { SpeechBubble } from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function bubble(overrides?: Partial<SpeechBubble>): SpeechBubble {
  return {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    target: { kind: "row", id: TASK },
    attach: { side: "right", ratio: 0.5 },
    dx: 0,
    dy: 0,
    width: 80,
    text: "x",
    ...overrides,
  };
}

describe("speechBubbleAppearance", () => {
  // feature: EDIT-24
  it("parseSpeechBubbleFontSize_acceptsSmAndLgOnly", () => {
    expect(parseSpeechBubbleFontSize("sm")).toBe("sm");
    expect(parseSpeechBubbleFontSize("lg")).toBe("lg");
    expect(parseSpeechBubbleFontSize("md")).toBeNull();
    expect(parseSpeechBubbleFontSize(12)).toBeNull();
    expect(parseSpeechBubbleFontSize(null)).toBeNull();
  });

  // feature: EDIT-24
  it("speechBubbleFontSizePx_defaultsToMd", () => {
    expect(speechBubbleFontSizePx(bubble())).toBe(12);
    expect(speechBubbleFontSizePx(bubble({ fontSize: "sm" }))).toBe(10);
    expect(speechBubbleFontSizePx(bubble({ fontSize: "lg" }))).toBe(16);
  });

  // feature: EDIT-24
  it("parseSpeechBubbleColor_acceptsHexAndRejectsOther", () => {
    expect(parseSpeechBubbleColor("#ABC")).toBe("#aabbcc");
    expect(parseSpeechBubbleColor("#112233")).toBe("#112233");
    expect(parseSpeechBubbleColor("red")).toBeNull();
    expect(parseSpeechBubbleColor(12)).toBeNull();
  });

  // feature: EDIT-24
  it("speechBubbleChromeStyle_setsFillAndTextColorWhenPresent", () => {
    expect(
      speechBubbleChromeStyle(
        bubble({ fill: "#112233", textColor: "#aabbcc" }),
      ),
    ).toEqual({ backgroundColor: "#112233", color: "#aabbcc" });
    expect(speechBubbleChromeStyle(bubble())).toEqual({});
  });
});