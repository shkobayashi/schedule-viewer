/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { SpeechBubble } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { snapshotFromDocument } from "../model/documentSnapshot";
import { useScheduleBubbleSelection } from "./useScheduleBubbleSelection";

const BUBBLE_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BUBBLE_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function bubble(id: string, rowId: string): SpeechBubble {
  return {
    id,
    text: id,
    target: { kind: "row", id: rowId },
    attach: { side: "right", ratio: 0.5 },
    dx: 0,
    dy: 0,
    width: 120,
  };
}

describe("useScheduleBubbleSelection", () => {
  it("starts empty and can select one bubble", () => {
    const { result } = renderHook(() =>
      useScheduleBubbleSelection({ bubbles: [] }),
    );
    expect(result.current.selectedBubbleIds).toEqual([]);

    act(() => {
      result.current.setSelectedBubbleId("bubble-1");
    });
    expect(result.current.selectedBubbleIds).toEqual(["bubble-1"]);
  });

  it("clears the selection when the id is null", () => {
    const { result } = renderHook(() =>
      useScheduleBubbleSelection({ bubbles: [] }),
    );
    act(() => {
      result.current.setSelectedBubbleIds(["bubble-1", "bubble-2"]);
      result.current.setSelectedBubbleId(null);
    });
    expect(result.current.selectedBubbleIds).toEqual([]);
  });

  // feature: EDIT-24
  it("drops bubble ids that are gone from the document", () => {
    const snapshot = snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
    const taskId = snapshot.categories[0]!.groups[0]!.tasks[0]!.id;
    const withBubbles: DocumentSnapshot = {
      ...snapshot,
      bubbles: [bubble(BUBBLE_A, taskId)],
    };
    const { result } = renderHook(() =>
      useScheduleBubbleSelection({ bubbles: withBubbles.bubbles }),
    );
    act(() => {
      result.current.setSelectedBubbleIds([BUBBLE_A, BUBBLE_B]);
      result.current.pruneBubbleSelectionForDocument(withBubbles);
    });
    expect(result.current.selectedBubbleIds).toEqual([BUBBLE_A]);
  });

  // feature: EDIT-24
  it("steps to the next visible bubble and, from a multi-selection, to the first", () => {
    const snapshot = snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
    const firstTask = snapshot.categories[0]!.groups[0]!.tasks[0]!;
    const secondTask = snapshot.categories[0]!.groups[1]!.tasks[0]!;
    const bubbles = [
      bubble(BUBBLE_A, firstTask.id),
      bubble(BUBBLE_B, secondTask.id),
    ];
    const rows: VisibleRow[] = [
      { type: "task", task: firstTask, y: 0 },
      { type: "task", task: secondTask, y: 32 },
    ];
    const visibleIds = new Set([BUBBLE_A, BUBBLE_B]);
    const { result } = renderHook(() =>
      useScheduleBubbleSelection({ bubbles }),
    );

    act(() => {
      result.current.setSelectedBubbleId(BUBBLE_A);
    });
    act(() => {
      result.current.stepSpeechBubbleSelection(rows, visibleIds, "next");
    });
    expect(result.current.selectedBubbleIds).toEqual([BUBBLE_B]);

    act(() => {
      result.current.setSelectedBubbleIds([BUBBLE_A, BUBBLE_B]);
    });
    act(() => {
      result.current.stepSpeechBubbleSelection(rows, visibleIds, "next");
    });
    expect(result.current.selectedBubbleIds).toEqual([BUBBLE_A]);
  });
});
