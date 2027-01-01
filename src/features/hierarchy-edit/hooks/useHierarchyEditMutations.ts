// 責務: 階層の改名、追加、削除と段定義の確定を文書へ反映する。
import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type {
  DocumentCommit,
  DocumentCommitControls,
} from "../../../core/schedule/documentCommit";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { ScheduleId, ScheduleLevelDef } from "../../../core/schedule/types";
import {
  collectDisappearingRowIdsForCategory,
  collectDisappearingRowIdsForOutlineBranch,
  removeBubblesForDeletedRows,
} from "../../speech-bubble/model/bubbles";
import {
  appendCategoryAtEnd,
  appendGroupToCategory,
  appendLegacyHeadingFromToolbar,
  collectScheduleIds,
  insertCategoryAfter,
  insertGroupAfter,
  removeCategory,
  removeGroup,
  renameCategory,
  renameGroup,
  uniqueScheduleId,
} from "../../task-edit/model/tasks";
import { applyLevelEditorCommit } from "../model/hierarchyLevelEdit";
import {
  appendOutlineChildBranch,
  appendOutlineHeadingAtLevel,
  insertOutlineSiblingAfter,
  removeOutlineBranch,
  renameOutlineBranch,
} from "../model/outlineCrud";
import { collectOutlineIds } from "../model/outlineTasks";
import type {
  AddingHierarchy,
  DeletingHierarchy,
  EditingHierarchy,
} from "./useHierarchyEditDialogs";

function collectTakenIds(snapshot: DocumentSnapshot): Set<ScheduleId> {
  const taken = collectScheduleIds(
    snapshot.categories,
    snapshot.milestoneGroups,
    snapshot.milestones,
  );
  if (snapshot.outline != null) {
    for (const id of collectOutlineIds(snapshot.outline)) {
      taken.add(id);
    }
  }
  return taken;
}

export type UseHierarchyEditMutationsParams = {
  commitDocument: DocumentCommit;
  commitCategories: DocumentCommitControls["commitCategories"];
  documentRef: { current: DocumentSnapshot };
  blockDocumentEditsRef?: { current: boolean };
  levels: ScheduleLevelDef[] | undefined;
  useLegacyCategoryRows: boolean;
  hierarchyLayoutAligned: boolean;
  editingHierarchy: EditingHierarchy | null;
  setEditingHierarchy: Dispatch<SetStateAction<EditingHierarchy | null>>;
  addingHierarchy: AddingHierarchy | null;
  setAddingHierarchy: Dispatch<SetStateAction<AddingHierarchy | null>>;
  deletingHierarchy: DeletingHierarchy | null;
  setDeletingHierarchy: Dispatch<SetStateAction<DeletingHierarchy | null>>;
};

