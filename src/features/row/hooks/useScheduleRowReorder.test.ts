/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_CATEGORY_IDS, SAMPLE_GROUP_IDS, SAMPLE_TASK_IDS } from "../../../sample/ids";
import { DEFAULT_FILTERS } from "../../filter/model/filterChips";
import { LAYOUT_ROW_HEIGHT } from "../../settings/model/layoutSizes";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { computeVisibleRows } from "../model/rows";
import {
  useReorderInsertMarkerY,
  useScheduleRowReorder,
} from "./useScheduleRowReorder";
import type { ReorderPreview } from "./useRowReorderPreview";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
}

function renderReorder(snapshot: DocumentSnapshot, preview: ReorderPreview | null) {
  const documentRef = { current: snapshot };
  const commitDocument = (buildNext: (current: DocumentSnapshot) => DocumentSnapshot) => {
    documentRef.current = buildNext(documentRef.current);
  };
  const commitCategories = (
    update: (prev: DocumentSnapshot["categories"]) => DocumentSnapshot["categories"],
  ) => {
    commitDocument((current) => ({ ...current, categories: update(current.categories) }));
  };
  const hook = renderHook(() => {
    const [reorderPreview, setReorderPreview] = useState<ReorderPreview | null>(preview);
    const reorder = useScheduleRowReorder({
      categories: documentRef.current.categories,
      outline: documentRef.current.outline,
      usesOutlineStorage: false,
      hierarchyAligned: true,
      hierarchyLevelCount: 3,
      reorderPreview,
      setReorderPreview,
      commitDocument,
      commitCategories,
    });
    return { ...reorder, reorderPreview };
  });
  return { ...hook, documentRef };
}

describe("useScheduleRowReorder", () => {
  // feature: EDIT-15
  it("shows a temporary task order and commits a same-group move", () => {
    const snapshot = categorySnapshot();
    const preview: ReorderPreview = {
      kind: "task",
      taskId: SAMPLE_TASK_IDS.t03,
      targetGroupId: SAMPLE_GROUP_IDS.requirements,
      insertIndex: 0,
    };
    const { result, documentRef } = renderReorder(snapshot, preview);
    expect(
      result.current.displayCategories
        .find((category) => category.id === SAMPLE_CATEGORY_IDS.requirements)
        ?.groups.find((group) => group.id === SAMPLE_GROUP_IDS.requirements)
        ?.tasks[0]?.id,
    ).toBe(SAMPLE_TASK_IDS.t03);
    act(() => {
      result.current.commitTaskReorder(
        SAMPLE_TASK_IDS.t03,
        SAMPLE_GROUP_IDS.requirements,
        0,
      );
    });
    expect(result.current.reorderPreview).toBeNull();
    expect(
      documentRef.current.categories
        .find((category) => category.id === SAMPLE_CATEGORY_IDS.requirements)
        ?.groups.find((group) => group.id === SAMPLE_GROUP_IDS.requirements)
        ?.tasks[0]?.id,
    ).toBe(SAMPLE_TASK_IDS.t03);
  });

  // feature: EDIT-16
  it("commits a category reorder and skips the same index", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderReorder(snapshot, {
      kind: "category",
      categoryId: SAMPLE_CATEGORY_IDS.poc,
      insertIndex: 0,
    });
    expect(result.current.displayCategories[0]?.id).toBe(SAMPLE_CATEGORY_IDS.poc);
    act(() => {
      result.current.commitCategoryReorder(SAMPLE_CATEGORY_IDS.requirements, 0);
    });
    expect(documentRef.current.categories[0]?.id).toBe(SAMPLE_CATEGORY_IDS.requirements);
    act(() => {
      result.current.commitCategoryReorder(SAMPLE_CATEGORY_IDS.poc, 0);
    });
    expect(documentRef.current.categories[0]?.id).toBe(SAMPLE_CATEGORY_IDS.poc);
  });

  // feature: EDIT-17
  it("commits a group move into another category", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderReorder(snapshot, {
      kind: "group",
      groupId: SAMPLE_GROUP_IDS.asIs,
      targetCategoryId: SAMPLE_CATEGORY_IDS.poc,
      insertIndex: 0,
    });
    expect(
      result.current.displayCategories
        .find((category) => category.id === SAMPLE_CATEGORY_IDS.poc)
        ?.groups[0]?.id,
    ).toBe(SAMPLE_GROUP_IDS.asIs);
    act(() => {
      result.current.commitGroupReorder(
        SAMPLE_GROUP_IDS.asIs,
        SAMPLE_CATEGORY_IDS.poc,
        0,
      );
    });
    expect(
      documentRef.current.categories
        .find((category) => category.id === SAMPLE_CATEGORY_IDS.poc)
        ?.groups[0]?.id,
    ).toBe(SAMPLE_GROUP_IDS.asIs);
    expect(
      documentRef.current.categories
        .find((category) => category.id === SAMPLE_CATEGORY_IDS.requirements)
        ?.groups.some((group) => group.id === SAMPLE_GROUP_IDS.asIs),
    ).toBe(false);
  });

  // feature: EDIT-16
  it("returns the category insert marker y from visible rows", () => {
    const snapshot = categorySnapshot();
    const visibleRows = computeVisibleRows(
      snapshot.categories,
      DEFAULT_FILTERS,
      new Set(),
      "2026-10-10",
      null,
    );
    const { result } = renderHook(() =>
      useReorderInsertMarkerY({
        reorderPreview: {
          kind: "category",
          categoryId: SAMPLE_CATEGORY_IDS.poc,
          insertIndex: 0,
        },
        displayCategories: snapshot.categories,
        visibleRows,
        rowHeight: LAYOUT_ROW_HEIGHT,
      }),
    );
    expect(result.current).toBe(
      visibleRows.find((row) => row.type === "category")?.y,
    );
  });
});
