// 責務: タスクの日付、内容、タグ、TODO、追加項目、確度、ノート、一括編集の確定を行う。
import { useCallback } from "react";
import { parseDate } from "../../../shared/date/dates";
import { addDays, isoDate } from "../../../shared/date/utcDays";
import type {
  DocumentCommit,
  DocumentCommitControls,
} from "../../../core/schedule/documentCommit";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { findTaskInDocument } from "../../../core/schedule/hierarchy";
import { applyTaskNote } from "../../../core/schedule/taskNote";
import {
  setTaskTodosInOutline,
  setTaskTodosOnCategories,
} from "../../../core/schedule/taskTodos";
import {
  fieldDefByKey,
  parseTaskFieldInput,
  setTaskFieldValueInOutline,
  setTaskFieldValueOnCategories,
} from "../../../core/schedule/taskFields";
import type {
  ScheduleFieldDef,
  ScheduleId,
  Task,
  TaskTodoItem,
} from "../../../core/schedule/types";
import {
  addTaskTagInOutline,
  mapAllTasksInOutline,
  outlineAfterTaskEdit,
  removeTaskTagInOutline,
} from "../../hierarchy-edit/model/outlineTasks";
import {
  applyBulkTaskEdit,
  applyBulkTaskEditOutline,
  type BulkTaskDraft,
} from "../model/bulkTaskEdit";
import {
  addTaskTag,
  categoriesAfterTaskEdit,
  mapTasks,
  removeTaskTag,
  validateTaskEdit,
  type TaskEditPatch,
} from "../model/tasks";

export type UseTaskEditCommitParams = {
  commitDocument: DocumentCommit;
  commitCategories: DocumentCommitControls["commitCategories"];
  documentRef: { current: DocumentSnapshot };
  usesOutlineStorage: boolean;
  title: string;
  effectiveFieldDefs: readonly ScheduleFieldDef[];
};

