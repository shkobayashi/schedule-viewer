// 責務: 吹き出しの検証、保存、見た目の値、表示順など、文書上の吹き出し操作をまとめる。

import {
  connectionLinkExistsInDocument,
  predecessorLinkExistsInDocument,
} from "./bubbleLinkTarget";
import { connectionPairKey } from "../../../model/connections";
import { visibleRowId } from "./bubbleLayout";
import {
  collectDescendantBubbleIds,
  directChildrenOfBubble,
  findBubbleTargetCycles,
  resolveBubbleAnchorRowId,
  speechBubblesById,
  bubbleRetargetWouldCycle,
} from "./bubbleGraph";
import { isOutlineBranch } from "../../../model/hierarchy";
import { parseExplanationMarkColor } from "../../../model/explanationMarkColor";
import { paletteFor } from "../../../model/palette";
import type { ResolvedColorScheme } from "../../../model/resolvedColorScheme";
import type { ValidationIssue } from "../../../model/scheduleSemantics";
import {
  anchorToAttach,
  normalizeSpeechBubblesAttachInDocument,
  parseBubbleAttachRatio,
  parseBubbleAttachSide,
  resolveSpeechBubbleAttachFromFields,
  SPEECH_BUBBLE_DEFAULT_ATTACH,
} from "./bubbleAttach";
export {
  anchorToAttach,
  normalizeSpeechBubblesAttachInDocument,
  parseBubbleAttachRatio,
  parseBubbleAttachSide,
  resolveSpeechBubbleAttachFromFields,
  SPEECH_BUBBLE_DEFAULT_ATTACH,
};
import type {
  BubbleAnchor,
  BubbleAttach,
  OutlineBranch,
  OutlineChild,
  OutlineRoot,
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
  SpeechBubbleFontSize,
  VisibleRow,
} from "../../../model/types";

export const SPEECH_BUBBLE_FONT_SIZE_SM_PX = 10;
export const SPEECH_BUBBLE_FONT_SIZE_MD_PX = 12;
export const SPEECH_BUBBLE_FONT_SIZE_LG_PX = 16;

const SPEECH_BUBBLE_FONT_SIZES = new Set<SpeechBubbleFontSize>(["sm", "lg"]);

export function parseSpeechBubbleFontSize(value: unknown): SpeechBubbleFontSize | null {
  if (value === "sm" || value === "lg") return value;
  return null;
}

export function speechBubbleFontSizePx(bubble: SpeechBubble): number {
  if (bubble.fontSize === "sm") return SPEECH_BUBBLE_FONT_SIZE_SM_PX;
  if (bubble.fontSize === "lg") return SPEECH_BUBBLE_FONT_SIZE_LG_PX;
  return SPEECH_BUBBLE_FONT_SIZE_MD_PX;
}

export function speechBubbleTextTypography(
  bubble: SpeechBubble,
  uiScale: number,
): {
  fontSize: string;
  fontWeight: number;
  lineHeight: number;
  textAlign?: "center" | "right";
} {
  const px = speechBubbleFontSizePx(bubble);
  return {
    fontSize: `calc(${px}px * ${uiScale})`,
    fontWeight: bubble.bold === true ? 700 : 400,
    lineHeight: 1.35,
    ...(bubble.textAlign === "center" ? { textAlign: "center" as const } : {}),
    ...(bubble.textAlign === "right" ? { textAlign: "right" as const } : {}),
  };
}

/** MCP `selected_bubbles` の `target.kind`（ファイルは `row` のまま）。 */
export type SpeechBubbleRowKindMcp = "task" | "category" | "group" | "heading";

/** 吹き出しの `fill` / `textColor`。説明印の `color` と同じ規則。 */
export function parseSpeechBubbleColor(value: unknown): string | null {
  return parseExplanationMarkColor(value);
}

