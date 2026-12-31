// 責務: 吹き出し文書の検証と、検証用の id、削除で消える行の id を集める。

import { resolveSpeechBubbleAttachFromFields } from "./bubbleAttach";
import { findBubbleTargetCycles } from "./bubbleGraph";
import {
  connectionLinkExistsInDocument,
  predecessorLinkExistsInDocument,
} from "./bubbleLinkTarget";
import { isOutlineBranch } from "../../../core/schedule/hierarchy";
import type { ValidationIssue } from "../../../core/schedule/scheduleSemantics";
import type {
  BubbleAnchor,
  OutlineBranch,
  OutlineChild,
  OutlineRoot,
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import {
  parseSpeechBubbleColor,
  SPEECH_BUBBLE_FONT_SIZES,
} from "./speechBubbleAppearance";

function findOutlineBranchSubtree(
  nodes: OutlineChild[],
  branchId: ScheduleId,
): OutlineBranch | null {
  for (const node of nodes) {
    if (!isOutlineBranch(node)) continue;
    if (node.id === branchId) return node;
    const nested = findOutlineBranchSubtree(node.children, branchId);
    if (nested != null) return nested;
  }
  return null;
}

function collectOutlineBranchSubtreeRowIds(branch: OutlineBranch): ScheduleId[] {
  const ids: ScheduleId[] = [branch.id];
  for (const child of branch.children) {
    if (isOutlineBranch(child)) {
      ids.push(...collectOutlineBranchSubtreeRowIds(child));
    } else {
      ids.push(child.id);
    }
  }
  return ids;
}

/** カテゴリ削除で一緒に消える行 id（カテゴリ本体と配下のグループ・タスク）。 */
export function collectDisappearingRowIdsForCategory(
  categories: ScheduleDocument["categories"],
  categoryId: ScheduleId,
): Set<ScheduleId> {
  const ids = new Set<ScheduleId>([categoryId]);
  const category = categories.find((item) => item.id === categoryId);
  if (category == null) return ids;
  for (const group of category.groups) {
    ids.add(group.id);
    for (const task of group.tasks) {
      ids.add(task.id);
    }
  }
  return ids;
}

/** 見出し枝削除で一緒に消える行 id（枝と配下の見出し・タスク）。 */
export function collectDisappearingRowIdsForOutlineBranch(
  outline: OutlineRoot,
  branchId: ScheduleId,
): Set<ScheduleId> {
  const branch = findOutlineBranchSubtree(outline, branchId);
  if (branch == null) return new Set([branchId]);
  return new Set(collectOutlineBranchSubtreeRowIds(branch));
}

export function collectTaskTargetIds(doc: ScheduleDocument): Set<ScheduleId> {
  const ids = new Set<ScheduleId>();
  for (const category of doc.categories) {
    for (const group of category.groups) {
      for (const task of group.tasks) {
        ids.add(task.id);
      }
    }
  }
  if (doc.outline != null) {
    const walk = (nodes: OutlineRoot) => {
      for (const node of nodes) {
        if (isOutlineBranch(node)) {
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

export function collectScheduleEntityIds(doc: ScheduleDocument): Set<ScheduleId> {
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
  const taskIds = collectTaskTargetIds(doc);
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

    const attachResolved = resolveSpeechBubbleAttachFromFields({
      attach: (bubble as SpeechBubble & { anchor?: BubbleAnchor }).attach,
      anchor: (bubble as SpeechBubble & { anchor?: BubbleAnchor }).anchor,
    });
    if (!attachResolved.ok) {
      issues.push({
        path: `${base}/attach`,
        message: attachResolved.message,
      });
    }
    if (bubble.target.kind === "bubble") {
      if (!bubbleIds.has(bubble.target.id)) {
        issues.push({
          path: `${base}/target/id`,
          message: "存在しない吹き出し ID です",
        });
      }
    } else if (bubble.target.kind === "bar") {
      if (!taskIds.has(bubble.target.id)) {
        issues.push({
          path: `${base}/target/id`,
          message: "存在しないタスク ID です",
        });
      }
    } else if (bubble.target.kind === "milestone") {
      if (!doc.milestones.some((m) => m.id === bubble.target.id)) {
        issues.push({
          path: `${base}/target/id`,
          message: "存在しないマイルストン ID です",
        });
      }
    } else if (bubble.target.kind === "predecessor") {
      const { id, peer } = bubble.target;
      if (id === peer) {
        issues.push({
          path: `${base}/target/peer`,
          message: "先行と後続は同じタスクにできません",
        });
      } else if (!taskIds.has(id) || !taskIds.has(peer)) {
        issues.push({
          path: `${base}/target/id`,
          message: "存在しないタスク ID です",
        });
      } else if (!predecessorLinkExistsInDocument(doc, peer, id)) {
        issues.push({
          path: `${base}/target`,
          message: "存在しない前後関係線です",
        });
      }
    } else if (bubble.target.kind === "connection") {
      const { id, peer } = bubble.target;
      if (id === peer) {
        issues.push({
          path: `${base}/target/peer`,
          message: "繋がりの両端は同じタスクにできません",
        });
      } else if (id >= peer) {
        issues.push({
          path: `${base}/target/id`,
          message: "繋がりの id は peer より小さい ID にしてください",
        });
      } else if (!taskIds.has(id) || !taskIds.has(peer)) {
        issues.push({
          path: `${base}/target/id`,
          message: "存在しないタスク ID です",
        });
      } else if (!connectionLinkExistsInDocument(doc, id, peer)) {
        issues.push({
          path: `${base}/target`,
          message: "存在しない繋がり線です",
        });
      }
    } else if (bubble.target.kind !== "row") {
      issues.push({
        path: `${base}/target/kind`,
        message: "不明な target の kind です",
      });
    } else if (!rowIds.has(bubble.target.id)) {
      issues.push({
        path: `${base}/target/id`,
        message: "存在しない行 ID です",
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
    if (bubble.fill !== undefined) {
      if (parseSpeechBubbleColor(bubble.fill) == null) {
        issues.push({
          path: `${base}/fill`,
          message: "fill は #rgb または #rrggbb にしてください",
        });
      }
    }
    if (bubble.textColor !== undefined) {
      if (parseSpeechBubbleColor(bubble.textColor) == null) {
        issues.push({
          path: `${base}/textColor`,
          message: "textColor は #rgb または #rrggbb にしてください",
        });
      }
    }
    if (bubble.bold !== undefined && bubble.bold !== true) {
      issues.push({
        path: `${base}/bold`,
        message: "bold は true のみ有効です",
      });
    }
    if (bubble.fontSize !== undefined) {
      if (!SPEECH_BUBBLE_FONT_SIZES.has(bubble.fontSize)) {
        issues.push({
          path: `${base}/fontSize`,
          message: 'fontSize は "sm" または "lg" にしてください',
        });
      }
    }
    if (bubble.textAlign !== undefined) {
      if (bubble.textAlign !== "center" && bubble.textAlign !== "right") {
        issues.push({
          path: `${base}/textAlign`,
          message: 'textAlign は "center" または "right" にしてください',
        });
      }
    }
  }
  const cycle = findBubbleTargetCycles(bubbles);
  if (cycle != null) {
    const index = bubbles.findIndex((item) => item.id === cycle.bubbleId);
    issues.push({
      path: `/bubbles/${index >= 0 ? index : 0}/target`,
      message: cycle.message,
    });
  }
  return issues;
}