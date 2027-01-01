// 責務: 階層の改名、追加、削除のダイアログ開閉と対象を保持する。
import { useCallback, useMemo, useState } from "react";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type {
  Category,
  OutlineRoot,
  ScheduleId,
  ScheduleLevelDef,
} from "../../../core/schedule/types";
import {
  findOutlineBranchLevelIndex,
  findOutlineBranchName,
} from "../model/outlineCrud";

export type EditingHierarchy =
  | { kind: "category" | "group" | "outline"; id: ScheduleId };

export type AddingHierarchy =
  | { kind: "category"; afterCategoryId: ScheduleId }
  | { kind: "category-end" }
  | { kind: "group"; categoryId: ScheduleId; afterGroupId: ScheduleId | null }
  | { kind: "outline-toolbar" }
  | { kind: "outline-sibling"; afterBranchId: ScheduleId }
  | { kind: "outline-child"; parentBranchId: ScheduleId };

export type DeletingHierarchy = {
  kind: "category" | "group" | "outline";
  id: ScheduleId;
};

function hierarchyLevelLabel(
  levels: ScheduleLevelDef[] | undefined,
  levelIndex: number | null,
  fallback: string,
): string {
  if (levels == null || levelIndex == null) return fallback;
  return levels[levelIndex]?.name ?? fallback;
}

function findDeletingHierarchyTarget(
  categories: Category[],
  outline: OutlineRoot | undefined,
  levels: ScheduleLevelDef[] | undefined,
  deleting: DeletingHierarchy | null,
): { label: string; name: string } | null {
  if (deleting == null) return null;
  if (deleting.kind === "category") {
    const category = categories.find((item) => item.id === deleting.id);
    if (!category) return null;
    return { label: "カテゴリ", name: category.name };
  }
  if (deleting.kind === "outline") {
    const name = outline ? findOutlineBranchName(outline, deleting.id) : null;
    if (!name) return null;
    const levelIndex = outline
      ? findOutlineBranchLevelIndex(outline, deleting.id)
      : null;
    return {
      label: hierarchyLevelLabel(levels, levelIndex, "階層"),
      name,
    };
  }
  for (const category of categories) {
    const group = category.groups.find((item) => item.id === deleting.id);
    if (group) return { label: "グループ", name: group.name };
  }
  return null;
}

function findHierarchyTarget(
  categories: Category[],
  outline: OutlineRoot | undefined,
  levels: ScheduleLevelDef[] | undefined,
  editing: EditingHierarchy | null,
): { title: string; name: string } | null {
  if (editing == null) return null;
  if (editing.kind === "category") {
    const category = categories.find((item) => item.id === editing.id);
    if (!category) return null;
    return { title: "カテゴリ名", name: category.name };
  }
  if (editing.kind === "outline") {
    const name = outline ? findOutlineBranchName(outline, editing.id) : null;
    if (!name) return null;
    const levelIndex = outline
      ? findOutlineBranchLevelIndex(outline, editing.id)
      : null;
    const label = hierarchyLevelLabel(levels, levelIndex, "階層");
    return { title: `${label}名`, name };
  }
  for (const category of categories) {
    const group = category.groups.find((item) => item.id === editing.id);
    if (group) return { title: "グループ名", name: group.name };
  }
  return null;
}

export type UseHierarchyEditDialogsParams = {
  categories: Category[];
  outline: OutlineRoot | undefined;
  levels: ScheduleLevelDef[] | undefined;
  documentRef: { current: DocumentSnapshot };
};

