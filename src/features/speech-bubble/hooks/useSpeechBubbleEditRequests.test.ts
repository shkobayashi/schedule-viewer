/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { useSpeechBubbleEditRequests } from "./useSpeechBubbleEditRequests";

const BUBBLE_ID = "c1000001-0000-4000-8000-000000000001";

describe("useSpeechBubbleEditRequests", () => {
  // feature: EDIT-24
  it("requests edit for the sole selected bubble and expands it when collapsed", () => {
    const expandSpeechBubble = vi.fn();
    const { result } = renderHook(() =>
      useSpeechBubbleEditRequests({
        selectedBubbleIds: [BUBBLE_ID],
        collapsedBubbleIdSet: new Set([BUBBLE_ID]),
        expandSpeechBubble,
      }),
    );
    act(() => {
      result.current.requestSpeechBubbleEdit();
    });
    expect(expandSpeechBubble).toHaveBeenCalledWith(BUBBLE_ID);
    expect(result.current.speechBubbleRequestEditId).toBe(BUBBLE_ID);
    act(() => {
      result.current.clearSpeechBubbleRequestEdit();
    });
    expect(result.current.speechBubbleRequestEditId).toBeNull();
  });

  // feature: EDIT-24
  it("ignores an edit request when no bubble is selected", () => {
    const expandSpeechBubble = vi.fn();
    const { result } = renderHook(() =>
      useSpeechBubbleEditRequests({
        selectedBubbleIds: [],
        collapsedBubbleIdSet: new Set(),
        expandSpeechBubble,
      }),
    );
    act(() => {
      result.current.requestSpeechBubbleEdit();
    });
    expect(expandSpeechBubble).not.toHaveBeenCalled();
    expect(result.current.speechBubbleRequestEditId).toBeNull();
  });

  // feature: EDIT-24
  it("keeps auto-edit and editing ids until they are cleared", () => {
    const { result } = renderHook(() =>
      useSpeechBubbleEditRequests({
        selectedBubbleIds: [SAMPLE_TASK_IDS.t01],
        collapsedBubbleIdSet: new Set(),
        expandSpeechBubble: () => undefined,
      }),
    );
    act(() => {
      result.current.setSpeechBubbleAutoEditId(BUBBLE_ID);
      result.current.setSpeechBubbleEditingId(BUBBLE_ID);
    });
    expect(result.current.speechBubbleAutoEditId).toBe(BUBBLE_ID);
    expect(result.current.speechBubbleEditingId).toBe(BUBBLE_ID);
    act(() => {
      result.current.clearSpeechBubbleAutoEdit();
    });
    expect(result.current.speechBubbleAutoEditId).toBeNull();
  });
});
