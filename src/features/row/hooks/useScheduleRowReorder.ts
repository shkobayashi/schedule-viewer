// 責務: 並べ替え中の仮の行と、離したときの確定を文書へ反映する。
import {
  useCallback,
  useMemo,
  type Dispatch,
  type SetStateAction,
} from "react";
import type {
  DocumentCommit,
  DocumentCommitControls,
} from "../../../core/schedule/documentCommit";
import type {
  Category,
  OutlineRoot,
  ScheduleId,
} from "../../../core/schedule/types";
import {
  findOutlineTaskOwner,
  moveTaskToOutlineParent,
  reorderTaskInOutlineParent,
  tasksInOutlineParent,
} from "../../hierarchy-edit/model/outlineTasks";
import {
  findTaskOwner,
  moveGroupToCategory,
  moveTaskToGroup,
  reorderCategories,
  reorderTaskInGroup,
} from "../../task-edit/model/tasks";
import {
  categoryIndex,
  categoryInsertMarkerY,
  visibleCategorySpans,
} from "../model/categoryOrder";
import {
  groupInsertMarkerY,
  visibleGroupSpans,
} from "../model/groupOrder";
import {
  insertMarkerY,
  taskIndexInGroup,
  visibleGroupTaskRows,
} from "../model/taskOrder";
import type { VisibleRow } from "../../../model/types";
import type { ReorderPreview } from "./useRowReorderPreview";

export type UseScheduleRowReorderParams = {
  categories: Category[];
  outline: OutlineRoot | undefined;
  usesOutlineStorage: boolean;
  hierarchyAligned: boolean;
  hierarchyLevelCount: number;
  reorderPreview: ReorderPreview | null;
  setReorderPreview: Dispatch<SetStateAction<ReorderPreview | null>>;
  commitDocument: DocumentCommit;
  commitCategories: DocumentCommitControls["commitCategories"];
  blockDocumentEditsRef?: { current: boolean };
};

