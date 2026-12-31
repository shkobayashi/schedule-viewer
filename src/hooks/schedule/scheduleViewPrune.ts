import { lineageTaskIdsFromTasks } from "../../features/filter/model/dependencies";
import { collectTasksFromDocument } from "../../core/schedule/hierarchy";
import type { DocumentSnapshot } from "../../core/schedule/history";
import {
  pruneTaskSelection,
  type TaskSelectionState,
} from "../../features/task-edit/model/taskSelection";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleId,
} from "../../core/schedule/types";

export type PruneSelectionLineageResult = {
  taskSelection: TaskSelectionState;
  lineageTaskId: ScheduleId | null;
  clearLineageIncludesConnections: boolean;
};

export function pruneSelectionAndLineageForDocument(
  snapshot: DocumentSnapshot,
  currentSelection: TaskSelectionState,
  currentLineageTaskId: ScheduleId | null,
): PruneSelectionLineageResult {
  const taskSelection = pruneTaskSelection(
    snapshot.categories,
    snapshot.outline,
    currentSelection,
  );
  if (currentLineageTaskId == null) {
    return {
      taskSelection,
      lineageTaskId: null,
      clearLineageIncludesConnections: false,
    };
  }
  const tasks = collectTasksFromDocument({
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: snapshot.title,
    categories: snapshot.categories,
    milestoneGroups: snapshot.milestoneGroups,
    milestones: snapshot.milestones,
    levels: snapshot.levels,
    outline: snapshot.outline,
  });
  const ok = lineageTaskIdsFromTasks(tasks, currentLineageTaskId);
  return {
    taskSelection,
    lineageTaskId: ok ? currentLineageTaskId : null,
    clearLineageIncludesConnections: !ok,
  };
}
