// 責務: タスクの編集、複製、ノートのダイアログ開閉と対象を保持する。
import { useCallback, useMemo, useState } from "react";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { findTaskInDocument } from "../../../core/schedule/hierarchy";
import type {
  Category,
  OutlineRoot,
  ScheduleId,
  Task,
} from "../../../core/schedule/types";

export type UseTaskEditDialogsParams = {
  categories: Category[];
  outline: OutlineRoot | undefined;
  selectTask: (id: ScheduleId | null) => void;
};

export function useTaskEditDialogs({
  categories,
  outline,
  selectTask,
}: UseTaskEditDialogsParams) {
  const [duplicatingTaskId, setDuplicatingTaskId] = useState<ScheduleId | null>(
    null,
  );
  const [editingNoteTaskId, setEditingNoteTaskId] = useState<ScheduleId | null>(
    null,
  );

  const pruneTaskEditDialogsForDocument = useCallback(
    (snapshot: DocumentSnapshot) => {
      setDuplicatingTaskId((current) =>
        current != null &&
        findTaskInDocument(snapshot.categories, snapshot.outline, current)
          ? current
          : null,
      );
      setEditingNoteTaskId((current) =>
        current != null &&
        findTaskInDocument(snapshot.categories, snapshot.outline, current)
          ? current
          : null,
      );
    },
    [],
  );

  const openEditDialog = useCallback(
    (task: Task) => {
      setDuplicatingTaskId(null);
      selectTask(task.id);
    },
    [selectTask],
  );

  const openDuplicateDialog = useCallback((taskId: ScheduleId) => {
    setEditingNoteTaskId(null);
    setDuplicatingTaskId(taskId);
  }, []);

  const closeDuplicateDialog = useCallback(() => {
    setDuplicatingTaskId(null);
  }, []);

  const openTaskNoteDialog = useCallback((taskId: ScheduleId) => {
    setEditingNoteTaskId(taskId);
  }, []);

  const closeTaskNoteDialog = useCallback(() => {
    setEditingNoteTaskId(null);
  }, []);

  const duplicatingTask = useMemo(
    () => findTaskInDocument(categories, outline, duplicatingTaskId),
    [categories, duplicatingTaskId, outline],
  );

  const editingNoteTask = useMemo(
    () => findTaskInDocument(categories, outline, editingNoteTaskId),
    [categories, editingNoteTaskId, outline],
  );

  return {
    duplicatingTaskId,
    setDuplicatingTaskId,
    setEditingNoteTaskId,
    pruneTaskEditDialogsForDocument,
    openEditDialog,
    openDuplicateDialog,
    closeDuplicateDialog,
    openTaskNoteDialog,
    closeTaskNoteDialog,
    duplicatingTask,
    editingNoteTask,
  };
}