export function useScheduleRowReorder({
  categories,
  outline,
  usesOutlineStorage,
  hierarchyAligned,
  hierarchyLevelCount,
  reorderPreview,
  setReorderPreview,
  commitDocument,
  commitCategories,
  blockDocumentEditsRef,
}: UseScheduleRowReorderParams) {
  const displayOutline = useMemo(() => {
    if (!usesOutlineStorage || outline == null || reorderPreview?.kind !== "task") {
      return outline;
    }
    const levelCount = hierarchyLevelCount;
    const owner = findOutlineTaskOwner(
      outline,
      reorderPreview.taskId,
      levelCount,
    );
    if (owner == null) return outline;
    if (
      levelCount === 1 ||
      owner.parentBranchId === reorderPreview.targetGroupId
    ) {
      return reorderTaskInOutlineParent(
        outline,
        reorderPreview.taskId,
        reorderPreview.insertIndex,
        levelCount,
      );
    }
    if (!hierarchyAligned) return outline;
    return moveTaskToOutlineParent(
      outline,
      reorderPreview.taskId,
      reorderPreview.targetGroupId,
      reorderPreview.insertIndex,
      levelCount,
    );
  }, [
    hierarchyAligned,
    hierarchyLevelCount,
    outline,
    reorderPreview,
    usesOutlineStorage,
  ]);

  const displayCategories = useMemo(() => {
    if (reorderPreview == null) return categories;
    if (reorderPreview.kind === "task") {
      if (usesOutlineStorage) return categories;
      const owner = findTaskOwner(categories, reorderPreview.taskId);
      if (owner?.groupId === reorderPreview.targetGroupId) {
        return reorderTaskInGroup(
          categories,
          reorderPreview.taskId,
          reorderPreview.insertIndex,
        );
      }
      return moveTaskToGroup(
        categories,
        reorderPreview.taskId,
        reorderPreview.targetGroupId,
        reorderPreview.insertIndex,
      );
    }
    if (reorderPreview.kind === "group") {
      return moveGroupToCategory(
        categories,
        reorderPreview.groupId,
        reorderPreview.targetCategoryId,
        reorderPreview.insertIndex,
      );
    }
    return reorderCategories(
      categories,
      reorderPreview.categoryId,
      reorderPreview.insertIndex,
    );
  }, [categories, reorderPreview, usesOutlineStorage]);

  const commitTaskReorder = useCallback(
    (taskId: ScheduleId, targetGroupId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) {
        setReorderPreview(null);
        return;
      }
      setReorderPreview(null);
      if (usesOutlineStorage && outline != null) {
        const levelCount = hierarchyLevelCount;
        const owner = findOutlineTaskOwner(outline, taskId, levelCount);
        if (owner == null) return;
        const sameParent =
          levelCount === 1 ||
          owner.parentBranchId === targetGroupId;
        if (sameParent) {
          const currentIndex = tasksInOutlineParent(
            outline,
            owner.parentBranchId,
            levelCount,
          ).findIndex((task) => task.id === taskId);
          if (currentIndex === insertIndex) return;
          commitDocument((current) => ({
            ...current,
            outline: reorderTaskInOutlineParent(
              current.outline ?? [],
              taskId,
              insertIndex,
              levelCount,
            ),
          }));
          return;
        }
        if (!hierarchyAligned) return;
        const next = moveTaskToOutlineParent(
          outline,
          taskId,
          targetGroupId,
          insertIndex,
          levelCount,
        );
        commitDocument((current) => ({ ...current, outline: next }));
        return;
      }
      const owner = findTaskOwner(categories, taskId);
      if (owner == null) return;
      if (owner.groupId === targetGroupId) {
        const currentIndex = taskIndexInGroup(categories, taskId);
        if (currentIndex == null || currentIndex === insertIndex) return;
        commitCategories((prev) =>
          reorderTaskInGroup(prev, taskId, insertIndex),
        );
        return;
      }
      if (!hierarchyAligned) return;
      const next = moveTaskToGroup(
        categories,
        taskId,
        targetGroupId,
        insertIndex,
      );
      if (next === categories) return;
      commitCategories(() => next);
    },
    [
      blockDocumentEditsRef,
      categories,
      commitCategories,
      commitDocument,
      hierarchyAligned,
      hierarchyLevelCount,
      outline,
      setReorderPreview,
      usesOutlineStorage,
    ],
  );

  const commitCategoryReorder = useCallback(
    (categoryId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) {
        setReorderPreview(null);
        return;
      }
      const currentIndex = categoryIndex(categories, categoryId);
      setReorderPreview(null);
      if (currentIndex == null || currentIndex === insertIndex) return;
      commitCategories((prev) => reorderCategories(prev, categoryId, insertIndex));
    },
    [blockDocumentEditsRef, categories, commitCategories, setReorderPreview],
  );

  const commitGroupReorder = useCallback(
    (
      groupId: ScheduleId,
      targetCategoryId: ScheduleId,
      insertIndex: number,
    ) => {
      if (blockDocumentEditsRef?.current) {
        setReorderPreview(null);
        return;
      }
      setReorderPreview(null);
      const next = moveGroupToCategory(
        categories,
        groupId,
        targetCategoryId,
        insertIndex,
      );
      if (next === categories) return;
      commitCategories(() => next);
    },
    [blockDocumentEditsRef, categories, commitCategories, setReorderPreview],
  );

  return {
    displayOutline,
    displayCategories,
    commitTaskReorder,
    commitCategoryReorder,
    commitGroupReorder,
  };
}

export type UseReorderInsertMarkerYParams = {
  reorderPreview: ReorderPreview | null;
  displayCategories: Category[];
  visibleRows: VisibleRow[];
  rowHeight: number;
};

export function useReorderInsertMarkerY({
  reorderPreview,
  displayCategories,
  visibleRows,
  rowHeight,
}: UseReorderInsertMarkerYParams) {
  return useMemo(() => {
    if (reorderPreview == null) return null;
    if (reorderPreview.kind === "category") {
      const spans = visibleCategorySpans(displayCategories, visibleRows, rowHeight);
      if (spans == null) return null;
      return categoryInsertMarkerY(reorderPreview.insertIndex, spans);
    }
    if (reorderPreview.kind === "group") {
      const spans = visibleGroupSpans(
        displayCategories,
        reorderPreview.targetCategoryId,
        visibleRows,
        rowHeight,
      );
      if (spans == null) return null;
      return groupInsertMarkerY(reorderPreview.insertIndex, spans);
    }
    const owner = findTaskOwner(displayCategories, reorderPreview.taskId);
    if (owner == null) return null;
    const groupRows = visibleGroupTaskRows(
      displayCategories,
      reorderPreview.targetGroupId,
      visibleRows,
    );
    if (groupRows == null) return null;
    return insertMarkerY(
      reorderPreview.insertIndex,
      rowHeight,
      groupRows,
    );
  }, [displayCategories, reorderPreview, rowHeight, visibleRows]);
}
