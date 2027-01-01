// 責務: タスクの追加、複製、削除を文書へ反映する。
import { useCallback, type Dispatch, type SetStateAction } from "react";
import { defaultStatusId, type StatusItem } from "../../../core/catalog/statusCatalog";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import type {
  DocumentCommit,
  DocumentCommitControls,
} from "../../../core/schedule/documentCommit";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import {
  collectTasksFromDocument,
  findTaskInDocument,
} from "../../../core/schedule/hierarchy";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleFieldDef,
  type ScheduleId,
  type Task,
} from "../../../core/schedule/types";
import { defaultFieldValuesForNewTask } from "../../catalogs/model/fieldDefinitionEdit";
import {
  brokenLinkTaskIds,
  brokenLinkTaskIdsFromTasks,
} from "../../dependency-line/model/dependencyGraph";
import { removeConnectionsForDeletedTasks } from "../../dependency-line/model/connectionGraph";
import { relaxFiltersForNewTask } from "../../filter/model/taskFilters";
import {
  collectOutlineIds,
  insertTaskInOutline,
  outlineAfterDuplicate,
  removeTaskFromOutline,
} from "../../hierarchy-edit/model/outlineTasks";
import {
  categoryCollapseKey,
  groupCollapseKey,
} from "../../row/model/rows";
import {
  mergeBubbleRemoval,
  removeBubblesForDeletedRows,
  removeBubblesForDeletedTasks,
} from "../../speech-bubble/model/bubbles";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";
import {
  removeDeletedTasksFromSelection,
  singleTaskSelection,
  type TaskSelectionState,
} from "../model/taskSelection";
import {
  categoriesAfterDuplicate,
  collectScheduleIds,
  findTaskById,
  findTaskOwner,
  insertTask,
  removeTask,
  uniqueScheduleId,
  validateNewTask,
  validateTaskEdit,
  type TaskEditPatch,
} from "../model/tasks";

export type UseTaskEditMutationsParams = {
  commitDocument: DocumentCommit;
  commitCategories: DocumentCommitControls["commitCategories"];
  documentRef: { current: DocumentSnapshot };
  usesOutlineStorage: boolean;
  title: string;
  effectiveFieldDefs: readonly ScheduleFieldDef[];
  statuses: readonly StatusItem[];
  memberMap: Map<MemberId, Member>;
  today: string;
  duplicatingTaskId: ScheduleId | null;
  setDuplicatingTaskId: Dispatch<SetStateAction<ScheduleId | null>>;
  setEditingNoteTaskId: Dispatch<SetStateAction<ScheduleId | null>>;
  setFilters: Dispatch<SetStateAction<ScheduleFilters>>;
  setCollapsed: Dispatch<SetStateAction<ReadonlySet<string>>>;
  setLineageTaskId: Dispatch<SetStateAction<ScheduleId | null>>;
  setTaskSelection: Dispatch<SetStateAction<TaskSelectionState>>;
};