/** 右クリックの `<input type="color">` に渡す値（未設定時はテーマの地または文字色）。 */
export function speechBubblePickerColor(
  bubble: SpeechBubble,
  field: "fill" | "textColor",
  colorScheme: ResolvedColorScheme,
): string {
  const stored = field === "fill" ? bubble.fill : bubble.textColor;
  if (stored != null) return stored;
  const { css } = paletteFor(colorScheme);
  return field === "fill" ? css.surface : css.text;
}

export function speechBubbleChromeStyle(
  bubble: SpeechBubble,
): { backgroundColor?: string; color?: string } {
  const style: { backgroundColor?: string; color?: string } = {};
  if (bubble.fill != null) style.backgroundColor = bubble.fill;
  if (bubble.textColor != null) style.color = bubble.textColor;
  return style;
}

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

export function normalizeSpeechBubblesInDocument(
  doc: ScheduleDocument,
): ScheduleDocument {
  const withAttach = normalizeSpeechBubblesAttachInDocument(doc);
  if (withAttach.bubbles == null || withAttach.bubbles.length === 0) {
    return withAttach;
  }
  const bubbles = withAttach.bubbles.map((bubble) => {
    let changed = false;
    const next = { ...bubble };
    if (bubble.fill !== undefined) {
      const normalized = parseSpeechBubbleColor(bubble.fill);
      if (normalized != null && normalized !== bubble.fill) {
        next.fill = normalized;
        changed = true;
      }
    }
    if (bubble.textColor !== undefined) {
      const normalized = parseSpeechBubbleColor(bubble.textColor);
      if (normalized != null && normalized !== bubble.textColor) {
        next.textColor = normalized;
        changed = true;
      }
    }
    if (bubble.bold !== undefined && bubble.bold !== true) {
      delete next.bold;
      changed = true;
    }
    return changed ? next : bubble;
  });
  const anyChanged = bubbles.some((bubble, i) => bubble !== withAttach.bubbles![i]);
  return anyChanged ? { ...withAttach, bubbles } : withAttach;
}

export function removeBubblesForDeletedRows(
  bubbles: readonly SpeechBubble[] | undefined,
  deletedIds: ReadonlySet<ScheduleId>,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  const byId = speechBubblesById(bubbles);
  const removeIds = new Set<ScheduleId>();
  for (const bubble of bubbles) {
    const rowId = resolveBubbleAnchorRowId(bubble, byId);
    if (rowId != null && deletedIds.has(rowId)) removeIds.add(bubble.id);
  }
  if (removeIds.size === 0) return [...bubbles];
  const next = bubbles.filter((bubble) => !removeIds.has(bubble.id));
  return next.length > 0 ? next : undefined;
}

function rootSpeechBubbleTarget(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
): SpeechBubble["target"] | null {
  let current: SpeechBubble = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return null;
    visited.add(current.id);
    const parent = byId.get(current.target.id);
    if (parent == null) return null;
    current = parent;
  }
  return current.target;
}

function collectBubblesToRemoveWithDescendants(
  bubbles: readonly SpeechBubble[],
  matchRoot: (target: SpeechBubble["target"]) => boolean,
): SpeechBubble[] | undefined {
  if (bubbles.length === 0) return undefined;
  const byId = speechBubblesById(bubbles);
  const removeRoots = new Set<ScheduleId>();
  for (const bubble of bubbles) {
    const target = rootSpeechBubbleTarget(bubble, byId);
    if (target == null) continue;
    if (matchRoot(target)) removeRoots.add(bubble.id);
  }
  if (removeRoots.size === 0) return [...bubbles];
  const drop = new Set<ScheduleId>();
  for (const rootId of removeRoots) {
    drop.add(rootId);
    for (const id of collectDescendantBubbleIds(bubbles, rootId)) drop.add(id);
  }
  const next = bubbles.filter((bubble) => !drop.has(bubble.id));
  return next.length > 0 ? next : undefined;
}

