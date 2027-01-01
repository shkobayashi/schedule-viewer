// 責務: 並べ替えのプレビュー対象を保持し、開始と取り消しを扱う。
import { useCallback, useState } from "react";
import type { ScheduleId } from "../../../core/schedule/types";

export type ReorderPreview =
  | {
      kind: "task";
      taskId: ScheduleId;
      targetGroupId: ScheduleId;
      insertIndex: number;
    }
  | { kind: "category"; categoryId: ScheduleId; insertIndex: number }
  | {
      kind: "group";
      groupId: ScheduleId;
      targetCategoryId: ScheduleId;
      insertIndex: number;
    };

export type UseRowReorderPreviewParams = {
  blockDocumentEditsRef?: { current: boolean };
};

export function useRowReorderPreview({
  blockDocumentEditsRef,
}: UseRowReorderPreviewParams) {
  const [reorderPreview, setReorderPreview] = useState<ReorderPreview | null>(
    null,
  );

  const cancelReorder = useCallback(() => {
    setReorderPreview(null);
  }, [setReorderPreview]);

  const previewTaskReorder = useCallback(
    (taskId: ScheduleId, targetGroupId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) return;
      setReorderPreview({
        kind: "task",
        taskId,
        targetGroupId,
        insertIndex,
      });
    },
    [blockDocumentEditsRef, setReorderPreview],
  );

  const previewCategoryReorder = useCallback(
    (categoryId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) return;
      setReorderPreview({ kind: "category", categoryId, insertIndex });
    },
    [blockDocumentEditsRef, setReorderPreview],
  );

  const previewGroupReorder = useCallback(
    (
      groupId: ScheduleId,
      targetCategoryId: ScheduleId,
      insertIndex: number,
    ) => {
      if (blockDocumentEditsRef?.current) return;
      setReorderPreview({
        kind: "group",
        groupId,
        targetCategoryId,
        insertIndex,
      });
    },
    [blockDocumentEditsRef, setReorderPreview],
  );

  return {
    reorderPreview,
    setReorderPreview,
    cancelReorder,
    previewTaskReorder,
    previewCategoryReorder,
    previewGroupReorder,
  };
}