export function useHierarchyEditDialogs({
  categories,
  outline,
  levels,
  documentRef,
}: UseHierarchyEditDialogsParams) {
  const [editingHierarchy, setEditingHierarchy] = useState<EditingHierarchy | null>(
    null,
  );
  const [addingHierarchy, setAddingHierarchy] = useState<AddingHierarchy | null>(
    null,
  );
  const [deletingHierarchy, setDeletingHierarchy] = useState<DeletingHierarchy | null>(
    null,
  );

  const pruneHierarchyDialogsForDocument = useCallback((snapshot: DocumentSnapshot) => {
    setEditingHierarchy((current) => {
      if (current == null) return null;
      if (current.kind === "category") {
        return snapshot.categories.some((category) => category.id === current.id)
          ? current
          : null;
      }
      const exists = snapshot.categories.some((category) =>
        category.groups.some((group) => group.id === current.id),
      );
      return exists ? current : null;
    });
  }, []);

  const openHierarchyEdit = useCallback(
    (kind: "category" | "group" | "outline", id: ScheduleId) => {
      setEditingHierarchy({ kind, id });
    },
    [],
  );

  const closeHierarchyEdit = useCallback(() => {
    setEditingHierarchy(null);
  }, []);

  const addingHierarchyTarget = useMemo((): {
    title: string;
    initialName: string;
  } | null => {
    if (addingHierarchy == null) return null;
    if (addingHierarchy.kind === "outline-toolbar") return null;
    if (addingHierarchy.kind === "category" || addingHierarchy.kind === "category-end") {
      return { title: "カテゴリを追加", initialName: "" };
    }
    if (addingHierarchy.kind === "group") {
      return { title: "グループを追加", initialName: "" };
    }
    if (addingHierarchy.kind === "outline-sibling" && outline != null) {
      const levelIndex = findOutlineBranchLevelIndex(
        outline,
        addingHierarchy.afterBranchId,
      );
      const label = hierarchyLevelLabel(levels, levelIndex, "階層");
      return { title: `${label}を追加`, initialName: "" };
    }
    if (addingHierarchy.kind === "outline-child" && outline != null) {
      const parentIndex = findOutlineBranchLevelIndex(
        outline,
        addingHierarchy.parentBranchId,
      );
      const childIndex =
        parentIndex == null ? null : parentIndex + 1;
      const label = hierarchyLevelLabel(levels, childIndex, "階層");
      return { title: `${label}を追加`, initialName: "" };
    }
    return { title: "階層を追加", initialName: "" };
  }, [addingHierarchy, levels, outline]);

  const openAddCategoryAfter = useCallback((afterCategoryId: ScheduleId) => {
    setAddingHierarchy({ kind: "category", afterCategoryId });
  }, []);

  const openAddCategoryAtEnd = useCallback(() => {
    setAddingHierarchy({ kind: "category-end" });
  }, []);

  const openAddOutlineHeadingFromToolbar = useCallback(() => {
    setAddingHierarchy({ kind: "outline-toolbar" });
  }, []);

  const openAddOutlineSiblingAfter = useCallback((afterBranchId: ScheduleId) => {
    setAddingHierarchy({ kind: "outline-sibling", afterBranchId });
  }, []);

  const openAddOutlineChild = useCallback((parentBranchId: ScheduleId) => {
    setAddingHierarchy({ kind: "outline-child", parentBranchId });
  }, []);

  const openAddGroupToCategory = useCallback((categoryId: ScheduleId) => {
    setAddingHierarchy({ kind: "group", categoryId, afterGroupId: null });
  }, []);

  const openAddGroupAfter = useCallback((afterGroupId: ScheduleId) => {
    for (const category of documentRef.current.categories) {
      if (category.groups.some((group) => group.id === afterGroupId)) {
        setAddingHierarchy({
          kind: "group",
          categoryId: category.id,
          afterGroupId,
        });
        return;
      }
    }
  }, [documentRef]);

  const closeAddingHierarchy = useCallback(() => {
    setAddingHierarchy(null);
  }, []);

  const outlineHeadingAddOpen = addingHierarchy?.kind === "outline-toolbar";

  const openDeleteHierarchy = useCallback(
    (kind: "category" | "group" | "outline", id: ScheduleId) => {
      setDeletingHierarchy({ kind, id });
    },
    [],
  );

  const closeDeleteHierarchy = useCallback(() => {
    setDeletingHierarchy(null);
  }, []);

  const deletingHierarchyTarget = useMemo(
    () =>
      findDeletingHierarchyTarget(categories, outline, levels, deletingHierarchy),
    [categories, deletingHierarchy, levels, outline],
  );

  const editingHierarchyTarget = useMemo(
    () => findHierarchyTarget(categories, outline, levels, editingHierarchy),
    [categories, editingHierarchy, levels, outline],
  );

  return {
    editingHierarchy,
    setEditingHierarchy,
    addingHierarchy,
    setAddingHierarchy,
    deletingHierarchy,
    setDeletingHierarchy,
    pruneHierarchyDialogsForDocument,
    openHierarchyEdit,
    closeHierarchyEdit,
    addingHierarchyTarget,
    openAddCategoryAfter,
    openAddCategoryAtEnd,
    openAddOutlineHeadingFromToolbar,
    openAddOutlineSiblingAfter,
    openAddOutlineChild,
    openAddGroupToCategory,
    openAddGroupAfter,
    closeAddingHierarchy,
    outlineHeadingAddOpen,
    openDeleteHierarchy,
    closeDeleteHierarchy,
    deletingHierarchyTarget,
    editingHierarchyTarget,
  };
}
