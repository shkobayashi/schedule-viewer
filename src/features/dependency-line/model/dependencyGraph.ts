// 責務: 前後の依存の破綻、見えているリンク、本数、先行の追加と削除を扱う。
import {
  validateDependencyCycles,
  validatePredecessorRefs,
  type ValidationIssue,
} from "../../../core/schedule/scheduleSemantics";
import { forEachTask, mapTasks } from "../../../core/schedule/taskTraversal";
import {
  SCHEDULE_SCHEMA_VERSION,
  type Category,
  type ScheduleId,
  type Task,
} from "../../../core/schedule/types";
import { formatValidationErrors } from "../../schedule-file/model/validateSchedule";

export type DependencyLink = {
  fromId: ScheduleId;
  toId: ScheduleId;
  broken: boolean;
};

/** 後続の開始日が先行の終了日より前なら、前後が逆転している。同日開始は破綻にしない。 */
export function isBrokenLink(
  predecessor: { end: string },
  successor: { start: string },
): boolean {
  return successor.start < predecessor.end;
}

/** このタスク自身の先行と、このタスクを先行にしている後続の本数。 */
export function dependencyCount(categories: Category[], taskId: ScheduleId): number {
  let count = 0;
  forEachTask(categories, (task) => {
    if (task.id === taskId) count += task.predecessors.length;
    else if (task.predecessors.includes(taskId)) count += 1;
  });
  return count;
}

export function dependencyCountFromTasks(
  tasks: readonly Task[],
  taskId: ScheduleId,
): number {
  let count = 0;
  for (const task of tasks) {
    if (task.id === taskId) count += task.predecessors.length;
    else if (task.predecessors.includes(taskId)) count += 1;
  }
  return count;
}

export function successorIds(categories: Category[], taskId: ScheduleId): ScheduleId[] {
  const ids: ScheduleId[] = [];
  forEachTask(categories, (task) => {
    if (task.predecessors.includes(taskId)) ids.push(task.id);
  });
  return ids;
}

export function successorIdsFromTasks(
  tasks: readonly Task[],
  taskId: ScheduleId,
): ScheduleId[] {
  const ids: ScheduleId[] = [];
  for (const task of tasks) {
    if (task.predecessors.includes(taskId)) ids.push(task.id);
  }
  return ids;
}

function tasksById(categories: Category[]): Map<ScheduleId, Task> {
  const byId = new Map<ScheduleId, Task>();
  forEachTask(categories, (task) => {
    byId.set(task.id, task);
  });
  return byId;
}

/** 破綻した線の先行または後続になっているタスク。 */
export function brokenLinkTaskIds(categories: Category[]): Set<ScheduleId> {
  return brokenLinkTaskIdsFromTasks([...tasksById(categories).values()]);
}

export function brokenLinkTaskIdsFromTasks(
  tasks: readonly Task[],
): Set<ScheduleId> {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const ids = new Set<ScheduleId>();
  for (const task of tasks) {
    for (const predecessorId of task.predecessors) {
      const predecessor = byId.get(predecessorId);
      if (!predecessor || !isBrokenLink(predecessor, task)) continue;
      ids.add(predecessor.id);
      ids.add(task.id);
    }
  }
  return ids;
}

/** フィルタ後の行に先行・後続の両方がいるリンクだけ返す。 */
export function visibleLinksFromTasks(
  tasks: readonly Task[],
  visibleIds: ReadonlySet<ScheduleId>,
): DependencyLink[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const links: DependencyLink[] = [];
  for (const task of tasks) {
    if (!visibleIds.has(task.id)) continue;
    for (const predecessorId of task.predecessors) {
      if (!visibleIds.has(predecessorId)) continue;
      const predecessor = byId.get(predecessorId);
      links.push({
        fromId: predecessorId,
        toId: task.id,
        broken: predecessor ? isBrokenLink(predecessor, task) : false,
      });
    }
  }
  return links;
}

/** フィルタ後の行に先行・後続の両方がいるリンクだけ返す。 */
export function visibleLinks(
  categories: Category[],
  visibleIds: ReadonlySet<ScheduleId>,
): DependencyLink[] {
  const tasks: Task[] = [];
  forEachTask(categories, (task) => {
    tasks.push(task);
  });
  return visibleLinksFromTasks(tasks, visibleIds);
}

export type PredecessorLinkResult =
  | { ok: true; categories: Category[] }
  | { ok: false; message: string };

function duplicatePredecessorIssues(categories: Category[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  categories.forEach((category, ci) => {
    category.groups.forEach((group, gi) => {
      group.tasks.forEach((task, ti) => {
        const seen = new Set<ScheduleId>();
        const taskPath = `/categories/${ci}/groups/${gi}/tasks/${ti}`;
        task.predecessors.forEach((predId, pi) => {
          const predPath = `${taskPath}/predecessors/${pi}`;
          if (predId === task.id) {
            issues.push({
              path: predPath,
              message: "自分自身を先行に指定できません",
            });
          }
          if (seen.has(predId)) {
            issues.push({ path: predPath, message: "先行 ID が重複しています" });
          }
          seen.add(predId);
        });
      });
    });
  });
  return issues;
}

/**
 * 後続の predecessors に先行を足す。
 * 既存の線と循環は保存せず、編集ダイアログと同じ検証文言を返す。
 */
export function tryAddPredecessorLink(
  categories: Category[],
  predecessorId: ScheduleId,
  successorId: ScheduleId,
): PredecessorLinkResult {
  let found = false;
  const next = mapTasks(categories, (task) => {
    if (task.id !== successorId) return task;
    found = true;
    return { ...task, predecessors: [...task.predecessors, predecessorId] };
  });
  if (!found) return { ok: false, message: "後続のタスクがありません。" };

  const candidate: {
    schemaVersion: typeof SCHEDULE_SCHEMA_VERSION;
    title: string;
    milestoneGroups: [];
    categories: Category[];
    milestones: [];
  } = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "link",
    milestoneGroups: [],
    categories: next,
    milestones: [],
  };
  const issues = [
    ...validateDependencyCycles(candidate),
    ...validatePredecessorRefs(candidate),
    ...duplicatePredecessorIssues(next),
  ];
  if (issues.length > 0) {
    return { ok: false, message: formatValidationErrors(issues) };
  }
  return { ok: true, categories: next };
}

/** 後続の predecessors から、その先行だけを外す。 */
export function dropPredecessorLink(
  categories: Category[],
  predecessorId: ScheduleId,
  successorId: ScheduleId,
): Category[] {
  return mapTasks(categories, (task) => {
    if (task.id !== successorId) return task;
    if (!task.predecessors.includes(predecessorId)) return task;
    return {
      ...task,
      predecessors: task.predecessors.filter((id) => id !== predecessorId),
    };
  });
}