export function removeBubblesForDeletedTasks(
  bubbles: readonly SpeechBubble[] | undefined,
  deletedTaskIds: ReadonlySet<ScheduleId>,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  return collectBubblesToRemoveWithDescendants(bubbles, (target) => {
    if (target.kind === "bar") return deletedTaskIds.has(target.id);
    if (target.kind === "predecessor") {
      return (
        deletedTaskIds.has(target.id) || deletedTaskIds.has(target.peer)
      );
    }
    if (target.kind === "connection") {
      return (
        deletedTaskIds.has(target.id) || deletedTaskIds.has(target.peer)
      );
    }
    return false;
  });
}

export function removeBubblesForDeletedMilestones(
  bubbles: readonly SpeechBubble[] | undefined,
  deletedMilestoneIds: ReadonlySet<ScheduleId>,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  return collectBubblesToRemoveWithDescendants(
    bubbles,
    (target) =>
      target.kind === "milestone" && deletedMilestoneIds.has(target.id),
  );
}

export function removeBubblesForDeletedPredecessorLink(
  bubbles: readonly SpeechBubble[] | undefined,
  predecessorId: ScheduleId,
  successorId: ScheduleId,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  return collectBubblesToRemoveWithDescendants(
    bubbles,
    (target) =>
      target.kind === "predecessor" &&
      target.peer === predecessorId &&
      target.id === successorId,
  );
}

export function removeBubblesForDeletedConnection(
  bubbles: readonly SpeechBubble[] | undefined,
  taskA: ScheduleId,
  taskB: ScheduleId,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  const pair = connectionPairKey(taskA, taskB);
  return collectBubblesToRemoveWithDescendants(bubbles, (target) => {
    if (target.kind !== "connection") return false;
    return connectionPairKey(target.id, target.peer) === pair;
  });
}

export function mergeBubbleRemoval(
  bubbles: readonly SpeechBubble[] | undefined,
  ...steps: Array<
    (
      value: readonly SpeechBubble[] | undefined,
    ) => SpeechBubble[] | undefined
  >
): SpeechBubble[] | undefined {
  let current: readonly SpeechBubble[] | undefined = bubbles;
  for (const step of steps) {
    current = step(current);
  }
  return current == null ? undefined : [...current];
}

export {
  bubbleRetargetWouldCycle,
  collectDescendantBubbleIds,
  directChildrenOfBubble,
  resolveBubbleAnchorRowId,
};

export function removeSpeechBubbleAndDescendants(
  bubbles: readonly SpeechBubble[],
  bubbleId: ScheduleId,
): SpeechBubble[] | undefined {
  const drop = collectDescendantBubbleIds(bubbles, bubbleId);
  drop.add(bubbleId);
  const next = bubbles.filter((bubble) => !drop.has(bubble.id));
  return next.length > 0 ? next : undefined;
}

export function cloneBubbles(
  bubbles: readonly SpeechBubble[] | undefined,
): SpeechBubble[] | undefined {
  if (bubbles == null) return undefined;
  return bubbles.map((bubble) => ({
    id: bubble.id,
    target:
      bubble.target.kind === "predecessor" || bubble.target.kind === "connection"
        ? {
            kind: bubble.target.kind,
            id: bubble.target.id,
            peer: bubble.target.peer,
          }
        : { kind: bubble.target.kind, id: bubble.target.id },
    attach: { side: bubble.attach.side, ratio: bubble.attach.ratio },
    dx: bubble.dx,
    dy: bubble.dy,
    width: bubble.width,
    text: bubble.text,
    ...(bubble.fill !== undefined ? { fill: bubble.fill } : {}),
    ...(bubble.textColor !== undefined ? { textColor: bubble.textColor } : {}),
    ...(bubble.bold === true ? { bold: true as const } : {}),
    ...(bubble.fontSize !== undefined ? { fontSize: bubble.fontSize } : {}),
    ...(bubble.textAlign !== undefined ? { textAlign: bubble.textAlign } : {}),
  }));
}

