import { forEachTask } from "../core/schedule/taskTraversal";
import { type TaskRef } from "../core/schedule/taskRef";
import type {
  Category,
  ScheduleId,
  Task,
  TaskConnection,
} from "../core/schedule/types";

export type { TaskRef } from "../core/schedule/taskRef";

export function listTasks(categories: Category[]): TaskRef[] {
  const tasks: TaskRef[] = [];
  forEachTask(categories, (task, place) => {
    tasks.push({
      id: task.id,
      name: task.name,
      category: place.category,
      group: place.group,
    });
  });
  return tasks;
}

/**
 * 起点から predecessors を遡った先行と、後続を末端まで辿ったタスク。
 * 起点を通らない枝は含めない。起点が無ければ null。
 */
export function lineageTaskIdsFromTasks(
  tasks: readonly Task[],
  rootId: ScheduleId,
): Set<ScheduleId> | null {
  const predecessors = new Map<ScheduleId, ScheduleId[]>();
  const successors = new Map<ScheduleId, ScheduleId[]>();
  let rootExists = false;
  for (const task of tasks) {
    if (task.id === rootId) rootExists = true;
    predecessors.set(task.id, task.predecessors);
    for (const predId of task.predecessors) {
      const next = successors.get(predId);
      if (next) next.push(task.id);
      else successors.set(predId, [task.id]);
    }
  }
  if (!rootExists) return null;

  const ids = new Set<ScheduleId>([rootId]);
  const walk = (nextOf: (id: ScheduleId) => ScheduleId[] | undefined) => {
    const stack = [rootId];
    const seen = new Set<ScheduleId>([rootId]);
    while (stack.length > 0) {
      const id = stack.pop();
      if (id == null) continue;
      for (const other of nextOf(id) ?? []) {
        if (seen.has(other) || !predecessors.has(other)) continue;
        seen.add(other);
        ids.add(other);
        stack.push(other);
      }
    }
  };
  walk((id) => predecessors.get(id));
  walk((id) => successors.get(id));
  return ids;
}

function dependencyReachFromTask(
  predecessors: Map<ScheduleId, ScheduleId[]>,
  successors: Map<ScheduleId, ScheduleId[]>,
  startId: ScheduleId,
): Set<ScheduleId> | null {
  if (!predecessors.has(startId)) return null;
  const ids = new Set<ScheduleId>([startId]);
  const walkFrom = (
    root: ScheduleId,
    nextOf: (id: ScheduleId) => ScheduleId[] | undefined,
  ) => {
    const stack = [root];
    const seen = new Set<ScheduleId>([root]);
    while (stack.length > 0) {
      const id = stack.pop();
      if (id == null) continue;
      for (const other of nextOf(id) ?? []) {
        if (seen.has(other) || !predecessors.has(other)) continue;
        seen.add(other);
        ids.add(other);
        stack.push(other);
      }
    }
  };
  walkFrom(startId, (id) => predecessors.get(id));
  walkFrom(startId, (id) => successors.get(id));
  return ids;
}

/** 起点の前後系統に、繋がりの相手とその前後を届くところまで足す。 */
export function lineageTaskIdsFromTasksWithConnections(
  tasks: readonly Task[],
  connections: readonly TaskConnection[] | undefined,
  rootId: ScheduleId,
): Set<ScheduleId> | null {
  const base = lineageTaskIdsFromTasks(tasks, rootId);
  if (!base || connections == null || connections.length === 0) return base;

  const predecessors = new Map<ScheduleId, ScheduleId[]>();
  const successors = new Map<ScheduleId, ScheduleId[]>();
  for (const task of tasks) {
    predecessors.set(task.id, task.predecessors);
    for (const predId of task.predecessors) {
      const next = successors.get(predId);
      if (next) next.push(task.id);
      else successors.set(predId, [task.id]);
    }
  }

  const partnersByTask = new Map<ScheduleId, ScheduleId[]>();
  for (const connection of connections) {
    const [a, b] = connection.taskIds;
    const listA = partnersByTask.get(a);
    if (listA) listA.push(b);
    else partnersByTask.set(a, [b]);
    const listB = partnersByTask.get(b);
    if (listB) listB.push(a);
    else partnersByTask.set(b, [a]);
  }

  const ids = new Set(base);
  let changed = true;
  while (changed) {
    changed = false;
    const pending: ScheduleId[] = [];
    for (const id of ids) {
      for (const partner of partnersByTask.get(id) ?? []) {
        if (!ids.has(partner)) pending.push(partner);
      }
    }
    for (const partner of pending) {
      ids.add(partner);
      changed = true;
      const reach = dependencyReachFromTask(predecessors, successors, partner);
      if (!reach) continue;
      for (const reached of reach) {
        if (!ids.has(reached)) {
          ids.add(reached);
          changed = true;
        }
      }
    }
  }
  return ids;
}

export function lineageTaskIds(
  categories: Category[],
  rootId: ScheduleId,
): Set<ScheduleId> | null {
  const tasks: Task[] = [];
  forEachTask(categories, (task) => {
    tasks.push(task);
  });
  return lineageTaskIdsFromTasks(tasks, rootId);
}