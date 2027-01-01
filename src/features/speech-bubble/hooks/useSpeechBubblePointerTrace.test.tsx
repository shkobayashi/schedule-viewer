/** @vitest-environment jsdom */
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { BUBBLE_MOVE_THRESHOLD_PX } from "../model/speechBubbleGesture";
import {
  getSpeechBubblePointerTraceEntries,
  isSpeechBubblePointerTraceListening,
  resetSpeechBubblePointerTraceForTests,
  setSpeechBubblePointerTraceEnabled,
} from "../model/speechBubblePointerTrace";
import type { ScheduleDocument } from "../../../core/schedule/types";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
  mountApp,
} from "../../../test-support/appDomMount";
import {
  installDomFlowPrereqs,
  seedRegressionCatalogs,
  TASK_DESIGN,
} from "../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test-support/searchErrorKeysFixtures";
import { useSpeechBubbleSelectionGesture } from "./useSpeechBubbleSelectionGesture";
import { useSpeechBubblePointerTrace } from "./useSpeechBubblePointerTrace";

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Empty = () => null;
  return {
    Stage: Pass,
    Layer: Pass,
    Group: Pass,
    Rect: Empty,
    Line: Empty,
    Text: Empty,
    Arrow: Empty,
    RegularPolygon: Empty,
    Shape: Empty,
  };
});

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn(async () => null),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(),
}));

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    setFocus: vi.fn(),
    close: vi.fn(),
    onCloseRequested: () => Promise.resolve(() => undefined),
    onFocusChanged: () => Promise.resolve(() => undefined),
    onDragDropEvent: () => Promise.resolve(() => undefined),
    setTitle: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.12.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => undefined),
}));

function smokeScheduleJsonWithExistingBubble(): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.bubbles = [
    {
      id: "f1000001-0000-4000-8000-000000000099",
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: -40,
      width: 160,
      text: "既存の吹き出し",
    },
  ];
  return JSON.stringify(doc);
}

function bubbleByText(text: string): HTMLElement {
  for (const node of document.querySelectorAll(".sidebar-bubble")) {
    if (!(node instanceof HTMLElement)) continue;
    if (within(node).queryByText(text)) return node;
  }
  throw new Error(`bubble not found: ${text}`);
}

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

  it("pointer trace keeps the opening pointerdown press and drag-start across a long unselected drag", async () => {
    localStorage.clear();
    installDomFlowPrereqs();
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => undefined;
    }
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();

    await mountApp(
      {
        path: "/tmp/pointer-trace-long-drag.json",
        contents: smokeScheduleJsonWithExistingBubble(),
      },
      invoke,
    );
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    setSpeechBubblePointerTraceEnabled(true);
    await waitFor(() => {
      expect(isSpeechBubblePointerTraceListening()).toBe(true);
    });

    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) {
      throw new Error("sidebar bubble body missing");
    }

    const pointerId = 11;
    const startX = 80;
    const startY = 80;

    fireEvent.pointerDown(body, {
      bubbles: true,
      pointerId,
      button: 0,
      buttons: 1,
      clientX: startX,
      clientY: startY,
      pointerType: "mouse",
    });

    for (let step = 1; step <= 501; step += 1) {
      fireEvent.pointerMove(body, {
        bubbles: true,
        pointerId,
        buttons: 1,
        clientX: startX + step,
        clientY: startY,
      });
    }

    const moveDistance = 501;
    expect(moveDistance).toBeGreaterThan(BUBBLE_MOVE_THRESHOLD_PX * 3);

    const entries = getSpeechBubblePointerTraceEntries();
    expect(entries[0]?.type).toBe("pointerdown");

    const pressIndex = entries.findIndex((entry) => entry.type === "press");
    const dragStartIndex = entries.findIndex(
      (entry) => entry.type === "drag-start",
    );
    expect(pressIndex).toBeGreaterThanOrEqual(0);
    expect(dragStartIndex).toBeGreaterThanOrEqual(0);
    expect(pressIndex).toBeLessThan(dragStartIndex);

    expect(
      entries.filter((entry) => entry.type === "selection-apply"),
    ).toHaveLength(1);

    cleanup();
  }, 30000);
});