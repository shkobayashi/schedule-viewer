/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as speechBubbleSelection from "../model/speechBubbleSelection";
import { useSpeechBubbleSelectionGesture } from "./useSpeechBubbleSelectionGesture";

function renderSelectionGesture() {
  const setSelectedBubbleIds = vi.fn();
  const clearTaskSelection = vi.fn();
  const selectBubbleIds: string[] = [];
  const { result } = renderHook(() =>
    useSpeechBubbleSelectionGesture({
      linkMode: false,
      selectedBubbleIds: selectBubbleIds,
      selectedTaskIds: [],
      commandKey: false,
      setSelectedBubbleIds: (ids) => {
        setSelectedBubbleIds(ids);
        selectBubbleIds.length = 0;
        selectBubbleIds.push(...ids);
      },
      clearTaskSelection,
    }),
  );
  return { result, setSelectedBubbleIds, clearTaskSelection };
}

describe("useSpeechBubbleSelectionGesture", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("pointerup modifiers reach speechBubbleSelectionAction when they differ from pointerdown", () => {
    const selectionActionSpy = vi.spyOn(
      speechBubbleSelection,
      "speechBubbleSelectionAction",
    );
    const { result } = renderSelectionGesture();

    act(() => {
      result.current.captureOnPointerDown(
        {
          button: 0,
          pointerId: 1,
          clientX: 10,
          clientY: 10,
          shiftKey: true,
          ctrlKey: false,
          metaKey: false,
        },
        "bubble-1",
        "body",
        false,
      );
    });

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointerup", {
          pointerId: 1,
          clientX: 10,
          clientY: 10,
          shiftKey: false,
          ctrlKey: true,
          metaKey: false,
          bubbles: true,
        }),
      );
    });

    const upCall = selectionActionSpy.mock.calls.find(
      (call) => call[0].phase === "up",
    );
    expect(upCall).toBeDefined();
    expect(upCall![0].modifiers).toEqual({
      shift: false,
      ctrl: true,
      meta: false,
    });
  });

  it("pointermove modifiers reach speechBubbleSelectionAction when they differ from pointerdown", () => {
    const selectionActionSpy = vi.spyOn(
      speechBubbleSelection,
      "speechBubbleSelectionAction",
    );
    const { result } = renderSelectionGesture();

    act(() => {
      result.current.captureOnPointerDown(
        {
          button: 0,
          pointerId: 1,
          clientX: 10,
          clientY: 10,
          shiftKey: true,
          ctrlKey: false,
          metaKey: false,
        },
        "bubble-1",
        "body",
        false,
      );
    });

    act(() => {
      result.current.applyMoveSelection(14, 10, 1, false, true, false);
    });

    const moveCall = selectionActionSpy.mock.calls.find(
      (call) => call[0].phase === "move",
    );
    expect(moveCall).toBeDefined();
    expect(moveCall![0].modifiers).toEqual({
      shift: false,
      ctrl: true,
      meta: false,
    });
  });
});