export function bubblesEqual(a: SpeechBubble, b: SpeechBubble): boolean {
  return (
    a.id === b.id &&
    a.target.kind === b.target.kind &&
    a.target.id === b.target.id &&
    (a.target.kind === "predecessor" || a.target.kind === "connection"
      ? a.target.peer ===
        (b.target.kind === "predecessor" || b.target.kind === "connection"
          ? b.target.peer
          : undefined)
      : true) &&
    a.attach.side === b.attach.side &&
    a.attach.ratio === b.attach.ratio &&
    a.dx === b.dx &&
    a.dy === b.dy &&
    a.width === b.width &&
    a.text === b.text &&
    a.fill === b.fill &&
    a.textColor === b.textColor &&
    a.bold === b.bold &&
    a.fontSize === b.fontSize &&
    a.textAlign === b.textAlign
  );
}

export const SPEECH_BUBBLE_DEFAULT_WIDTH = 160;
export const SPEECH_BUBBLE_DEFAULT_DX = 12;
export const SPEECH_BUBBLE_DEFAULT_DY = -40;
/** @deprecated 読み込みの anchor 移行と MCP 省略時の既定 attach の元 */
export const SPEECH_BUBBLE_DEFAULT_ANCHOR = "e" as const;
export const SPEECH_BUBBLE_DEFAULT_TEXT = "吹き出し";

export function speechBubblesOrEmpty(
  bubbles: readonly SpeechBubble[] | undefined,
): SpeechBubble[] {
  return bubbles != null ? [...bubbles] : [];
}

export function moveSpeechBubbleToEnd(
  bubbles: readonly SpeechBubble[],
  bubbleId: ScheduleId,
): SpeechBubble[] {
  const index = bubbles.findIndex((bubble) => bubble.id === bubbleId);
  if (index < 0) return [...bubbles];

  const descendants = collectDescendantBubbleIds(bubbles, bubbleId);
  if (descendants.size === 0) {
    if (index === bubbles.length - 1) return bubbles as SpeechBubble[];
    const item = bubbles[index]!;
    return [
      ...bubbles.slice(0, index),
      ...bubbles.slice(index + 1),
      item,
    ];
  }

  const groupIds = new Set<ScheduleId>([bubbleId, ...descendants]);
  const group: SpeechBubble[] = [];
  const rest: SpeechBubble[] = [];
  for (const item of bubbles) {
    if (groupIds.has(item.id)) group.push(item);
    else rest.push(item);
  }
  const next = [...rest, ...group];
  if (
    next.length === bubbles.length &&
    next.every((item, i) => item.id === bubbles[i]!.id)
  ) {
    return bubbles as SpeechBubble[];
  }
  return next;
}

export type SpeechBubbleFontSizePatch = SpeechBubbleFontSize | "md" | null;

export type SpeechBubbleTextAlignPatch =
  | SpeechBubble["textAlign"]
  | "left"
  | null;

export type SpeechBubblePatch = {
  text?: string;
  target?: SpeechBubble["target"];
  attach?: BubbleAttach;
  dx?: number;
  dy?: number;
  width?: number;
  fill?: string | null;
  textColor?: string | null;
  bold?: true | false | null;
  fontSize?: SpeechBubbleFontSizePatch;
  textAlign?: SpeechBubbleTextAlignPatch;
};

