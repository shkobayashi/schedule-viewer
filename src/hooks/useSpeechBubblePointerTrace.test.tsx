/** @vitest-environment jsdom */
import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSpeechBubblePointerTraceEntries,
  isSpeechBubblePointerTraceListening,
  resetSpeechBubblePointerTraceForTests,
  setSpeechBubblePointerTraceEnabled,
} from "../model/speechBubblePointerTrace";
import { useSpeechBubbleSelectionGesture } from "./useSpeechBubbleSelectionGesture";
import { useSpeechBubblePointerTrace } from "./useSpeechBubblePointerTrace";

function TraceSelectionHarness() {
  useSpeechBubblePointerTrace(2);
  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode: false,
    selectedBubbleIds: [],
    selectedTaskIds: [],
    commandKey: false,
    setSelectedBubbleIds: () => undefined,
    clearTaskSelection: () => undefined,
  });
  return (
    <div className="sidebar-bubble" data-bubble-id="bubble-1">
      <div
        className="sidebar-bubble-body"
        data-bubble-id="bubble-1"
        onPointerDown={(event) =>
          selectionGesture.captureOnPointerDown(
            event,
            "bubble-1",
            "body",
            false,
          )
        }
      />
    </div>
  );
}

describe("useSpeechBubblePointerTrace", () => {
  beforeEach(() => {
    resetSpeechBubblePointerTraceForTests();
    document.body.innerHTML = "";
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("pointer trace stays empty and adds no listeners while off", () => {
    const windowAdd = vi.spyOn(window, "addEventListener");
    const documentAdd = vi.spyOn(document, "addEventListener");
    const pointerdownBefore = windowAdd.mock.calls.filter(
      (call) => call[0] === "pointerdown",
    ).length;

    const { unmount } = renderHook(() => useSpeechBubblePointerTrace(2));

    const pointerdownAfter = windowAdd.mock.calls.filter(
      (call) => call[0] === "pointerdown",
    ).length;
    expect(pointerdownAfter - pointerdownBefore).toBe(0);
    expect(isSpeechBubblePointerTraceListening()).toBe(false);

    const body = document.createElement("div");
    body.className = "sidebar-bubble-body";
    body.setAttribute("data-bubble-id", "bubble-1");
    document.body.appendChild(body);

    act(() => {
      body.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          pointerId: 1,
          button: 0,
          buttons: 1,
          clientX: 10,
          clientY: 10,
        }),
      );
    });

    expect(getSpeechBubblePointerTraceEntries()).toHaveLength(0);

    unmount();
    windowAdd.mockRestore();
    documentAdd.mockRestore();
  });

  it("pointer trace records a mounted pointer sequence in order while on", () => {
    setSpeechBubblePointerTraceEnabled(true);

    const { unmount } = renderHook(() => useSpeechBubblePointerTrace(2));
    expect(isSpeechBubblePointerTraceListening()).toBe(true);

    const host = document.createElement("div");
    host.className = "sidebar-bubble";
    host.setAttribute("data-bubble-id", "bubble-1");
    const bubbleBody = document.createElement("div");
    bubbleBody.className = "sidebar-bubble-body";
    bubbleBody.setAttribute("data-bubble-id", "bubble-1");
    host.appendChild(bubbleBody);
    document.body.appendChild(host);

    act(() => {
      document.body.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 3,
          buttons: 0,
          clientX: 1,
          clientY: 1,
        }),
      );
    });
    expect(getSpeechBubblePointerTraceEntries()).toHaveLength(0);

    const pointerInit = {
      bubbles: true,
      pointerId: 3,
      pointerType: "mouse",
      button: 0,
      buttons: 1,
      clientX: 40,
      clientY: 50,
      shiftKey: false,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
    };

    act(() => {
      bubbleBody.dispatchEvent(new PointerEvent("pointerdown", pointerInit));
    });

    act(() => {
      bubbleBody.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 3,
          buttons: 1,
          clientX: 41,
          clientY: 50,
        }),
      );
    });

    act(() => {
      bubbleBody.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          pointerId: 3,
          button: 0,
          buttons: 0,
          clientX: 41,
          clientY: 50,
        }),
      );
    });

    act(() => {
      bubbleBody.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          button: 0,
          clientX: 41,
          clientY: 50,
        }),
      );
      bubbleBody.dispatchEvent(
        new MouseEvent("dblclick", {
          bubbles: true,
          button: 0,
          clientX: 41,
          clientY: 50,
        }),
      );
      bubbleBody.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          button: 2,
          clientX: 41,
          clientY: 50,
        }),
      );
    });

    act(() => {
      bubbleBody.dispatchEvent(
        new PointerEvent("gotpointercapture", {
          bubbles: true,
          pointerId: 3,
        }),
      );
      bubbleBody.dispatchEvent(
        new PointerEvent("lostpointercapture", {
          bubbles: true,
          pointerId: 3,
        }),
      );
      bubbleBody.dispatchEvent(
        new PointerEvent("pointercancel", {
          bubbles: true,
          pointerId: 3,
        }),
      );
    });

    act(() => {
      window.dispatchEvent(new Event("blur"));
      document.dispatchEvent(new Event("visibilitychange"));
    });

    const entries = getSpeechBubblePointerTraceEntries();
    expect(entries.map((entry) => entry.type)).toEqual([
      "pointerdown",
      "pointermove",
      "pointerup",
      "click",
      "dblclick",
      "contextmenu",
      "gotpointercapture",
      "lostpointercapture",
      "pointercancel",
      "blur",
      "visibilitychange",
    ]);

    expect(entries[0]).toEqual(
      expect.objectContaining({
        pointerId: 3,
        pointerType: "mouse",
        button: 0,
        buttons: 1,
        clientX: 40,
        clientY: 50,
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
      }),
    );

    expect(entries[6]?.pointerCapture).toBe(true);
    expect(entries[7]?.pointerCapture).toBe(false);

    expect(entries[9]?.pointerId).toBeNull();
    expect(entries[9]?.clientX).toBeNull();
    expect(entries[10]?.pointerId).toBeNull();
    expect(entries[10]?.clientX).toBeNull();

    unmount();
    expect(isSpeechBubblePointerTraceListening()).toBe(false);
  });

  it("pointer trace records press and selection apply in order", () => {
    resetSpeechBubblePointerTraceForTests();
    setSpeechBubblePointerTraceEnabled(true);

    render(<TraceSelectionHarness />);

    const bubbleBody = document.querySelector(
      ".sidebar-bubble-body[data-bubble-id='bubble-1']",
    );
    expect(bubbleBody).not.toBeNull();

    fireEvent.pointerDown(bubbleBody!, {
      pointerId: 7,
      button: 0,
      buttons: 1,
      clientX: 40,
      clientY: 50,
      pointerType: "mouse",
    });
    fireEvent.pointerMove(bubbleBody!, {
      pointerId: 7,
      buttons: 1,
      clientX: 41,
      clientY: 50,
    });
    fireEvent.pointerUp(bubbleBody!, {
      pointerId: 7,
      button: 0,
      buttons: 0,
      clientX: 41,
      clientY: 50,
    });

    const entries = getSpeechBubblePointerTraceEntries();
    expect(entries.map((entry) => entry.type)).toEqual([
      "pointerdown",
      "press",
      "pointermove",
      "pointerup",
      "selection-apply",
    ]);

    expect(entries[0]).toEqual(
      expect.objectContaining({
        gestureBefore: "idle",
        gestureAfter: "idle",
        clientX: 40,
        hitPart: "body",
        bubbleId: "bubble-1",
      }),
    );

    expect(entries[1]).toEqual(
      expect.objectContaining({
        gestureBefore: "idle",
        gestureAfter: "press",
        hitPart: "body",
        bubbleId: "bubble-1",
      }),
    );

    expect(entries[3]).toEqual(
      expect.objectContaining({
        gestureBefore: "press",
        gestureAfter: "press",
      }),
    );

    expect(entries[4]).toEqual(
      expect.objectContaining({
        gestureBefore: "press",
        gestureAfter: "idle",
        bubbleId: "bubble-1",
        hitPart: "body",
      }),
    );
  });
});