export function useTaskEditCommit({
  commitDocument,
  commitCategories,
  documentRef,
  usesOutlineStorage,
  title,
  effectiveFieldDefs,
}: UseTaskEditCommitParams) {
  const moveTaskByDays = useCallback(
    (taskId: ScheduleId, deltaDays: number) => {
      if (deltaDays === 0) return;
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], (task) => {
            if (task.id !== taskId) return task;
            return {
              ...task,
              start: isoDate(addDays(parseDate(task.start), deltaDays)),
              end: isoDate(addDays(parseDate(task.end), deltaDays)),
            };
          }),
        }));
        return;
      }
      commitCategories((prev) =>
        mapTasks(prev, (task) => {
          if (task.id !== taskId) return task;
          return {
            ...task,
            start: isoDate(addDays(parseDate(task.start), deltaDays)),
            end: isoDate(addDays(parseDate(task.end), deltaDays)),
          };
        }),
      );
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const moveSelectedTasksByDays = useCallback(
    (taskIds: readonly ScheduleId[], deltaDays: number) => {
      if (deltaDays === 0 || taskIds.length === 0) return;
      const idSet = new Set(taskIds);
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], (task) => {
            if (!idSet.has(task.id)) return task;
            return {
              ...task,
              start: isoDate(addDays(parseDate(task.start), deltaDays)),
              end: isoDate(addDays(parseDate(task.end), deltaDays)),
            };
          }),
        }));
        return;
      }
      commitCategories((prev) =>
        mapTasks(prev, (task) => {
          if (!idSet.has(task.id)) return task;
          return {
            ...task,
            start: isoDate(addDays(parseDate(task.start), deltaDays)),
            end: isoDate(addDays(parseDate(task.end), deltaDays)),
          };
        }),
      );
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const setTaskStart = useCallback(
    (taskId: ScheduleId, start: string) => {
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], (task) => {
            if (task.id !== taskId) return task;
            const end = start > task.end ? start : task.end;
            return { ...task, start, end };
          }),
        }));
        return;
      }
      commitCategories((prev) =>
        mapTasks(prev, (task) => {
          if (task.id !== taskId) return task;
          const end = start > task.end ? start : task.end;
          return { ...task, start, end };
        }),
      );
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const setTaskEnd = useCallback(
    (taskId: ScheduleId, end: string) => {
      const update = (task: Task) => {
        if (task.id !== taskId) return task;
        const next = end < task.start ? task.start : end;
        return { ...task, end: next };
      };
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const shiftTaskEndByDays = useCallback(
    (taskId: ScheduleId, deltaDays: number) => {
      if (deltaDays === 0) return;
      const update = (task: Task) => {
        if (task.id !== taskId) return task;
        const end = isoDate(addDays(parseDate(task.end), deltaDays));
        const next = end < task.start ? task.start : end;
        return { ...task, end: next };
      };
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const setTaskConfidence = useCallback(
    (taskId: ScheduleId, confidence: Task["confidence"]) => {
      const update = (task: Task) =>
        task.id === taskId ? { ...task, confidence } : task;
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const saveTaskNote = useCallback(
    (taskId: ScheduleId, rawNote: string) => {
      const update = (task: Task) =>
        task.id === taskId ? applyTaskNote(task, rawNote) : task;
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const applyTaskPatch = useCallback(
    (taskId: ScheduleId, patch: TaskEditPatch): string | null => {
      const roundedProgress = Math.round(patch.progress);
      const fieldError = validateTaskEdit({
        name: patch.name,
        start: patch.start,
        end: patch.end,
        progress: roundedProgress,
      });
      if (fieldError) {
        return fieldError;
      }
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        const result = outlineAfterTaskEdit(
          current.outline,
          current.milestones,
          title,
          taskId,
          { ...patch, progress: roundedProgress },
        );
        if (!result.ok) return result.message;
        commitDocument((doc) => ({ ...doc, outline: result.outline }));
        return null;
      }
      const result = categoriesAfterTaskEdit(
        current.categories,
        current.milestones,
        title,
        taskId,
        { ...patch, progress: roundedProgress },
      );
      if (!result.ok) return result.message;
      commitCategories(() => result.categories);
      return null;
    },
    [commitCategories, commitDocument, documentRef, title, usesOutlineStorage],
  );

  const appendTaskTag = useCallback(
    (taskId: ScheduleId, rawTag: string): string | null => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        let duplicate = false;
        commitDocument((doc) => {
          const result = addTaskTagInOutline(doc.outline ?? [], taskId, rawTag);
          duplicate = result.duplicate;
          return { ...doc, outline: result.outline };
        });
        if (duplicate) return "このタスクには、同じタグが付いています。";
        return null;
      }
      let duplicate = false;
      commitCategories((prev) => {
        const result = addTaskTag(prev, taskId, rawTag);
        duplicate = result.duplicate;
        return result.categories;
      });
      if (duplicate) return "このタスクには、同じタグが付いています。";
      return null;
    },
    [commitCategories, commitDocument, documentRef, usesOutlineStorage],
  );

  const setTaskFieldValue = useCallback(
    (taskId: ScheduleId, fieldKey: string, raw: string): string | null => {
      const current = documentRef.current;
      const def = fieldDefByKey(effectiveFieldDefs, fieldKey);
      if (def == null) {
        return "追加項目の定義がありません";
      }
      const parsed = parseTaskFieldInput(def, raw);
      if (!parsed.ok) return parsed.message;
      const task = findTaskInDocument(
        current.categories,
        current.outline,
        taskId,
      );
      if (task == null) return "タスクがありません";
      const currentValue = task.fieldValues?.[fieldKey];
      const nextValue = parsed.value;
      if (currentValue === nextValue) return null;
      if (currentValue === undefined && nextValue === undefined) return null;
      if (usesOutlineStorage && current.outline != null) {
        commitDocument((doc) => ({
          ...doc,
          outline: setTaskFieldValueInOutline(
            doc.outline ?? [],
            taskId,
            def,
            nextValue,
          ),
        }));
        return null;
      }
      commitCategories((prev) =>
        setTaskFieldValueOnCategories(prev, taskId, def, nextValue),
      );
      return null;
    },
    [
      commitCategories,
      commitDocument,
      documentRef,
      effectiveFieldDefs,
      usesOutlineStorage,
    ],
  );

  const setTaskTodos = useCallback(
    (taskId: ScheduleId, items: TaskTodoItem[]) => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        commitDocument((doc) => ({
          ...doc,
          outline: setTaskTodosInOutline(doc.outline ?? [], taskId, items),
        }));
        return null;
      }
      commitCategories((prev) =>
        setTaskTodosOnCategories(prev, taskId, items),
      );
      return null;
    },
    [commitCategories, commitDocument, documentRef, usesOutlineStorage],
  );

  const dropTaskTag = useCallback(
    (taskId: ScheduleId, tag: string) => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        commitDocument((doc) => ({
          ...doc,
          outline: removeTaskTagInOutline(doc.outline ?? [], taskId, tag),
        }));
        return;
      }
      commitCategories((prev) => removeTaskTag(prev, taskId, tag));
    },
    [commitCategories, commitDocument, documentRef, usesOutlineStorage],
  );

  const applyBulkTaskDraft = useCallback(
    (taskIds: readonly ScheduleId[], draft: BulkTaskDraft): string | null => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        const result = applyBulkTaskEditOutline(
          current.outline,
          current.milestones,
          title,
          taskIds,
          draft,
        );
        if (!result.ok) return result.message;
        commitDocument((doc) => ({
          ...doc,
          outline: result.outline,
        }));
        return null;
      }
      const result = applyBulkTaskEdit(
        current.categories,
        current.milestones,
        title,
        taskIds,
        draft,
      );
      if (!result.ok) return result.message;
      commitDocument((doc) => ({
        ...doc,
        categories: result.categories,
      }));
      return null;
    },
    [commitDocument, documentRef, title, usesOutlineStorage],
  );

  return {
    moveTaskByDays,
    moveSelectedTasksByDays,
    setTaskStart,
    setTaskEnd,
    shiftTaskEndByDays,
    setTaskConfidence,
    saveTaskNote,
    applyTaskPatch,
    appendTaskTag,
    setTaskFieldValue,
    setTaskTodos,
    dropTaskTag,
    applyBulkTaskDraft,
  };
}
