/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { initialDocumentSnapshot } from "../model/documentSnapshot";
import { useScheduleDocumentState } from "./useScheduleDocumentState";

describe("useScheduleDocumentState", () => {
  it("starts from the initial document snapshot fields", () => {
    const doc = sampleScheduleDocument();
    const snapshot = initialDocumentSnapshot(
      doc.title,
      doc.categories,
      doc.milestoneGroups,
      doc.milestones,
    );
    const { result } = renderHook(() =>
      useScheduleDocumentState({
        initialTitle: doc.title,
        initialCategories: doc.categories,
        initialMilestoneGroups: doc.milestoneGroups,
        initialMilestones: doc.milestones,
      }),
    );

    expect(result.current.documentRef.current).toEqual(snapshot);
    expect(result.current.title).toBe(result.current.documentRef.current.title);
    expect(result.current.categories).toBe(
      result.current.documentRef.current.categories,
    );
    expect(result.current.milestoneGroups).toBe(
      result.current.documentRef.current.milestoneGroups,
    );
    expect(result.current.milestones).toBe(
      result.current.documentRef.current.milestones,
    );
    expect(result.current.levels).toBe(result.current.documentRef.current.levels);
    expect(result.current.outline).toBe(
      result.current.documentRef.current.outline,
    );
    expect(result.current.connections).toBe(
      result.current.documentRef.current.connections,
    );
    expect(result.current.bubbles).toBe(
      result.current.documentRef.current.bubbles,
    );
  });

  it("updates the React fields when a setter is called", () => {
    const doc = sampleScheduleDocument();
    const { result } = renderHook(() =>
      useScheduleDocumentState({
        initialTitle: doc.title,
        initialCategories: doc.categories,
        initialMilestoneGroups: doc.milestoneGroups,
        initialMilestones: doc.milestones,
      }),
    );

    act(() => {
      result.current.setTitle(`${doc.title}-edited`);
    });
    expect(result.current.title).toBe(`${doc.title}-edited`);
    expect(result.current.documentRef.current.title).toBe(doc.title);
  });
});
