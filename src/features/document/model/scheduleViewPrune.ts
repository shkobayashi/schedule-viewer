// 責務: 文書差し替えのあと、残っているタスク選択、系統の起点、吹き出し選択を返す。
import { lineageTaskIdsFromTasks } from "../../filter/model/dependencies";
import { collectTasksFromDocument } from "../../../core/schedule/hierarchy";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import {
  pruneTaskSelection,
  type TaskSelectionState,
} from "../../task-edit/model/taskSelection";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleId,
} from "../../../core/schedule/types";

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

export function pruneBubbleSelectionForDocument(
  snapshot: DocumentSnapshot,
  currentBubbleIds: readonly ScheduleId[],
): ScheduleId[] {
  const liveIds = new Set(snapshot.bubbles?.map((bubble) => bubble.id) ?? []);
  return currentBubbleIds.filter((id) => liveIds.has(id));
}
