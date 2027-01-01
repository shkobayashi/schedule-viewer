/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { ScheduleId, SpeechBubble } from "../../../core/schedule/types";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useSpeechBubbleMutations } from "./useSpeechBubbleMutations";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-10"));
}

function renderMutations(snapshot: DocumentSnapshot) {
  const documentRef = { current: snapshot };
  const hidden: { bubblesHidden?: boolean }[] = [];
  const commitDocument = (buildNext: (current: DocumentSnapshot) => DocumentSnapshot) => {
    documentRef.current = buildNext(documentRef.current);
  };
  const hook = renderHook(() => {
    const [selectedBubbleIds, setSelectedBubbleIds] = useState<ScheduleId[]>([]);
    const [speechBubbleAutoEditId, setSpeechBubbleAutoEditId] =
      useState<ScheduleId | null>(null);
    const mutations = useSpeechBubbleMutations({
      commitDocument,
      applyPartialFilterViewState: (update) => {
        hidden.push(update);
      },
      setSelectedBubbleIds,
      setSpeechBubbleAutoEditId,
    });
    return { ...mutations, selectedBubbleIds, speechBubbleAutoEditId };
  });
  return { ...hook, documentRef, hidden };
}

describe("useSpeechBubbleMutations", () => {
  // feature: EDIT-24
  it("creates a row bubble, shows hidden bubbles, and starts auto edit", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef, hidden } = renderMutations(snapshot);
    act(() => {
      result.current.createSpeechBubbleForRow(SAMPLE_TASK_IDS.t01);
    });
    expect(documentRef.current.bubbles).toHaveLength(1);
    expect(documentRef.current.bubbles?.[0]?.target).toEqual({
      kind: "row",
      id: SAMPLE_TASK_IDS.t01,
    });
    expect(documentRef.current.bubbles?.[0]?.text).toBe("吹き出し");
    expect(hidden).toEqual([{ bubblesHidden: false }]);
    expect(result.current.speechBubbleAutoEditId).toBe(
      documentRef.current.bubbles?.[0]?.id,
    );
  });

  // feature: EDIT-24
  it("commits text and skips a width below 72", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    act(() => {
      result.current.createSpeechBubbleForRow(SAMPLE_TASK_IDS.t01);
    });
    const bubbleId = documentRef.current.bubbles?.[0]?.id;
    expect(bubbleId).toBeDefined();
    act(() => {
      result.current.commitSpeechBubbleText(bubbleId!, "更新した文");
    });
    expect(documentRef.current.bubbles?.[0]?.text).toBe("更新した文");
    act(() => {
      result.current.commitSpeechBubbleWidth(bubbleId!, 71);
    });
    expect(documentRef.current.bubbles?.[0]?.width).toBe(160);
    act(() => {
      result.current.commitSpeechBubbleWidth(bubbleId!, 120, 8);
    });
    expect(documentRef.current.bubbles?.[0]?.width).toBe(120);
    expect(documentRef.current.bubbles?.[0]?.dx).toBe(8);
  });

  // feature: EDIT-24
  it("moves a bubble, rejects a cyclic retarget, and deletes descendants", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    act(() => {
      result.current.createSpeechBubbleForRow(SAMPLE_TASK_IDS.t01);
    });
    const parentId = documentRef.current.bubbles?.[0]?.id;
    act(() => {
      result.current.createSpeechBubbleFromOffer({
        target: { kind: "bubble", id: parentId! },
        attach: { side: "right", ratio: 0.5 },
      });
    });
    const childId = documentRef.current.bubbles?.[1]?.id;
    act(() => {
      result.current.commitSpeechBubbleMove(parentId!, 20, -10, true);
    });
    expect(documentRef.current.bubbles?.find((item) => item.id === parentId)?.dx).toBe(
      20,
    );
    act(() => {
      result.current.commitSpeechBubbleRetarget(
        parentId!,
        { kind: "bubble", id: childId! },
        { side: "left", ratio: 0.5 },
        12,
        -40,
      );
    });
    expect(
      documentRef.current.bubbles?.find((item) => item.id === parentId)?.target,
    ).toEqual({ kind: "row", id: SAMPLE_TASK_IDS.t01 });
    act(() => {
      result.current.commitSpeechBubbleStyle(parentId!, { fill: "not-a-color" });
    });
    expect(
      documentRef.current.bubbles?.find((item) => item.id === parentId)?.fill,
    ).toBeUndefined();
    act(() => {
      result.current.deleteSpeechBubble(parentId!);
    });
    expect(documentRef.current.bubbles ?? []).toHaveLength(0);
  });

  // feature: EDIT-24
  it("creates a bar bubble from the given attach", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    const attach: SpeechBubble["attach"] = { side: "top", ratio: 0.5 };
    act(() => {
      result.current.createSpeechBubbleForBar(SAMPLE_TASK_IDS.t02, attach);
    });
    expect(documentRef.current.bubbles?.[0]?.target).toEqual({
      kind: "bar",
      id: SAMPLE_TASK_IDS.t02,
    });
    expect(documentRef.current.bubbles?.[0]?.attach).toEqual(attach);
  });
});