export function useHierarchyEditMutations({
  commitDocument,
  commitCategories,
  documentRef,
  blockDocumentEditsRef,
  levels,
  useLegacyCategoryRows,
  hierarchyLayoutAligned,
  editingHierarchy,
  setEditingHierarchy,
  addingHierarchy,
  setAddingHierarchy,
  deletingHierarchy,
  setDeletingHierarchy,
}: UseHierarchyEditMutationsParams) {
  const [hierarchyEditorRelaxedMismatch, setHierarchyEditorRelaxedMismatch] =
    useState(false);

  const commitLevelDefinitions = useCallback(
    (draft: ScheduleLevelDef[], hadDocumentLevels: boolean) => {
      if (blockDocumentEditsRef?.current) return;
      commitDocument((current) => {
        const result = applyLevelEditorCommit(
          current,
          draft,
          hadDocumentLevels,
        );
        setHierarchyEditorRelaxedMismatch(result.editorRelaxedMismatch);
        return result.next;
      });
    },
    [blockDocumentEditsRef, commitDocument],
  );

  useEffect(() => {
    if (hierarchyLayoutAligned) {
      setHierarchyEditorRelaxedMismatch(false);
    }
  }, [hierarchyLayoutAligned]);

  const saveHierarchyName = useCallback(
    (rawName: string): string | null => {
      if (editingHierarchy == null) return "名前を保存できませんでした";
      if (editingHierarchy.kind === "outline") {
        const current = documentRef.current;
        if (current.outline == null) return "名前を保存できませんでした";
        const result = renameOutlineBranch(
          current.outline,
          editingHierarchy.id,
          rawName,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitDocument((doc) => ({ ...doc, outline: result.outline }));
        }
        setEditingHierarchy(null);
        return null;
      }
      const current = documentRef.current.categories;
      const result =
        editingHierarchy.kind === "category"
          ? renameCategory(current, editingHierarchy.id, rawName)
          : renameGroup(current, editingHierarchy.id, rawName);
      if (result.error) return result.error;
      if (result.changed) {
        commitCategories(() => result.categories);
      }
      setEditingHierarchy(null);
      return null;
    },
    [commitCategories, commitDocument, documentRef, editingHierarchy, setEditingHierarchy],
  );

  const saveHierarchyAdd = useCallback(
    (rawName: string): string | null => {
      if (addingHierarchy == null) return "追加できませんでした";
      if (addingHierarchy.kind === "outline-toolbar") {
        return "追加できませんでした";
      }
      const current = documentRef.current;
      const taken = collectTakenIds(current);
      const allocateId = () => {
        const id = uniqueScheduleId(taken);
        taken.add(id);
        return id;
      };
      if (
        addingHierarchy.kind === "outline-sibling" ||
        addingHierarchy.kind === "outline-child"
      ) {
        if (current.outline == null || levels == null || levels.length <= 1) {
          return "追加できませんでした";
        }
        const levelCount = levels.length;
        const newBranchId = allocateId();
        const result =
          addingHierarchy.kind === "outline-sibling"
            ? insertOutlineSiblingAfter(
                current.outline,
                addingHierarchy.afterBranchId,
                levelCount,
                levels,
                rawName,
                newBranchId,
                allocateId,
              )
            : appendOutlineChildBranch(
                current.outline,
                addingHierarchy.parentBranchId,
                levelCount,
                levels,
                rawName,
                newBranchId,
                allocateId,
              );
        if (result.error) return result.error;
        if (result.changed) {
          commitDocument((doc) => ({ ...doc, outline: result.outline }));
        }
        setAddingHierarchy(null);
        return null;
      }
      if (addingHierarchy.kind === "category") {
        const newCategoryId = allocateId();
        const newGroupId = allocateId();
        const result = insertCategoryAfter(
          current.categories,
          addingHierarchy.afterCategoryId,
          rawName,
          newCategoryId,
          newGroupId,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      if (addingHierarchy.kind === "category-end") {
        const newCategoryId = allocateId();
        const newGroupId = allocateId();
        const result = appendCategoryAtEnd(
          current.categories,
          rawName,
          newCategoryId,
          newGroupId,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      if (addingHierarchy.kind === "group") {
        const newGroupId = allocateId();
        const result =
          addingHierarchy.afterGroupId == null
            ? appendGroupToCategory(
                current.categories,
                addingHierarchy.categoryId,
                rawName,
                newGroupId,
              )
            : insertGroupAfter(
                current.categories,
                addingHierarchy.afterGroupId,
                rawName,
                newGroupId,
              );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      return "追加できませんでした";
    },
    [addingHierarchy, commitCategories, commitDocument, documentRef, levels, setAddingHierarchy],
  );

  const saveOutlineHeadingAdd = useCallback(
    (
      levelIndex: number,
      parentBranchId: ScheduleId | null,
      rawName: string,
    ): string | null => {
      const current = documentRef.current;
      if (useLegacyCategoryRows) {
        const taken = collectTakenIds(current);
        const allocateId = () => {
          const id = uniqueScheduleId(taken);
          taken.add(id);
          return id;
        };
        const newCategoryId = allocateId();
        const newGroupId = allocateId();
        const result = appendLegacyHeadingFromToolbar(
          current.categories,
          levelIndex,
          parentBranchId,
          rawName,
          newCategoryId,
          newGroupId,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      if (current.outline == null || levels == null || levels.length <= 1) {
        return "追加できませんでした";
      }
      const levelCount = levels.length;
      const taken = collectTakenIds(current);
      const allocateId = () => {
        const id = uniqueScheduleId(taken);
        taken.add(id);
        return id;
      };
      const newBranchId = allocateId();
      const result = appendOutlineHeadingAtLevel(
        current.outline,
        levelCount,
        levels,
        levelIndex,
        parentBranchId,
        rawName,
        newBranchId,
        allocateId,
      );
      if (result.error) return result.error;
      if (result.changed) {
        commitDocument((doc) => ({ ...doc, outline: result.outline }));
      }
      setAddingHierarchy(null);
      return null;
    },
    [commitCategories, commitDocument, documentRef, useLegacyCategoryRows, levels, setAddingHierarchy],
  );

  const confirmDeleteHierarchy = useCallback(() => {
    if (deletingHierarchy == null) return;
    const { kind, id } = deletingHierarchy;
    setDeletingHierarchy(null);
    if (kind === "outline") {
      commitDocument((current) => {
        if (current.outline == null) return current;
        const deleted = collectDisappearingRowIdsForOutlineBranch(current.outline, id);
        return {
          ...current,
          outline: removeOutlineBranch(current.outline, id),
          bubbles: removeBubblesForDeletedRows(current.bubbles, deleted),
        };
      });
      return;
    }
    commitDocument((current) => {
      const deleted =
        kind === "category"
          ? collectDisappearingRowIdsForCategory(current.categories, id)
          : new Set<ScheduleId>([id]);
      return {
        ...current,
        categories:
          kind === "category"
            ? removeCategory(current.categories, id)
            : removeGroup(current.categories, id),
        bubbles: removeBubblesForDeletedRows(current.bubbles, deleted),
      };
    });
  }, [commitDocument, deletingHierarchy, setDeletingHierarchy]);

  return {
    hierarchyEditorRelaxedMismatch,
    commitLevelDefinitions,
    saveHierarchyName,
    saveHierarchyAdd,
    saveOutlineHeadingAdd,
    confirmDeleteHierarchy,
  };
}
