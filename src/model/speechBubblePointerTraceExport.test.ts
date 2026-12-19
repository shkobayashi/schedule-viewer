import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: vi.fn(() => true),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: vi.fn(async () => "9.9.9"),
}));

import { invoke } from "@tauri-apps/api/core";
import {
  copySpeechBubblePointerTrace,
  saveSpeechBubblePointerTraceFile,
} from "./speechBubblePointerTraceExport";
import {
  resetSpeechBubblePointerTraceForTests,
  setSpeechBubblePointerTraceUiScale,
} from "./speechBubblePointerTrace";

describe("speechBubblePointerTraceExport", () => {
  beforeEach(() => {
    resetSpeechBubblePointerTraceForTests();
    vi.mocked(invoke).mockReset();
    vi.mocked(invoke).mockResolvedValue("/tmp/speech-bubble-pointer-trace.json");
  });

  it("pointer trace save and clipboard send app version os platform and uiScale", async () => {
    setSpeechBubblePointerTraceUiScale(2);
    const writeText = vi.fn(async (text: string) => text);
    vi.stubGlobal("navigator", {
      platform: "MacIntel",
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
      clipboard: { writeText },
    });

    await saveSpeechBubblePointerTraceFile();

    expect(invoke).toHaveBeenCalledWith("save_colors_json", {
      contents: expect.any(String),
      suggestedName: "speech-bubble-pointer-trace",
    });
    const saveArgs: unknown = vi.mocked(invoke).mock.calls[0]?.[1];
    if (
      saveArgs == null ||
      typeof saveArgs !== "object" ||
      Array.isArray(saveArgs) ||
      saveArgs instanceof ArrayBuffer ||
      ArrayBuffer.isView(saveArgs)
    ) {
      throw new Error("save args missing");
    }
    const saveRecord = saveArgs as unknown as Record<string, unknown>;
    const saved = JSON.parse(String(saveRecord.contents));
    expect(saved).toEqual({
      appVersion: "9.9.9",
      os: "macOS",
      platform: "MacIntel",
      uiScale: 2,
      entries: [],
    });
    expect(saveRecord.suggestedName).toBe("speech-bubble-pointer-trace");

    await copySpeechBubblePointerTrace();

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0]?.[0];
    if (copiedText == null) {
      throw new Error("clipboard empty");
    }
    const copied = JSON.parse(copiedText);
    expect(copied).toEqual({
      appVersion: "9.9.9",
      os: "macOS",
      platform: "MacIntel",
      uiScale: 2,
      entries: [],
    });
    expect(copied.uiScale).toBe(2);
  });
});