/** @vitest-environment jsdom */
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpeechBubblePointerTraceSettings } from "./SpeechBubblePointerTraceSettings";
import {
  getSpeechBubblePointerTraceEnabled,
  resetSpeechBubblePointerTraceForTests,
} from "../model/speechBubblePointerTrace";

describe("SpeechBubblePointerTraceSettings", () => {
  beforeEach(() => {
    resetSpeechBubblePointerTraceForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("pointer trace settings checkbox starts off", async () => {
    const user = userEvent.setup();
    render(<SpeechBubblePointerTraceSettings />);

    const checkbox = screen.getByRole("checkbox", {
      name: "ポインター操作を記録する",
    });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    expect(getSpeechBubblePointerTraceEnabled()).toBe(true);
    expect(checkbox).toBeChecked();
  });

  it("pointer trace settings and recording stay off in production builds", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("MODE", "production");
    vi.resetModules();

    const { SpeechBubblePointerTraceSettings: ProdSettings } = await import(
      "./SpeechBubblePointerTraceSettings"
    );
    const trace = await import("../model/speechBubblePointerTrace");
    const { useSpeechBubblePointerTrace } = await import(
      "../hooks/useSpeechBubblePointerTrace"
    );

    trace.resetSpeechBubblePointerTraceForTests();

    expect(trace.isSpeechBubblePointerTraceDevBuild()).toBe(false);

    const { queryByRole } = render(<ProdSettings />);
    expect(
      queryByRole("checkbox", { name: "ポインター操作を記録する" }),
    ).toBeNull();
    expect(queryByRole("button", { name: "記録をファイルに保存" })).toBeNull();
    expect(queryByRole("button", { name: "記録をコピー" })).toBeNull();

    trace.setSpeechBubblePointerTraceEnabled(true);
    expect(trace.getSpeechBubblePointerTraceEnabled()).toBe(false);

    trace.appendSpeechBubblePointerTraceEntry({
      timestamp: 1,
      type: "pointerdown",
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      buttons: 1,
      clientX: 10,
      clientY: 20,
      hitPart: "body",
      bubbleId: "bubble-1",
      targetKind: "sidebar",
      pointerCapture: false,
      shiftKey: false,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      gestureBefore: "idle",
      gestureAfter: "idle",
    });
    expect(trace.getSpeechBubblePointerTraceEntries()).toEqual([]);

    trace.noteSpeechBubblePointerGesture("press", null, "bubble-1", "body");
    expect(trace.getSpeechBubblePointerTraceEntries()).toEqual([]);
    expect(trace.getSpeechBubblePointerTraceGesturePhase()).toBe("idle");

    trace.setSpeechBubblePointerTraceEnabled(true);
    renderHook(() => useSpeechBubblePointerTrace(2));
    await act(async () => {
      window.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          pointerId: 2,
          button: 0,
          buttons: 1,
          clientX: 0,
          clientY: 0,
        }),
      );
    });
    expect(trace.isSpeechBubblePointerTraceListening()).toBe(false);
    expect(trace.getSpeechBubblePointerTraceEntries()).toEqual([]);
  });
});