function applySpeechBubblePatch(
  bubble: SpeechBubble,
  patch: SpeechBubblePatch,
): SpeechBubble {
  const updated: SpeechBubble = { ...bubble };
  if (patch.text !== undefined) updated.text = patch.text;
  if (patch.target !== undefined) updated.target = patch.target;
  if (patch.attach !== undefined) updated.attach = patch.attach;
  if (patch.dx !== undefined) updated.dx = patch.dx;
  if (patch.dy !== undefined) updated.dy = patch.dy;
  if (patch.width !== undefined) updated.width = patch.width;
  if ("fill" in patch) {
    if (patch.fill === null) delete updated.fill;
    else if (patch.fill !== undefined) updated.fill = patch.fill;
  }
  if ("textColor" in patch) {
    if (patch.textColor === null) delete updated.textColor;
    else if (patch.textColor !== undefined) updated.textColor = patch.textColor;
  }
  if ("bold" in patch) {
    if (patch.bold === true) updated.bold = true;
    else delete updated.bold;
  }
  if ("fontSize" in patch) {
    if (
      patch.fontSize === null ||
      patch.fontSize === "md" ||
      patch.fontSize === undefined
    ) {
      delete updated.fontSize;
    } else {
      updated.fontSize = patch.fontSize;
    }
  }
  if ("textAlign" in patch) {
    if (
      patch.textAlign === null ||
      patch.textAlign === "left" ||
      patch.textAlign === undefined
    ) {
      delete updated.textAlign;
    } else {
      updated.textAlign = patch.textAlign;
    }
  }
  return updated;
}

export function replaceSpeechBubble(
  bubbles: readonly SpeechBubble[],
  bubbleId: ScheduleId,
  patch: SpeechBubblePatch,
): SpeechBubble[] | undefined {
  let changed = false;
  const next = bubbles.map((bubble) => {
    if (bubble.id !== bubbleId) return bubble;
    const updated = applySpeechBubblePatch(bubble, patch);
    if (!bubblesEqual(bubble, updated)) changed = true;
    return updated;
  });
  return changed ? next : undefined;
}

export function removeSpeechBubble(
  bubbles: readonly SpeechBubble[] | undefined,
  bubbleId: ScheduleId,
): SpeechBubble[] | undefined {
  if (bubbles == null || bubbles.length === 0) return undefined;
  const next = bubbles.filter((bubble) => bubble.id !== bubbleId);
  return next.length > 0 ? next : undefined;
}

function outlineSpeechBubbleRowKind(
  nodes: OutlineChild[],
  rowId: ScheduleId,
): SpeechBubbleRowKindMcp | null {
  for (const node of nodes) {
    if (isOutlineBranch(node)) {
      if (node.id === rowId) return "heading";
      const nested = outlineSpeechBubbleRowKind(node.children, rowId);
      if (nested != null) return nested;
    } else if (node.id === rowId) {
      return "task";
    }
  }
  return null;
}

