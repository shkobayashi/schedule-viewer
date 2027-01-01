// 責務: タスク選択の状態と、クリック・矢印・右クリックでの選択操作と、文書差し替え時の整理を保持する。
import { useCallback, useState } from "react";
import {
  emptyTaskSelection,
  extendSelectionByArrow,
  moveSelectionByArrow,
  primarySelectedTaskId,
  pruneTaskSelection,
  selectTaskClick,
  selectTaskContextMenu,
  singleTaskSelection,
  type TaskClickModifiers,
  type TaskSelectionState,
} from "../../task-edit/model/taskSelection";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export function useScheduleSelection() {
  const [taskSelection, setTaskSelection] = useState<TaskSelectionState>(
    () => emptyTaskSelection(),
  );
  const selectedTaskIds = taskSelection.ids;
  const selectedTaskId = primarySelectedTaskId(taskSelection);

  const selectTask = useCallback((id: ScheduleId | null) => {
    setTaskSelection(id == null ? emptyTaskSelection() : singleTaskSelection(id));
  }, []);

  const selectTaskWithClick = useCallback(
    (
      id: ScheduleId,
      mod: TaskClickModifiers,
      visibleIds: ScheduleId[],
      commandKey: boolean,
    ) => {
      setTaskSelection((prev) =>
        selectTaskClick(visibleIds, prev, id, mod, commandKey),
      );
    },
    [],
  );

  const selectTaskFromContextMenu = useCallback((id: ScheduleId) => {
    setTaskSelection((prev) => selectTaskContextMenu(prev, id));
  }, []);

  const navigateTaskSelection = useCallback(
    (
      rows: VisibleRow[],
      direction: "prev" | "next",
      extend: boolean,
      onAfter?: (next: TaskSelectionState) => void,
    ) => {
      setTaskSelection((prev) => {
        const next = extend
          ? extendSelectionByArrow(rows, prev, direction)
          : moveSelectionByArrow(rows, prev, direction);
        onAfter?.(next);
        return next;
      });
    },
    [],
  );

  const clearSelection = useCallback(() => {
    setTaskSelection(emptyTaskSelection());
  }, []);

  const pruneTaskSelectionForDocument = useCallback(
    (snapshot: DocumentSnapshot) => {
      setTaskSelection((current) =>
        pruneTaskSelection(snapshot.categories, snapshot.outline, current),
      );
    },
    [],
  );

  return {
    taskSelection,
    setTaskSelection,
    selectedTaskIds,
    selectedTaskId,
    selectTask,
    selectTaskWithClick,
    selectTaskFromContextMenu,
    navigateTaskSelection,
    clearSelection,
    pruneTaskSelectionForDocument,
  };
}
