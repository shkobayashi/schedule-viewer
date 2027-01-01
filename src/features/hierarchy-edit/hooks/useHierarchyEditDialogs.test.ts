/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_CATEGORY_IDS, SAMPLE_GROUP_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useHierarchyEditDialogs } from "./useHierarchyEditDialogs";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
}

function renderDialogs(snapshot: DocumentSnapshot) {
  const documentRef = { current: snapshot };
  return renderHook(() =>
    useHierarchyEditDialogs({
      categories: snapshot.categories,
      outline: snapshot.outline,
      levels: snapshot.levels,
      documentRef,
    }),
  );
}

describe("useHierarchyEditDialogs", () => {
  // feature: EDIT-13, EDIT-18, EDIT-19
  it("opens rename, add, and delete targets, and closes them", () => {
    const snapshot = categorySnapshot();
    const { result } = renderDialogs(snapshot);
    act(() => {
      result.current.openHierarchyEdit("category", SAMPLE_CATEGORY_IDS.requirements);
    });
    expect(result.current.editingHierarchyTarget).toEqual({
      title: "カテゴリ名",
      name: "要件定義",
    });
    act(() => {
      result.current.closeHierarchyEdit();
      result.current.openAddCategoryAfter(SAMPLE_CATEGORY_IDS.requirements);
    });
    expect(result.current.addingHierarchyTarget).toEqual({
      title: "カテゴリを追加",
      initialName: "",
    });
    act(() => {
      result.current.closeAddingHierarchy();
      result.current.openAddGroupAfter(SAMPLE_GROUP_IDS.asIs);
    });
    expect(result.current.addingHierarchy?.kind).toBe("group");
    act(() => {
      result.current.openDeleteHierarchy("group", SAMPLE_GROUP_IDS.asIs);
    });
    expect(result.current.deletingHierarchyTarget).toEqual({
      label: "グループ",
      name: "現状把握",
    });
    act(() => {
      result.current.closeDeleteHierarchy();
    });
    expect(result.current.deletingHierarchyTarget).toBeNull();
  });

  // feature: EDIT-18
  it("opens the outline heading add dialog from the toolbar", () => {
    const snapshot = categorySnapshot();
    const { result } = renderDialogs(snapshot);
    act(() => {
      result.current.openAddOutlineHeadingFromToolbar();
    });
    expect(result.current.outlineHeadingAddOpen).toBe(true);
    expect(result.current.addingHierarchyTarget).toBeNull();
  });

  // feature: EDIT-13
  it("drops a rename target whose category is gone from the document", () => {
    const snapshot = categorySnapshot();
    const { result } = renderDialogs(snapshot);
    act(() => {
      result.current.openHierarchyEdit("category", SAMPLE_CATEGORY_IDS.requirements);
    });
    act(() => {
      result.current.pruneHierarchyDialogsForDocument({
        ...snapshot,
        categories: snapshot.categories.filter(
          (category) => category.id !== SAMPLE_CATEGORY_IDS.requirements,
        ),
      });
    });
    expect(result.current.editingHierarchy).toBeNull();
  });
});