/** 吹き出しの行ターゲット id から MCP 用の行種別を返す。無い id は null。 */
export function resolveSpeechBubbleRowKind(
  doc: ScheduleDocument,
  rowId: ScheduleId,
): SpeechBubbleRowKindMcp | null {
  for (const category of doc.categories) {
    if (category.id === rowId) return "category";
    for (const group of category.groups) {
      if (group.id === rowId) return "group";
      for (const task of group.tasks) {
        if (task.id === rowId) return "task";
      }
    }
  }
  if (doc.outline != null) {
    return outlineSpeechBubbleRowKind(doc.outline, rowId);
  }
  return null;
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

const SPEECH_BUBBLE_ROW_KINDS: readonly SpeechBubbleRowKindMcp[] = [
  "task",
  "category",
  "group",
  "heading",
];

export function isSpeechBubblePaletteRowKind(
  kind: SpeechBubbleRowKindMcp | null,
): kind is SpeechBubbleRowKindMcp {
  return kind != null && SPEECH_BUBBLE_ROW_KINDS.includes(kind);
}

/** パレットの「吹き出しを追加」先。単一タスク選択、または吹き出し1件選択時の行。 */
export function speechBubblePaletteTargetRow(input: {
  doc: ScheduleDocument;
  selectedTaskId: ScheduleId | null;
  selectedTaskCount: number;
  selectedBubbleId: ScheduleId | null;
  bubbles: readonly SpeechBubble[] | undefined;
}): { rowId: ScheduleId; kind: SpeechBubbleRowKindMcp } | null {
  if (input.selectedBubbleId != null) {
    const bubble = (input.bubbles ?? []).find(
      (item) => item.id === input.selectedBubbleId,
    );
    if (bubble != null) {
      const byId = speechBubblesById(input.bubbles);
      const rowId = resolveBubbleAnchorRowId(bubble, byId);
      if (rowId != null) {
        const kind = resolveSpeechBubbleRowKind(input.doc, rowId);
        if (isSpeechBubblePaletteRowKind(kind)) {
          return { rowId, kind };
        }
      }
    }
  }
  if (input.selectedTaskCount === 1 && input.selectedTaskId != null) {
    const kind = resolveSpeechBubbleRowKind(input.doc, input.selectedTaskId);
    if (isSpeechBubblePaletteRowKind(kind)) {
      return { rowId: input.selectedTaskId, kind };
    }
  }
  return null;
}

function appendVisibleBubbleSubtree(
  bubbleId: ScheduleId,
  bubbles: readonly SpeechBubble[],
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
  visibleIds: ReadonlySet<ScheduleId>,
  order: ScheduleId[],
): void {
  if (!visibleIds.has(bubbleId)) return;
  order.push(bubbleId);
  for (const child of bubbles) {
    if (
      child.target.kind === "bubble" &&
      child.target.id === bubbleId &&
      visibleIds.has(child.id)
    ) {
      appendVisibleBubbleSubtree(child.id, bubbles, byId, visibleIds, order);
    }
  }
}

/** 画面上に見えている吹き出し id（行の上から、配列順・子は親の直後）。 */
export function visibleSpeechBubbleOrder(
  bubbles: readonly SpeechBubble[] | undefined,
  visibleIds: ReadonlySet<ScheduleId>,
  visibleRows: readonly VisibleRow[],
): ScheduleId[] {
  if (bubbles == null || bubbles.length === 0 || visibleIds.size === 0) {
    return [];
  }
  const byId = speechBubblesById(bubbles);
  const rootsByRow = new Map<ScheduleId, SpeechBubble[]>();
  for (const bubble of bubbles) {
    if (!visibleIds.has(bubble.id)) continue;
    if (bubble.target.kind !== "row") continue;
    const list = rootsByRow.get(bubble.target.id) ?? [];
    list.push(bubble);
    rootsByRow.set(bubble.target.id, list);
  }
  const order: ScheduleId[] = [];
  for (const row of visibleRows) {
    const rowId = visibleRowId(row);
    const roots = rootsByRow.get(rowId);
    if (roots == null) continue;
    for (const root of roots) {
      appendVisibleBubbleSubtree(root.id, bubbles, byId, visibleIds, order);
    }
  }
  for (const bubble of bubbles) {
    if (!visibleIds.has(bubble.id)) continue;
    if (
      bubble.target.kind !== "bar" &&
      bubble.target.kind !== "milestone" &&
      bubble.target.kind !== "predecessor" &&
      bubble.target.kind !== "connection"
    ) {
      continue;
    }
    if (order.includes(bubble.id)) continue;
    appendVisibleBubbleSubtree(bubble.id, bubbles, byId, visibleIds, order);
  }
  return order;
}

export function stepVisibleSpeechBubbleSelection(
  order: readonly ScheduleId[],
  currentId: ScheduleId | null,
  direction: "prev" | "next",
): ScheduleId | null {
  if (order.length === 0) return null;
  if (currentId == null) {
    return direction === "next" ? order[0]! : order[order.length - 1]!;
  }
  const index = order.indexOf(currentId);
  if (index < 0) {
    return direction === "next" ? order[0]! : order[order.length - 1]!;
  }
  const nextIndex = direction === "next" ? index + 1 : index - 1;
  if (nextIndex < 0 || nextIndex >= order.length) return currentId;
  return order[nextIndex]!;
}