/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_CATEGORY_IDS, SAMPLE_GROUP_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import {
  useHierarchyEditDialogs,
  type AddingHierarchy,
  type DeletingHierarchy,
  type EditingHierarchy,
} from "./useHierarchyEditDialogs";
import { useHierarchyEditMutations } from "./useHierarchyEditMutations";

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
  const hook = renderHook(() => {
    const dialogs = useHierarchyEditDialogs({
      categories: documentRef.current.categories,
      outline: documentRef.current.outline,
      levels: documentRef.current.levels,
      documentRef,
    });
    const mutations = useHierarchyEditMutations({
      commitDocument,
      commitCategories,
      documentRef,
      levels: documentRef.current.levels,
      useLegacyCategoryRows: true,
      hierarchyLayoutAligned: true,
      editingHierarchy: dialogs.editingHierarchy,
      setEditingHierarchy: dialogs.setEditingHierarchy,
      addingHierarchy: dialogs.addingHierarchy,
      setAddingHierarchy: dialogs.setAddingHierarchy,
      deletingHierarchy: dialogs.deletingHierarchy,
      setDeletingHierarchy: dialogs.setDeletingHierarchy,
    });
    return { ...dialogs, ...mutations };
  });
  return { ...hook, documentRef };
}

describe("useHierarchyEditMutations", () => {
  // feature: EDIT-13
  it("rejects a rename when no target is open, and saves a category name", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    let missing: string | null = null;
    act(() => {
      missing = result.current.saveHierarchyName("新しい名前");
    });
    expect(missing).toBe("名前を保存できませんでした");
    act(() => {
      result.current.openHierarchyEdit("category", SAMPLE_CATEGORY_IDS.requirements);
    });
    let saved: string | null = "pending";
    act(() => {
      saved = result.current.saveHierarchyName("要件");
    });
    expect(saved).toBeNull();
    expect(
      documentRef.current.categories.find(
        (category) => category.id === SAMPLE_CATEGORY_IDS.requirements,
      )?.name,
    ).toBe("要件");
    expect(result.current.editingHierarchy).toBeNull();
    act(() => {
      result.current.openHierarchyEdit("group", SAMPLE_GROUP_IDS.asIs);
    });
    act(() => {
      saved = result.current.saveHierarchyName("現状");
    });
    expect(saved).toBeNull();
    expect(
      documentRef.current.categories
        .find((category) => category.id === SAMPLE_CATEGORY_IDS.requirements)
        ?.groups.find((group) => group.id === SAMPLE_GROUP_IDS.asIs)?.name,
    ).toBe("現状");
  });

  // feature: EDIT-18
  it("adds a category after the open target and rejects an empty add", () => {
    const snapshot = categorySnapshot();
    const before = snapshot.categories.length;
    const { result, documentRef } = renderMutations(snapshot);
    let missing: string | null = null;
    act(() => {
      missing = result.current.saveHierarchyAdd("追加カテゴリ");
    });
    expect(missing).toBe("追加できませんでした");
    act(() => {
      result.current.openAddCategoryAfter(SAMPLE_CATEGORY_IDS.requirements);
    });
    let added: string | null = "pending";
    act(() => {
      added = result.current.saveHierarchyAdd("追加カテゴリ");
    });
    expect(added).toBeNull();
    expect(documentRef.current.categories).toHaveLength(before + 1);
    expect(documentRef.current.categories[1]?.name).toBe("追加カテゴリ");
  });

  // feature: EDIT-19
  it("deletes the open group and clears the delete target", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    act(() => {
      result.current.openAddGroupToCategory(SAMPLE_CATEGORY_IDS.requirements);
    });
    act(() => {
      result.current.saveHierarchyAdd("空グループ");
    });
    const added = documentRef.current.categories
      .find((category) => category.id === SAMPLE_CATEGORY_IDS.requirements)
      ?.groups.find((group) => group.name === "空グループ");
    expect(added).toBeDefined();
    act(() => {
      result.current.openDeleteHierarchy("group", added!.id);
    });
    act(() => {
      result.current.confirmDeleteHierarchy();
    });
    expect(
      documentRef.current.categories
        .find((category) => category.id === SAMPLE_CATEGORY_IDS.requirements)
        ?.groups.some((group) => group.id === added!.id),
    ).toBe(false);
    expect(result.current.deletingHierarchy).toBeNull();
  });

  // feature: EDIT-21
  it("skips a level commit while document edits are blocked", () => {
    const snapshot = categorySnapshot();
    const documentRef = { current: snapshot };
    const blocked = { current: true };
    const { result } = renderHook(() => {
      const [editingHierarchy, setEditingHierarchy] = useState<EditingHierarchy | null>(null);
      const [addingHierarchy, setAddingHierarchy] = useState<AddingHierarchy | null>(null);
      const [deletingHierarchy, setDeletingHierarchy] = useState<DeletingHierarchy | null>(null);
      return useHierarchyEditMutations({
        commitDocument: () => {
          throw new Error("commit should not run");
        },
        commitCategories: () => {
          throw new Error("commit should not run");
        },
        documentRef,
        blockDocumentEditsRef: blocked,
        levels: snapshot.levels,
        useLegacyCategoryRows: true,
        hierarchyLayoutAligned: true,
        editingHierarchy,
        setEditingHierarchy,
        addingHierarchy,
        setAddingHierarchy,
        deletingHierarchy,
        setDeletingHierarchy,
      });
    });
    act(() => {
      result.current.commitLevelDefinitions(
        [{ name: "分類", meaning: "まとまり" }],
        false,
      );
    });
    expect(documentRef.current.levels).toEqual(snapshot.levels);
  });

  // feature: EDIT-21
  it("commits renamed level definitions onto the document", () => {
    const snapshot = categorySnapshot();
    const documentRef = { current: snapshot };
    const { result } = renderHook(() => {
      const [editingHierarchy, setEditingHierarchy] = useState<EditingHierarchy | null>(null);
      const [addingHierarchy, setAddingHierarchy] = useState<AddingHierarchy | null>(null);
      const [deletingHierarchy, setDeletingHierarchy] = useState<DeletingHierarchy | null>(null);
      return useHierarchyEditMutations({
        commitDocument: (buildNext) => {
          documentRef.current = buildNext(documentRef.current);
        },
        commitCategories: (update) => {
          documentRef.current = {
            ...documentRef.current,
            categories: update(documentRef.current.categories),
          };
        },
        documentRef,
        levels: snapshot.levels,
        useLegacyCategoryRows: true,
        hierarchyLayoutAligned: true,
        editingHierarchy,
        setEditingHierarchy,
        addingHierarchy,
        setAddingHierarchy,
        deletingHierarchy,
        setDeletingHierarchy,
      });
    });
    const draft = [
      { name: "工程", meaning: "工程の意味" },
      { name: "機能", meaning: "機能の意味" },
      { name: "タスク", meaning: "タスクの意味" },
    ];
    act(() => {
      result.current.commitLevelDefinitions(draft, false);
    });
    expect(documentRef.current.levels).toEqual(draft);
    expect(documentRef.current.categories).toHaveLength(0);
    expect(documentRef.current.outline?.length).toBeGreaterThan(0);
  });
});
