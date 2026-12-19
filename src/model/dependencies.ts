import { LAYOUT_BAR_HEIGHT } from "./layoutSizes";
import {
  validateDependencyCycles,
  validatePredecessorRefs,
  type ValidationIssue,
} from "./scheduleSemantics";
import { forEachTask, mapTasks } from "./taskTraversal";
import { type TaskRef } from "./taskRef";
import { SCHEDULE_SCHEMA_VERSION, type Category, type ScheduleId, type Task, type TaskConnection } from "./types";
import { formatValidationErrors } from "./validateSchedule";

export type { TaskRef } from "./taskRef";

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

/** 矢印の頭の長さ。画面の Arrow と書き出しの marker と揃える。 */
export const LINK_POINTER_LENGTH = 7;

/** 後続バーの左に残す水平区間。頭がバーに隠れない長さ。 */
export const LINK_ARROW_CLEARANCE = LINK_POINTER_LENGTH + 3;

const LINK_ELBOW = 12;
const LINK_STUB = 8;
const LINK_LANE_GAP = 4;

/**
 * 先行バー右端から後続バー左端への折れ線。
 * 最後の区間は右向きで、頭が後続バーの外に収まる。
 * 右へ出る余地が足りないときは、先行バーの外側を回ってから左端へ入る。
 */
export function linkPoints(
  fromRight: number,
  fromY: number,
  toLeft: number,
  toY: number,
  barHeight = LAYOUT_BAR_HEIGHT,
): number[] {
  const sameRow = Math.abs(fromY - toY) < 1;
  if (toLeft - fromRight >= LINK_ARROW_CLEARANCE) {
    if (sameRow) return [fromRight, fromY, toLeft, toY];
    const elbow = Math.min(fromRight + LINK_ELBOW, toLeft - LINK_ARROW_CLEARANCE);
    if (elbow <= fromRight + 0.5) {
      return [fromRight, fromY, fromRight, toY, toLeft, toY];
    }
    return [fromRight, fromY, elbow, fromY, elbow, toY, toLeft, toY];
  }
  const laneDir = sameRow ? -1 : Math.sign(toY - fromY);
  const laneY = fromY + laneDir * (barHeight / 2 + LINK_LANE_GAP);
  const exitX = fromRight + LINK_STUB;
  const approachX = toLeft - LINK_ARROW_CLEARANCE;
  return [
    fromRight,
    fromY,
    exitX,
    fromY,
    exitX,
    laneY,
    approachX,
    laneY,
    approachX,
    toY,
    toLeft,
    toY,
  ];
}

/** 折れ線または円弧標本の経路長に沿った点（`ratio` 0〜1）。`side` は使わない。 */
export function pointOnPolylineAtRatio(
  points: readonly number[],
  ratio: number,
): { x: number; y: number } | null {
  if (points.length < 4 || !Number.isFinite(ratio)) return null;
  const clamped = Math.max(0, Math.min(1, ratio));
  const segments: { len: number; x1: number; y1: number; x2: number; y2: number }[] =
    [];
  let total = 0;
  for (let i = 2; i < points.length; i += 2) {
    const x1 = points[i - 2]!;
    const y1 = points[i - 1]!;
    const x2 = points[i]!;
    const y2 = points[i + 1]!;
    const len = Math.hypot(x2 - x1, y2 - y1);
    segments.push({ len, x1, y1, x2, y2 });
    total += len;
  }
  if (total === 0) {
    return { x: points[0]!, y: points[1]! };
  }
  let dist = clamped * total;
  for (const seg of segments) {
    if (dist <= seg.len || seg === segments[segments.length - 1]) {
      const t = seg.len === 0 ? 0 : Math.min(1, dist / seg.len);
      return {
        x: seg.x1 + t * (seg.x2 - seg.x1),
        y: seg.y1 + t * (seg.y2 - seg.y1),
      };
    }
    dist -= seg.len;
  }
  const last = segments[segments.length - 1]!;
  return { x: last.x2, y: last.y2 };
}

/** 描いた線より広い当たり。重なったときはこの距離以内で一番近い 1 本。 */
export const LINK_HIT_DISTANCE = 8;

export type LinkPolyline = {
  fromId: ScheduleId;
  toId: ScheduleId;
  points: number[];
  /** 省略時は終わってから始まる前後の線。 */
  kind?: "predecessor" | "connection";
};

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function pointToPolylineDistance(
  px: number,
  py: number,
  points: readonly number[],
): number {
  if (points.length < 4) {
    if (points.length < 2) return Infinity;
    return Math.hypot(px - points[0]!, py - points[1]!);
  }
  let best = Infinity;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const distance = pointToSegmentDistance(
      px,
      py,
      points[i]!,
      points[i + 1]!,
      points[i + 2]!,
      points[i + 3]!,
    );
    if (distance < best) best = distance;
  }
  return best;
}

/** 閾値以内でポインタに一番近い線。無ければ null。 */
export function nearestLinkHit(
  links: readonly LinkPolyline[],
  x: number,
  y: number,
  maxDistance = LINK_HIT_DISTANCE,
): LinkPolyline | null {
  let best: LinkPolyline | null = null;
  let bestDistance = maxDistance;
  for (const link of links) {
    const distance = pointToPolylineDistance(x, y, link.points);
    if (distance < bestDistance || (distance === bestDistance && best == null)) {
      if (distance <= maxDistance) {
        best = link;
        bestDistance = distance;
      }
    }
  }
  return best;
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