export function useTaskEditMutations({
  commitDocument,
  commitCategories,
  documentRef,
  usesOutlineStorage,
  title,
  effectiveFieldDefs,
  statuses,
  memberMap,
  today,
  duplicatingTaskId,
  setDuplicatingTaskId,
  setEditingNoteTaskId,
  setFilters,
  setCollapsed,
  setLineageTaskId,
  setTaskSelection,
}: UseTaskEditMutationsParams) {
  const addTask = useCallback(
    (input: {
      name: string;
      start: string;
      end: string;
      category: string;
      group: string;
      parentBranchId?: ScheduleId;
    }) => {
      const current = documentRef.current;
      const currentCategories = current.categories;
      if (
        usesOutlineStorage &&
        current.outline != null &&
        current.levels != null
      ) {
        const levelCount = current.levels.length;
        const parentBranchId =
          levelCount === 1 ? null : input.parentBranchId ?? null;
        if (levelCount > 1 && parentBranchId == null) return null;
        if (!input.name.trim()) return null;
        const taken = collectScheduleIds(
          currentCategories,
          current.milestoneGroups,
          current.milestones,
        );
        for (const outlineId of collectOutlineIds(current.outline)) {
          taken.add(outlineId);
        }
        const name = input.name.trim();
        const id = uniqueScheduleId(taken);
        const fieldValues = defaultFieldValuesForNewTask(effectiveFieldDefs);
        const task: Task = {
          id,
          name,
          start: input.start,
          end: input.end,
          assigneeIds: [],
          status: defaultStatusId(statuses),
          progress: 0,
          confidence: "tentative",
          predecessors: [],
          milestoneId: null,
          ...(fieldValues != null ? { fieldValues } : {}),
        };
        commitDocument((doc) => ({
          ...doc,
          outline: insertTaskInOutline(
            doc.outline ?? [],
            task,
            parentBranchId,
            levelCount,
          ),
        }));
        setFilters((prev) =>
          relaxFiltersForNewTask(prev, task, today, memberMap, undefined, statuses, effectiveFieldDefs),
        );
        setLineageTaskId(null);
        setTaskSelection(singleTaskSelection(id));
        setDuplicatingTaskId(null);
        return id;
      }
      if (validateNewTask(input, currentCategories)) return null;
      const name = input.name.trim();
      const id = uniqueScheduleId(
        collectScheduleIds(
          currentCategories,
          current.milestoneGroups,
          current.milestones,
        ),
      );
      const fieldValues = defaultFieldValuesForNewTask(effectiveFieldDefs);
      const task: Task = {
        id,
        name,
        start: input.start,
        end: input.end,
        assigneeIds: [],
        status: defaultStatusId(statuses),
        progress: 0,
        confidence: "tentative",
        predecessors: [],
        milestoneId: null,
        ...(fieldValues != null ? { fieldValues } : {}),
      };
      const place = { category: input.category, group: input.group };
      const category = currentCategories.find((item) => item.name === place.category);
      const group = category?.groups.find((item) => item.name === place.group);
      commitCategories((prev) => insertTask(prev, task, place));
      setCollapsed((prev) => {
        const next = new Set(prev);
        if (category) next.delete(categoryCollapseKey(category.id));
        if (group) next.delete(groupCollapseKey(group.id));
        return next;
      });
      setFilters((prev) =>
        relaxFiltersForNewTask(prev, task, today, memberMap, undefined, statuses, effectiveFieldDefs),
      );
      setLineageTaskId(null);
      setTaskSelection(singleTaskSelection(id));
      setDuplicatingTaskId(null);
      return id;
    },
    [commitCategories, commitDocument, documentRef, effectiveFieldDefs, memberMap, statuses, today, usesOutlineStorage],
  );

  const duplicateTask = useCallback(
    (patch: TaskEditPatch): { ok: true; id: ScheduleId } | { ok: false; error: string } => {
      if (duplicatingTaskId == null) {
        return { ok: false, error: "複製元のタスクがありません。" };
      }
      const roundedProgress = Math.round(patch.progress);
      const fieldError = validateTaskEdit({
        name: patch.name,
        start: patch.start,
        end: patch.end,
        progress: roundedProgress,
      });
      if (fieldError) return { ok: false, error: fieldError };
      const current = documentRef.current;
      const taken = collectScheduleIds(
        current.categories,
        current.milestoneGroups,
        current.milestones,
      );
      if (current.outline != null) {
        for (const outlineId of collectOutlineIds(current.outline)) {
          taken.add(outlineId);
        }
      }
      const id = uniqueScheduleId(taken);
      if (
        usesOutlineStorage &&
        current.outline != null &&
        current.levels != null
      ) {
        const result = outlineAfterDuplicate(
          current.outline,
          current.milestones,
          title,
          duplicatingTaskId,
          id,
          { ...patch, progress: roundedProgress },
          current.levels.length,
        );
        if (!result.ok) return { ok: false, error: result.message };
        const saved = findTaskInDocument(
          current.categories,
          result.outline,
          id,
        );
        commitDocument((doc) => ({
          ...doc,
          outline: result.outline,
        }));
        if (saved) {
          const tasks = collectTasksFromDocument({
            schemaVersion: SCHEDULE_SCHEMA_VERSION,
            title,
            categories: current.categories,
            milestoneGroups: current.milestoneGroups,
            milestones: current.milestones,
            levels: current.levels,
            outline: result.outline,
          });
          setFilters((prev) =>
            relaxFiltersForNewTask(
              prev,
              saved,
              today,
              memberMap,
              brokenLinkTaskIdsFromTasks(tasks),
              statuses,
              effectiveFieldDefs,
            ),
          );
        }
        setLineageTaskId(null);
        setTaskSelection(singleTaskSelection(id));
        setDuplicatingTaskId(null);
        return { ok: true, id };
      }
      const result = categoriesAfterDuplicate(
        current.categories,
        current.milestones,
        title,
        duplicatingTaskId,
        id,
        { ...patch, progress: roundedProgress },
      );
      if (!result.ok) return { ok: false, error: result.message };
      const owner = findTaskOwner(current.categories, duplicatingTaskId);
      const saved = findTaskById(result.categories, id);
      commitDocument((doc) => ({
        ...doc,
        categories: result.categories,
      }));
      if (owner) {
        setCollapsed((prev) => {
          const next = new Set(prev);
          next.delete(categoryCollapseKey(owner.categoryId));
          next.delete(groupCollapseKey(owner.groupId));
          return next;
        });
      }
      if (saved) {
        setFilters((prev) =>
          relaxFiltersForNewTask(
            prev,
            saved,
            today,
            memberMap,
            brokenLinkTaskIds(result.categories),
            statuses,
            effectiveFieldDefs,
          ),
        );
      }
      setLineageTaskId(null);
      setTaskSelection(singleTaskSelection(id));
      setDuplicatingTaskId(null);
      return { ok: true, id };
    },
    [
      commitCategories,
      commitDocument,
      documentRef,
      duplicatingTaskId,
      memberMap,
      statuses,
      title,
      today,
      usesOutlineStorage,
    ],
  );

  const deleteTask = useCallback(
    (taskId: ScheduleId) => {
      const deleted = new Set<ScheduleId>([taskId]);
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: removeTaskFromOutline(current.outline ?? [], taskId),
          connections: removeConnectionsForDeletedTasks(
            current.connections,
            deleted,
          ),
          bubbles: mergeBubbleRemoval(
            current.bubbles,
            (value) => removeBubblesForDeletedRows(value, deleted),
            (value) => removeBubblesForDeletedTasks(value, deleted),
          ),
        }));
      } else {
        commitDocument((current) => ({
          ...current,
          categories: removeTask(current.categories, taskId),
          connections: removeConnectionsForDeletedTasks(
            current.connections,
            deleted,
          ),
          bubbles: mergeBubbleRemoval(
            current.bubbles,
            (value) => removeBubblesForDeletedRows(value, deleted),
            (value) => removeBubblesForDeletedTasks(value, deleted),
          ),
        }));
      }
      setTaskSelection((current) =>
        removeDeletedTasksFromSelection(current, deleted),
      );
      setDuplicatingTaskId((current) => (current === taskId ? null : current));
      setEditingNoteTaskId((current) => (current === taskId ? null : current));
      setLineageTaskId((current) => (current === taskId ? null : current));
    },
    [commitDocument, usesOutlineStorage],
  );

  const deleteTasks = useCallback(
    (taskIds: readonly ScheduleId[]) => {
      if (taskIds.length === 0) return;
      const deleted = new Set(taskIds);
      if (usesOutlineStorage) {
        commitDocument((current) => {
          let nextOutline = current.outline ?? [];
          for (const taskId of taskIds) {
            nextOutline = removeTaskFromOutline(nextOutline, taskId);
          }
          return {
            ...current,
            outline: nextOutline,
            connections: removeConnectionsForDeletedTasks(
              current.connections,
              deleted,
            ),
            bubbles: mergeBubbleRemoval(
              current.bubbles,
              (value) => removeBubblesForDeletedRows(value, deleted),
              (value) => removeBubblesForDeletedTasks(value, deleted),
            ),
          };
        });
      } else {
        commitDocument((current) => {
          let nextCategories = current.categories;
          for (const taskId of taskIds) {
            nextCategories = removeTask(nextCategories, taskId);
          }
          return {
            ...current,
            categories: nextCategories,
            connections: removeConnectionsForDeletedTasks(
              current.connections,
              deleted,
            ),
            bubbles: mergeBubbleRemoval(
              current.bubbles,
              (value) => removeBubblesForDeletedRows(value, deleted),
              (value) => removeBubblesForDeletedTasks(value, deleted),
            ),
          };
        });
      }
      setTaskSelection((current) =>
        removeDeletedTasksFromSelection(current, deleted),
      );
      setDuplicatingTaskId((current) =>
        current != null && deleted.has(current) ? null : current,
      );
      setEditingNoteTaskId((current) =>
        current != null && deleted.has(current) ? null : current,
      );
      setLineageTaskId((current) =>
        current != null && deleted.has(current) ? null : current,
      );
    },
    [commitDocument, usesOutlineStorage],
  );

  return {
    addTask,
    duplicateTask,
    deleteTask,
    deleteTasks,
  };
}
