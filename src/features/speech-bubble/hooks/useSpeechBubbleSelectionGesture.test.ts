/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSpeechBubbleSelectionGesture } from "./useSpeechBubbleSelectionGesture";

function renderSelectionGesture(initialSelectedBubbleIds: string[] = []) {
  const setSelectedBubbleIds = vi.fn();
  const clearTaskSelection = vi.fn();
  const selectBubbleIds = [...initialSelectedBubbleIds];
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
    const { result, setSelectedBubbleIds, clearTaskSelection } =
      renderSelectionGesture(["other"]);

    act(() => {
      result.current.captureOnPointerDown(
        {
          button: 0,
          pointerId: 1,
          clientX: 10,
          clientY: 10,
          shiftKey: false,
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
          shiftKey: true,
          ctrlKey: false,
          metaKey: false,
          bubbles: true,
        }),
      );
    });

    const lastSelectedIds =
      setSelectedBubbleIds.mock.calls[setSelectedBubbleIds.mock.calls.length - 1]?.[0];
    expect(lastSelectedIds).toEqual(["other", "bubble-1"]);
    expect(clearTaskSelection).not.toHaveBeenCalled();
  });

  it("pointermove modifiers reach speechBubbleSelectionAction when they differ from pointerdown", () => {
    const { result, setSelectedBubbleIds, clearTaskSelection } =
      renderSelectionGesture(["other"]);

    act(() => {
      result.current.captureOnPointerDown(
        {
          button: 0,
          pointerId: 1,
          clientX: 10,
          clientY: 10,
          shiftKey: false,
          ctrlKey: false,
          metaKey: false,
        },
        "bubble-1",
        "body",
        false,
      );
    });

    act(() => {
      result.current.applyMoveSelection(14, 10, 1, true, false, false);
    });

    const lastSelectedIds =
      setSelectedBubbleIds.mock.calls[setSelectedBubbleIds.mock.calls.length - 1]?.[0];
    expect(lastSelectedIds).toEqual(["bubble-1"]);
    expect(clearTaskSelection).not.toHaveBeenCalled();
  });
});