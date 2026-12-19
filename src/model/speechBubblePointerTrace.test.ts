import { describe, expect, it } from "vitest";
import {
  appendSpeechBubblePointerTraceEntry,
  buildSpeechBubblePointerTraceExport,
  getSpeechBubblePointerTraceEntries,
  resetSpeechBubblePointerTraceForTests,
  setSpeechBubblePointerTraceEnabled,
  type SpeechBubblePointerTraceEntry,
} from "./speechBubblePointerTrace";

function emptyEntry(type: string): SpeechBubblePointerTraceEntry {
  return {
    timestamp: 0,
    type,
    pointerId: null,
    pointerType: null,
    button: null,
    buttons: null,
    clientX: null,
    clientY: null,
    hitPart: null,
    bubbleId: null,
    targetKind: null,
    pointerCapture: false,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    gestureBefore: "idle",
    gestureAfter: "idle",
  };
}

describe("speechBubblePointerTrace", () => {
  it("pointer trace ring keeps the newest 500 entries", () => {
    resetSpeechBubblePointerTraceForTests();
    setSpeechBubblePointerTraceEnabled(true);

    for (let i = 0; i <= 500; i += 1) {
      appendSpeechBubblePointerTraceEntry(emptyEntry(`n${i}`));
    }

    const list = getSpeechBubblePointerTraceEntries();
    expect(list).toHaveLength(500);
    expect(list[0]?.type).toBe("n1");
    expect(list[499]?.type).toBe("n500");

    setSpeechBubblePointerTraceEnabled(false);
    appendSpeechBubblePointerTraceEntry(emptyEntry("extra"));
    expect(getSpeechBubblePointerTraceEntries()).toHaveLength(500);
  });

  it("pointer trace export includes app version os platform and uiScale", () => {
    const exported = buildSpeechBubblePointerTraceExport({
      appVersion: "2.1.0",
      os: "macOS",
      platform: "MacIntel",
      uiScale: 2,
      entries: [],
    });
    expect(exported).toEqual({
      appVersion: "2.1.0",
      os: "macOS",
      platform: "MacIntel",
      uiScale: 2,
      entries: [],
    });
  });
});