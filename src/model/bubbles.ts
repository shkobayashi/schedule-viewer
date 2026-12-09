import { isOutlineBranch } from "./hierarchy";
import type { ValidationIssue } from "./scheduleSemantics";
import type {
  OutlineRoot,
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
} from "./types";

export function collectRowTargetIds(doc: ScheduleDocument): Set<ScheduleId> {
  const ids = new Set<ScheduleId>();
  for (const category of doc.categories) {
    ids.add(category.id);
    for (const group of category.groups) {
      ids.add(group.id);
      for (const task of group.tasks) {
        ids.add(task.id);
      }
    }
  }
  if (doc.outline != null) {
    walkOutlineRowTargets(doc.outline, ids);
  }
  return ids;
}

function walkOutlineRowTargets(nodes: OutlineRoot, ids: Set<ScheduleId>): void {
  for (const node of nodes) {
    if (isOutlineBranch(node)) {
      ids.add(node.id);
      walkOutlineRowTargets(node.children, ids);
    } else {
      ids.add(node.id);
    }
  }
}

function collectScheduleEntityIds(doc: ScheduleDocument): Set<ScheduleId> {
  const ids = new Set<ScheduleId>();
  for (const group of doc.milestoneGroups) ids.add(group.id);
  for (const milestone of doc.milestones) ids.add(milestone.id);
  for (const category of doc.categories) {
    ids.add(category.id);
    for (const group of category.groups) {
      ids.add(group.id);
      for (const task of group.tasks) ids.add(task.id);
    }
  }
  if (doc.outline != null) {
    const walk = (nodes: OutlineRoot) => {
      for (const node of nodes) {
        if (isOutlineBranch(node)) {
          ids.add(node.id);
          walk(node.children);
        } else {
          ids.add(node.id);
        }
      }
    };
    walk(doc.outline);
  }
  return ids;
}

export function validateBubbles(doc: ScheduleDocument): ValidationIssue[] {
  const bubbles = doc.bubbles;
  if (bubbles == null || bubbles.length === 0) return [];

  const rowIds = collectRowTargetIds(doc);
  const entityIds = collectScheduleEntityIds(doc);
  const bubbleIds = new Set<ScheduleId>();
  const issues: ValidationIssue[] = [];

  for (let i = 0; i < bubbles.length; i += 1) {
    const bubble = bubbles[i]!;
    const base = `/bubbles/${i}`;

    if (bubbleIds.has(bubble.id)) {
      issues.push({
        path: `${base}/id`,
        message: "吹き出し ID が重複しています",
      });
    } else if (entityIds.has(bubble.id)) {
      issues.push({
        path: `${base}/id`,
        message: "吹き出し ID が他の ID と重複しています",
      });
    }
    bubbleIds.add(bubble.id);

    if (bubble.target.kind !== "row") {
      issues.push({
        path: `${base}/target/kind`,
        message: "不明な target の kind です",
      });
    } else if (!rowIds.has(bubble.target.id)) {
      issues.push({
        path: `${base}/target/id`,
        message: "存在しないタスク ID です",
      });
    }

    if (!Number.isFinite(bubble.dx)) {
      issues.push({ path: `${base}/dx`, message: "有限の数である必要があります" });
    }
    if (!Number.isFinite(bubble.dy)) {
      issues.push({ path: `${base}/dy`, message: "有限の数である必要があります" });
    }
    if (!Number.isFinite(bubble.width)) {
      issues.push({
        path: `${base}/width`,
        message: "有限の数である必要があります",
      });
    }
    if (bubble.text.trim().length === 0) {
      issues.push({
        path: `${base}/text`,
        message: "text は空白にできません",
      });
    }
  }
  return issues;
}

export function removeBubblesForDeletedRows(
  bubbles: readonly SpeechBubble[] | undefined,
  deletedIds: ReadonlySet<ScheduleId>,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  const next = bubbles.filter((bubble) => !deletedIds.has(bubble.target.id));
  return next.length > 0 ? [...next] : undefined;
}

export function cloneBubbles(
  bubbles: readonly SpeechBubble[] | undefined,
): SpeechBubble[] | undefined {
  if (bubbles == null) return undefined;
  return bubbles.map((bubble) => ({
    id: bubble.id,
    target: { kind: bubble.target.kind, id: bubble.target.id },
    anchor: bubble.anchor,
    dx: bubble.dx,
    dy: bubble.dy,
    width: bubble.width,
    text: bubble.text,
  }));
}

export function bubblesEqual(a: SpeechBubble, b: SpeechBubble): boolean {
  return (
    a.id === b.id &&
    a.target.kind === b.target.kind &&
    a.target.id === b.target.id &&
    a.anchor === b.anchor &&
    a.dx === b.dx &&
    a.dy === b.dy &&
    a.width === b.width &&
    a.text === b.text
  );
}

export function rowNameMap(doc: ScheduleDocument): Map<ScheduleId, string> {
  const map = new Map<ScheduleId, string>();
  if (doc.outline != null && doc.outline.length > 0) {
    const walk = (nodes: OutlineRoot) => {
      for (const node of nodes) {
        if (isOutlineBranch(node)) {
          map.set(node.id, node.name);
          walk(node.children);
        } else {
          map.set(node.id, node.name);
        }
      }
    };
    walk(doc.outline);
    return map;
  }
  for (const category of doc.categories) {
    map.set(category.id, category.name);
    for (const group of category.groups) {
      map.set(group.id, group.name);
      for (const task of group.tasks) {
        map.set(task.id, task.name);
      }
    }
  }
  return map;
}