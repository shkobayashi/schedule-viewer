/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { findTaskInDocument } from "../../../core/schedule/hierarchy";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useDependencyLineMutations } from "./useDependencyLineMutations";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
}

function renderMutations(snapshot: DocumentSnapshot) {
  const documentRef = { current: snapshot };
  const commitDocument = (buildNext: (current: DocumentSnapshot) => DocumentSnapshot) => {
    documentRef.current = buildNext(documentRef.current);
  };
  const commitCategories = (
    update: (prev: DocumentSnapshot["categories"]) => DocumentSnapshot["categories"],
  ) => {
    commitDocument((current) => ({ ...current, categories: update(current.categories) }));
  };
  const hook = renderHook(() =>
    useDependencyLineMutations({
      commitDocument,
      commitCategories,
      documentRef,
      title: snapshot.title,
      usesOutlineStorage: false,
    }),
  );
  return { ...hook, documentRef };
}

describe("useDependencyLineMutations", () => {
  // feature: VIEW-08
  it("adds a predecessor link and rejects a duplicate", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    let added: string | null = "pending";
    act(() => {
      added = result.current.addPredecessorLink(SAMPLE_TASK_IDS.t01, SAMPLE_TASK_IDS.t03);
    });
    expect(added).toBeNull();
    expect(
      findTaskInDocument(
        documentRef.current.categories,
        documentRef.current.outline,
        SAMPLE_TASK_IDS.t03,
      )?.predecessors,
    ).toContain(SAMPLE_TASK_IDS.t01);
    let duplicate: string | null = null;
    act(() => {
      duplicate = result.current.addPredecessorLink(SAMPLE_TASK_IDS.t01, SAMPLE_TASK_IDS.t03);
    });
    expect(duplicate).not.toBeNull();
    act(() => {
      result.current.removePredecessorLink(SAMPLE_TASK_IDS.t01, SAMPLE_TASK_IDS.t03);
    });
    expect(
      findTaskInDocument(
        documentRef.current.categories,
        documentRef.current.outline,
        SAMPLE_TASK_IDS.t03,
      )?.predecessors,
    ).not.toContain(SAMPLE_TASK_IDS.t01);
  });

  // feature: VIEW-15
  it("adds, relabels, and removes a connection", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    let added: string | null = "pending";
    act(() => {
      added = result.current.addTaskConnection(
        SAMPLE_TASK_IDS.t01,
        SAMPLE_TASK_IDS.t04,
        "関連",
      );
    });
    expect(added).toBeNull();
    expect(documentRef.current.connections).toHaveLength(1);
    act(() => {
      result.current.updateTaskConnectionLabel(
        SAMPLE_TASK_IDS.t01,
        SAMPLE_TASK_IDS.t04,
        "更新",
      );
    });
    expect(documentRef.current.connections?.[0]?.label).toBe("更新");
    act(() => {
      result.current.removeTaskConnection(SAMPLE_TASK_IDS.t01, SAMPLE_TASK_IDS.t04);
    });
    expect(documentRef.current.connections ?? []).toHaveLength(0);
  });
});
