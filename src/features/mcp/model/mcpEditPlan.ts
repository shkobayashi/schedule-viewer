// 責務: MCP の編集計画を検証し、文書へ適用する。
import { isIsoDateString } from "../../../shared/date/dates";
import {
  cloneOutlineRoot,
  findTaskInDocument,
  hierarchyLayoutContext,
  scheduleStoresTasksInOutline,
} from "../../../core/schedule/hierarchy";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import {
  findOutlineTaskOwner,
  mapAllTasksInOutline,
  moveTaskToOutlineParent,
  reorderTaskInOutlineParent,
  tasksInOutlineParent,
} from "../../hierarchy-edit/model/outlineTasks";
import {
  canReorderTaskInGroup,
  visibleGroupForTaskDrop,
} from "../../row/model/taskOrder";
import {
  canDeleteCategory,
  canDeleteGroup,
  canMoveGroupToCategory,
  findTaskOwner,
  moveGroupToCategory,
  moveTaskToGroup,
  removeCategory,
  removeGroup,
  removeTask,
  reorderCategories,
  reorderGroups,
  reorderTaskInGroup,
} from "../../task-edit/model/tasks";
import {
  canDeleteOutlineBranch,
  removeOutlineBranch,
} from "../../hierarchy-edit/model/outlineCrud";
import { removeTaskFromOutline } from "../../hierarchy-edit/model/outlineTasks";
import { cloneCategories } from "../../../core/schedule/cloneCategories";
import {
  cloneBubbles,
  collectDisappearingRowIdsForCategory,
  collectDisappearingRowIdsForOutlineBranch,
  collectScheduleEntityIds,
  moveSpeechBubbleToEnd,
  parseBubbleAttachRatio,
  parseBubbleAttachSide,
  parseSpeechBubbleColor,
  parseSpeechBubbleFontSize,
  mergeBubbleRemoval,
  removeBubblesForDeletedPredecessorLink,
  removeBubblesForDeletedRows,
  removeBubblesForDeletedTasks,
  bubbleRetargetWouldCycle,
  directChildrenOfBubble,
  removeSpeechBubble,
  removeSpeechBubbleAndDescendants,
  replaceSpeechBubble,
  type SpeechBubblePatch,
  resolveSpeechBubbleRowKind,
  SPEECH_BUBBLE_DEFAULT_ATTACH,
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
  speechBubblesOrEmpty,
} from "../../speech-bubble/model/bubbles";
import {
  connectionLinkExistsInDocument,
  predecessorLinkExistsInDocument,
} from "../../speech-bubble/model/bubbleLinkTarget";
import { collectScheduleIds, uniqueScheduleId } from "../../task-edit/model/tasks";
import { cloneConnections } from "../../dependency-line/model/connectionGraph";
import type {
  BubbleAttach,
  Category,
  OutlineRoot,
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
  Task,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
const MCP_BUBBLE_MIN_WIDTH = 72;

function bubbleTextEmptyMessage(text: string): string | null {
  return text.trim().length === 0 ? "文が空です。" : null;
}

function parseFiniteDxDy(
  value: unknown,
  label: "dx" | "dy",
): { ok: true; value: number } | { ok: false; message: string } {
  if (value === undefined) {
    return {
      ok: true,
      value: label === "dx" ? SPEECH_BUBBLE_DEFAULT_DX : SPEECH_BUBBLE_DEFAULT_DY,
    };
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return {
      ok: false,
      message:
        label === "dx"
          ? "dx は有限の数にしてください。"
          : "dy は有限の数にしてください。",
    };
  }
  return { ok: true, value };
}

function parseMcpBubbleBoldField(
  value: unknown,
): { ok: true; value: true | null | undefined } | { ok: false; message: string } {
  if (value === undefined) {
    return { ok: true, value: undefined };
  }
  if (value === null || value === false) {
    return { ok: true, value: null };
  }
  if (value === true) {
    return { ok: true, value: true };
  }
  return { ok: false, message: "bold は true または null にしてください。" };
}

function parseMcpBubbleTextAlignField(
  value: unknown,
): {
  ok: true;
  value: SpeechBubblePatch["textAlign"];
} | { ok: false; message: string } {
  if (value === undefined) {
    return { ok: true, value: undefined };
  }
  if (value === null || value === "left") {
    return { ok: true, value: null };
  }
  if (value === "center" || value === "right") {
    return { ok: true, value };
  }
  return {
    ok: false,
    message: 'textAlign は "center"、"right"、null、または "left" にしてください。',
  };
}

function parseMcpBubbleFontSizeField(
  value: unknown,
): {
  ok: true;
  value: SpeechBubblePatch["fontSize"];
} | { ok: false; message: string } {
  if (value === undefined) {
    return { ok: true, value: undefined };
  }
  if (value === null || value === "md") {
    return { ok: true, value: null };
  }
  const parsed = parseSpeechBubbleFontSize(value);
  if (parsed == null) {
    return {
      ok: false,
      message: 'fontSize は "sm"、"lg"、null、または "md" にしてください。',
    };
  }
  return { ok: true, value: parsed };
}

function parseMcpBubbleColorField(
  value: unknown,
  field: "fill" | "textColor",
): { ok: true; value: string | null | undefined } | { ok: false; message: string } {
  if (value === undefined) {
    return { ok: true, value: undefined };
  }
  if (value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== "string") {
    return {
      ok: false,
      message: `${field} は #rgb または #rrggbb にしてください。`,
    };
  }
  const normalized = parseSpeechBubbleColor(value);
  if (normalized == null) {
    return {
      ok: false,
      message: `${field} は #rgb または #rrggbb にしてください。`,
    };
  }
  return { ok: true, value: normalized };
}

function parseBubbleWidth(
  value: unknown,
): { ok: true; value: number } | { ok: false; message: string } {
  if (value === undefined) {
    return { ok: true, value: SPEECH_BUBBLE_DEFAULT_WIDTH };
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < MCP_BUBBLE_MIN_WIDTH) {
    return { ok: false, message: "幅は 72 以上にしてください。" };
  }
  return { ok: true, value };
}

function parseBubbleAttach(
  sideValue: unknown,
  ratioValue: unknown,
): { ok: true; value: BubbleAttach } | { ok: false; message: string } {
  const side =
    sideValue === undefined
      ? SPEECH_BUBBLE_DEFAULT_ATTACH.side
      : parseBubbleAttachSide(sideValue);
  if (side == null) {
    return {
      ok: false,
      message: 'side は top、right、bottom、left のいずれかです。',
    };
  }
  const ratio =
    ratioValue === undefined
      ? SPEECH_BUBBLE_DEFAULT_ATTACH.ratio
      : parseBubbleAttachRatio(ratioValue);
  if (ratio == null) {
    return {
      ok: false,
      message: "ratio は 0 以上 1 以下の有限数にしてください。",
    };
  }
  return { ok: true, value: { side, ratio } };
}

function validateMcpLinkBubbleTarget(
  document: ScheduleDocument,
  target: Extract<
    SpeechBubble["target"],
    { kind: "predecessor" } | { kind: "connection" }
  >,
): { ok: true } | { ok: false; message: string } {
  const { id, peer } = target;
  if (id === peer) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  if (
    findTaskInDocument(document.categories, document.outline, id) == null ||
    findTaskInDocument(document.categories, document.outline, peer) == null
  ) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  if (
    target.kind === "connection" &&
    id >= peer
  ) {
    return {
      ok: false,
      message: "繋がりの id は peer より小さいタスク ID にしてください。",
    };
  }
  if (
    target.kind === "predecessor" &&
    !predecessorLinkExistsInDocument(document, peer, id)
  ) {
    return { ok: false, message: "前後関係線が見つかりません。" };
  }
  if (
    target.kind === "connection" &&
    !connectionLinkExistsInDocument(document, id, peer)
  ) {
    return { ok: false, message: "繋がり線が見つかりません。" };
  }
  return { ok: true };
}

function parseMcpBubbleTarget(
  value: unknown,
  missingTargetMessage: string,
): { ok: true; target: SpeechBubble["target"] } | { ok: false; message: string } {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, message: missingTargetMessage };
  }
  const target = value as Record<string, unknown>;
  if (typeof target.id !== "string") {
    return { ok: false, message: missingTargetMessage };
  }
  if (target.kind === "row") {
    return { ok: true, target: { kind: "row", id: target.id } };
  }
  if (target.kind === "bar") {
    return { ok: true, target: { kind: "bar", id: target.id } };
  }
  if (target.kind === "milestone") {
    return { ok: true, target: { kind: "milestone", id: target.id } };
  }
  if (target.kind === "bubble") {
    return { ok: true, target: { kind: "bubble", id: target.id } };
  }
  if (target.kind === "predecessor" || target.kind === "connection") {
    if (typeof target.peer !== "string") {
      return {
        ok: false,
        message:
          target.kind === "predecessor"
            ? "predecessor には peer が要ります。"
            : "connection には peer が要ります。",
      };
    }
    return {
      ok: true,
      target: { kind: target.kind, id: target.id, peer: target.peer },
    };
  }
  if (target.peer !== undefined) {
    return { ok: false, message: "peer は predecessor と connection だけに書けます。" };
  }
  return {
    ok: false,
    message:
      "target.kind は row、bar、milestone、predecessor、connection、または bubble です。",
  };
}

function usesOutlineDocument(document: ScheduleDocument): boolean {
  return scheduleStoresTasksInOutline(document);
}

/** outline 保存の文書では categories を空に揃える。 */
export function coerceOutlineStorageDocument(
  document: ScheduleDocument,
): ScheduleDocument {
  if (!usesOutlineDocument(document)) {
    return document;
  }
  return { ...document, categories: [] };
}

function categoriesForTaskLookup(document: ScheduleDocument): Category[] {
  return usesOutlineDocument(document) ? [] : document.categories;
}

/** edit_plan が documentRef を書き換えないよう、編集前に複製する。 */
export function cloneDocumentForMcpEditPlan(
  document: ScheduleDocument,
): ScheduleDocument {
  return coerceOutlineStorageDocument({
    ...document,
    categories: cloneCategories(document.categories ?? []),
    milestoneGroups: document.milestoneGroups.map((group) => ({ ...group })),
    milestones: document.milestones.map((milestone) => ({ ...milestone })),
    connections: cloneConnections(document.connections),
    bubbles: cloneBubbles(document.bubbles),
    levels: document.levels?.map((level) => ({ ...level })),
    outline:
      document.outline != null ? cloneOutlineRoot(document.outline) : undefined,
  });
}

function findTaskForMcpEditPlan(
  document: ScheduleDocument,
  taskId: ScheduleId,
): Task | null {
  return findTaskInDocument(
    categoriesForTaskLookup(document),
    document.outline,
    taskId,
  );
}

/** MCP edit_plan と current_schedule が同じ正規化結果になるようにする。 */
export function scheduleDocumentForMcpEditPlan(
  canonicalJson: string,
): { ok: true; document: ScheduleDocument } | { ok: false; message: string } {
  const parsed = parseScheduleText(canonicalJson);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }
  return { ok: true, document: coerceOutlineStorageDocument(parsed.document) };
}

function outlineLevelCount(document: ScheduleDocument): number {
  return hierarchyLayoutContext(document).levelCount;
}

export type McpMoveTaskResult =
  | {
      ok: true;
      document: ScheduleDocument;
      movedTo: { targetGroupId: ScheduleId; insertIndex: number };
    }
  | { ok: false; message: string };

function taskCountInGroup(categories: Category[], groupId: ScheduleId): number {
  for (const category of categories) {
    for (const group of category.groups) {
      if (group.id === groupId) return group.tasks.length;
    }
  }
  return 0;
}

function maxInsertIndexForTaskMove(
  categories: Category[],
  taskId: ScheduleId,
  targetGroupId: ScheduleId,
): number | null {
  const owner = findTaskOwner(categories, taskId);
  if (owner == null) return null;
  const count = taskCountInGroup(categories, targetGroupId);
  if (owner.groupId === targetGroupId) {
    return Math.max(0, count - 1);
  }
  return count;
}

export function tryMcpMoveTaskInCategories(
  categories: Category[],
  visibleRows: readonly VisibleRow[],
  taskId: ScheduleId,
  targetGroupId: ScheduleId,
  insertIndex: number,
): McpMoveTaskResult {
  if (!canReorderTaskInGroup(categories, taskId, visibleRows)) {
    return { ok: false, message: "今の並べ替え条件では、タスクを動かせません。" };
  }
  if (!visibleGroupForTaskDrop(categories, targetGroupId, visibleRows)) {
    return { ok: false, message: "置けない位置です。" };
  }
  const maxIndex = maxInsertIndexForTaskMove(categories, taskId, targetGroupId);
  if (maxIndex == null) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  if (insertIndex < 0 || insertIndex > maxIndex) {
    return { ok: false, message: "置けない位置です。" };
  }
  const owner = findTaskOwner(categories, taskId);
  if (owner == null) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  const nextCategories =
    owner.groupId === targetGroupId
      ? reorderTaskInGroup(categories, taskId, insertIndex)
      : moveTaskToGroup(categories, taskId, targetGroupId, insertIndex);
  if (nextCategories === categories) {
    return { ok: false, message: "並びは変わりません。" };
  }
  return {
    ok: true,
    document: { categories: nextCategories } as ScheduleDocument,
    movedTo: { targetGroupId, insertIndex },
  };
}

export function tryMcpMoveTaskInOutline(
  document: ScheduleDocument,
  _visibleRows: readonly VisibleRow[],
  taskId: ScheduleId,
  targetParentBranchId: ScheduleId | null,
  insertIndex: number,
): McpMoveTaskResult {
  const outline = document.outline;
  if (outline == null || outline.length === 0) {
    return { ok: false, message: "見出しの並べ替えは、outline がある文書だけです。" };
  }
  if (findTaskForMcpEditPlan(document, taskId) == null) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  const levelCount = outlineLevelCount(document);
  const siblings = tasksInOutlineParent(outline, targetParentBranchId, levelCount);
  const owner = findOutlineTaskOwner(outline, taskId, levelCount);
  const sameParent = owner?.parentBranchId === targetParentBranchId;
  const maxIndex = sameParent
    ? Math.max(0, siblings.length - 1)
    : siblings.length;
  if (insertIndex < 0 || insertIndex > maxIndex) {
    return { ok: false, message: "置けない位置です。" };
  }
  const reordered = reorderTaskInOutlineParent(
    outline,
    taskId,
    insertIndex,
    levelCount,
  );
  let nextOutline: OutlineRoot = reordered;
  if (reordered === outline) {
    const owner = findOutlineTaskOwner(outline, taskId, levelCount);
    if (owner == null) {
      return { ok: false, message: "タスクが見つかりません。" };
    }
    if (
      targetParentBranchId != null &&
      owner.parentBranchId !== targetParentBranchId
    ) {
      nextOutline = moveTaskToOutlineParent(
        outline,
        taskId,
        targetParentBranchId,
        insertIndex,
        levelCount,
      );
    } else {
      return { ok: false, message: "置けない位置です。" };
    }
    if (nextOutline === outline) {
      return { ok: false, message: "置けない位置です。" };
    }
  }
  return {
    ok: true,
    document: { ...document, outline: nextOutline },
    movedTo: {
      targetGroupId: targetParentBranchId ?? taskId,
      insertIndex,
    },
  };
}

export function tryMcpSetTaskDates(
  document: ScheduleDocument,
  taskId: ScheduleId,
  start: string,
  end: string,
): { ok: true; document: ScheduleDocument } | { ok: false; message: string } {
  if (!isIsoDateString(start) || !isIsoDateString(end)) {
    return { ok: false, message: "日付の形式が正しくありません。" };
  }
  if (end < start) {
    return { ok: false, message: "終了日は開始日以降にしてください。" };
  }
  if (findTaskForMcpEditPlan(document, taskId) == null) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  if (usesOutlineDocument(document)) {
    return {
      ok: true,
      document: {
        ...document,
        outline: mapAllTasksInOutline(document.outline ?? [], (t) =>
          t.id === taskId ? { ...t, start, end } : t,
        ),
      },
    };
  }
  const categories = document.categories.map((category) => ({
    ...category,
    groups: category.groups.map((group) => ({
      ...group,
      tasks: group.tasks.map((t) =>
        t.id === taskId ? { ...t, start, end } : t,
      ),
    })),
  }));
  return { ok: true, document: { ...document, categories } };
}

export function tryMcpSetAssigneeIds(
  document: ScheduleDocument,
  taskId: ScheduleId,
  assigneeIds: readonly ScheduleId[],
): { ok: true; document: ScheduleDocument } | { ok: false; message: string } {
  if (findTaskForMcpEditPlan(document, taskId) == null) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  const patch = (t: Task): Task => ({
    ...t,
    assigneeIds: [...assigneeIds],
  });
  if (usesOutlineDocument(document)) {
    return {
      ok: true,
      document: {
        ...document,
        outline: mapAllTasksInOutline(document.outline ?? [], (t) =>
          t.id === taskId ? patch(t) : t,
        ),
      },
    };
  }
  const categories = document.categories.map((category) => ({
    ...category,
    groups: category.groups.map((group) => ({
      ...group,
      tasks: group.tasks.map((t) => (t.id === taskId ? patch(t) : t)),
    })),
  }));
  return { ok: true, document: { ...document, categories } };
}

export function tryMcpSetPredecessors(
  document: ScheduleDocument,
  taskId: ScheduleId,
  predecessors: readonly ScheduleId[],
): { ok: true; document: ScheduleDocument } | { ok: false; message: string } {
  const task = findTaskForMcpEditPlan(document, taskId);
  if (task == null) {
    return { ok: false, message: "タスクが見つかりません。" };
  }
  if (predecessors.includes(taskId)) {
    return { ok: false, message: "自分自身を先行に指定できません" };
  }
  const filtered = [...new Set(predecessors.filter((id) => id !== taskId))];
  for (const id of filtered) {
    if (findTaskForMcpEditPlan(document, id) == null) {
      return { ok: false, message: "先行タスクが見つかりません。" };
    }
  }
  const removedLinks = task.predecessors.filter(
    (id) => !filtered.includes(id),
  );
  const patch = (t: Task): Task => ({ ...t, predecessors: filtered });
  let nextDocument: ScheduleDocument;
  if (usesOutlineDocument(document)) {
    nextDocument = {
      ...document,
      outline: mapAllTasksInOutline(document.outline ?? [], (t) =>
        t.id === taskId ? patch(t) : t,
      ),
    };
  } else {
    const categories = document.categories.map((category) => ({
      ...category,
      groups: category.groups.map((group) => ({
        ...group,
        tasks: group.tasks.map((t) => (t.id === taskId ? patch(t) : t)),
      })),
    }));
    nextDocument = { ...document, categories };
  }
  for (const predecessorId of removedLinks) {
    nextDocument = {
      ...nextDocument,
      bubbles: removeBubblesForDeletedPredecessorLink(
        nextDocument.bubbles,
        predecessorId,
        taskId,
      ),
    };
  }
  return { ok: true, document: nextDocument };
}

export type McpEditPlanMoveTaskOp = {
  type: "moveTask";
  taskId: ScheduleId;
  targetGroupId: ScheduleId;
  insertIndex: number;
};

export type McpEditPlanMoveCategoryOp = {
  type: "moveCategory";
  categoryId: ScheduleId;
  insertIndex: number;
};

export type McpEditPlanMoveGroupOp = {
  type: "moveGroup";
  groupId: ScheduleId;
  targetCategoryId: ScheduleId;
  insertIndex: number;
};

export type McpEditPlanDeleteOp =
  | { type: "deleteTask"; taskId: ScheduleId }
  | { type: "deleteCategory"; categoryId: ScheduleId }
  | { type: "deleteGroup"; groupId: ScheduleId }
  | { type: "deleteOutlineHeading"; branchId: ScheduleId };

export type McpEditPlanAddBubbleOp = {
  type: "addBubble";
  target: SpeechBubble["target"];
  text: string;
  attach: BubbleAttach;
  dx: number;
  dy: number;
  width: number;
  fill?: string;
  textColor?: string;
  bold?: true;
  fontSize?: SpeechBubble["fontSize"];
  textAlign?: SpeechBubble["textAlign"];
};

export type McpEditPlanUpdateBubbleOp = {
  type: "updateBubble";
  bubbleId: ScheduleId;
  target?: SpeechBubble["target"];
  side?: BubbleAttach["side"];
  ratio?: number;
  text?: string;
  dx?: number;
  dy?: number;
  width?: number;
  fill?: string | null;
  textColor?: string | null;
  bold?: true | null;
  fontSize?: SpeechBubble["fontSize"] | "md" | null;
  textAlign?: SpeechBubble["textAlign"] | "left" | null;
};

export type McpEditPlanDeleteBubbleOp = {
  type: "deleteBubble";
  bubbleId: ScheduleId;
  attached?: "delete" | "keep";
};

export type McpEditPlanOp =
  | { type: "setTaskDates"; taskId: ScheduleId; start: string; end: string }
  | { type: "setAssigneeIds"; taskId: ScheduleId; assigneeIds: ScheduleId[] }
  | { type: "setPredecessors"; taskId: ScheduleId; predecessors: ScheduleId[] }
  | McpEditPlanMoveTaskOp
  | McpEditPlanMoveCategoryOp
  | McpEditPlanMoveGroupOp
  | McpEditPlanDeleteOp
  | McpEditPlanAddBubbleOp
  | McpEditPlanUpdateBubbleOp
  | McpEditPlanDeleteBubbleOp;

export type McpEditPlanApplyResult =
  | { ok: true; document: ScheduleDocument; movedTo?: string }
  | { ok: false; message: string };

function withoutBubblesForDeletedRows(
  document: ScheduleDocument,
  deletedIds: ReadonlySet<ScheduleId>,
): ScheduleDocument {
  return {
    ...document,
    bubbles: mergeBubbleRemoval(
      document.bubbles,
      (value) => removeBubblesForDeletedRows(value, deletedIds),
      (value) => removeBubblesForDeletedTasks(value, deletedIds),
    ),
  };
}

export function tryMcpDeleteInDocument(
  document: ScheduleDocument,
  op: McpEditPlanDeleteOp,
): McpEditPlanApplyResult {
  if (op.type === "deleteTask") {
    const task = findTaskForMcpEditPlan(document, op.taskId);
    if (task == null) {
      return { ok: false, message: "タスクが見つかりません。" };
    }
    const deleted = new Set<ScheduleId>([op.taskId]);
    if (usesOutlineDocument(document)) {
      return {
        ok: true,
        document: withoutBubblesForDeletedRows(
          {
            ...document,
            categories: [],
            outline: removeTaskFromOutline(document.outline ?? [], op.taskId),
          },
          deleted,
        ),
      };
    }
    return {
      ok: true,
      document: withoutBubblesForDeletedRows(
        { ...document, categories: removeTask(document.categories, op.taskId) },
        deleted,
      ),
    };
  }
  if (op.type === "deleteCategory") {
    if (!canDeleteCategory(document.categories, op.categoryId)) {
      return { ok: false, message: "空でないカテゴリは削除できません。" };
    }
    const deleted = collectDisappearingRowIdsForCategory(
      document.categories,
      op.categoryId,
    );
    return {
      ok: true,
      document: withoutBubblesForDeletedRows(
        {
          ...document,
          categories: removeCategory(document.categories, op.categoryId),
        },
        deleted,
      ),
    };
  }
  if (op.type === "deleteGroup") {
    if (!canDeleteGroup(document.categories, op.groupId)) {
      return { ok: false, message: "空でないグループは削除できません。" };
    }
    const deleted = new Set<ScheduleId>([op.groupId]);
    return {
      ok: true,
      document: withoutBubblesForDeletedRows(
        {
          ...document,
          categories: removeGroup(document.categories, op.groupId),
        },
        deleted,
      ),
    };
  }
  const outline = document.outline;
  if (outline == null) {
    return { ok: false, message: "見出しは outline がある文書だけです。" };
  }
  if (!canDeleteOutlineBranch(outline, op.branchId)) {
    return { ok: false, message: "空でない見出しは削除できません。" };
  }
  const deleted = collectDisappearingRowIdsForOutlineBranch(outline, op.branchId);
  return {
    ok: true,
    document: withoutBubblesForDeletedRows(
      {
        ...document,
        outline: removeOutlineBranch(outline, op.branchId),
      },
      deleted,
    ),
  };
}

export function tryMcpMoveCategoryInDocument(
  document: ScheduleDocument,
  categoryId: ScheduleId,
  insertIndex: number,
): McpEditPlanApplyResult {
  const maxIndex = Math.max(0, document.categories.length - 1);
  if (insertIndex < 0 || insertIndex > maxIndex) {
    return { ok: false, message: "置けない位置です。" };
  }
  const next = reorderCategories(document.categories, categoryId, insertIndex);
  if (next === document.categories) {
    return { ok: false, message: "並びは変わりません。" };
  }
  return {
    ok: true,
    document: { ...document, categories: next },
    movedTo: `category:${insertIndex}`,
  };
}

export function tryMcpMoveGroupInDocument(
  document: ScheduleDocument,
  groupId: ScheduleId,
  targetCategoryId: ScheduleId,
  insertIndex: number,
): McpEditPlanApplyResult {
  if (!canMoveGroupToCategory(document.categories, groupId, targetCategoryId)) {
    return { ok: false, message: "置けない位置です。" };
  }
  const targetCat = document.categories.find((c) => c.id === targetCategoryId);
  if (targetCat == null) {
    return { ok: false, message: "グループが見つかりません。" };
  }
  const ownerCat = document.categories.find((c) =>
    c.groups.some((g) => g.id === groupId),
  );
  if (ownerCat == null) {
    return { ok: false, message: "グループが見つかりません。" };
  }
  const inSameCat = ownerCat.id === targetCategoryId;
  let next: ScheduleDocument["categories"];
  if (inSameCat) {
    const maxIndex = Math.max(0, targetCat.groups.length - 1);
    if (insertIndex < 0 || insertIndex > maxIndex) {
      return { ok: false, message: "置けない位置です。" };
    }
    next = reorderGroups(document.categories, groupId, insertIndex);
  } else {
    const maxIndex = targetCat.groups.length;
    if (insertIndex < 0 || insertIndex > maxIndex) {
      return { ok: false, message: "置けない位置です。" };
    }
    next = moveGroupToCategory(
      document.categories,
      groupId,
      targetCategoryId,
      insertIndex,
    );
  }
  if (next === document.categories) {
    return { ok: false, message: "並びは変わりません。" };
  }
  return {
    ok: true,
    document: { ...document, categories: next },
    movedTo: `group:${targetCategoryId}:${insertIndex}`,
  };
}

export function tryMcpAddBubble(
  document: ScheduleDocument,
  op: McpEditPlanAddBubbleOp,
): McpEditPlanApplyResult {
  const list = speechBubblesOrEmpty(document.bubbles);
  if (op.target.kind === "row") {
    if (resolveSpeechBubbleRowKind(document, op.target.id) == null) {
      return { ok: false, message: "行が見つかりません。" };
    }
  } else if (op.target.kind === "bar") {
    if (
      findTaskInDocument(
        document.categories,
        document.outline,
        op.target.id,
      ) == null
    ) {
      return { ok: false, message: "タスクが見つかりません。" };
    }
  } else if (op.target.kind === "milestone") {
    if (!document.milestones.some((item) => item.id === op.target.id)) {
      return { ok: false, message: "マイルストンが見つかりません。" };
    }
  } else if (op.target.kind === "bubble") {
    if (!list.some((item) => item.id === op.target.id)) {
      return { ok: false, message: "吹き出しが見つかりません。" };
    }
  } else if (op.target.kind === "predecessor" || op.target.kind === "connection") {
    const linkCheck = validateMcpLinkBubbleTarget(document, op.target);
    if (!linkCheck.ok) {
      return linkCheck;
    }
  } else {
    return { ok: false, message: "不明な target の kind です。" };
  }
  const emptyText = bubbleTextEmptyMessage(op.text);
  if (emptyText != null) {
    return { ok: false, message: emptyText };
  }
  const taken = collectScheduleIds(
    document.categories,
    document.milestoneGroups,
    document.milestones,
  );
  for (const id of collectScheduleEntityIds(document)) taken.add(id);
  if (op.fill !== undefined) {
    const normalized = parseSpeechBubbleColor(op.fill);
    if (normalized == null) {
      return { ok: false, message: "fill は #rgb または #rrggbb にしてください。" };
    }
  }
  if (op.textColor !== undefined) {
    const normalized = parseSpeechBubbleColor(op.textColor);
    if (normalized == null) {
      return {
        ok: false,
        message: "textColor は #rgb または #rrggbb にしてください。",
      };
    }
  }
  const bubble: SpeechBubble = {
    id: uniqueScheduleId(taken),
    target: op.target,
    attach: op.attach,
    dx: op.dx,
    dy: op.dy,
    width: op.width,
    text: op.text,
    ...(op.fill !== undefined
      ? { fill: parseSpeechBubbleColor(op.fill)! }
      : {}),
    ...(op.textColor !== undefined
      ? { textColor: parseSpeechBubbleColor(op.textColor)! }
      : {}),
    ...(op.bold === true ? { bold: true as const } : {}),
    ...(op.fontSize !== undefined ? { fontSize: op.fontSize } : {}),
    ...(op.textAlign !== undefined ? { textAlign: op.textAlign } : {}),
  };
  return {
    ok: true,
    document: { ...document, bubbles: [...list, bubble] },
  };
}

export function tryMcpUpdateBubble(
  document: ScheduleDocument,
  op: McpEditPlanUpdateBubbleOp,
): McpEditPlanApplyResult {
  const list = speechBubblesOrEmpty(document.bubbles);
  const bubble = list.find((item) => item.id === op.bubbleId);
  if (bubble == null) {
    return { ok: false, message: "吹き出しが見つかりません。" };
  }
  if (op.text !== undefined) {
    const emptyText = bubbleTextEmptyMessage(op.text);
    if (emptyText != null) {
      return { ok: false, message: emptyText };
    }
  }
  if (op.target !== undefined) {
    const target = op.target;
    if (target.kind === "row") {
      if (resolveSpeechBubbleRowKind(document, target.id) == null) {
        return { ok: false, message: "行が見つかりません。" };
      }
    } else if (target.kind === "bar") {
      if (
        findTaskInDocument(
          document.categories,
          document.outline,
          target.id,
        ) == null
      ) {
        return { ok: false, message: "タスクが見つかりません。" };
      }
    } else if (target.kind === "milestone") {
      if (!document.milestones.some((item) => item.id === target.id)) {
        return { ok: false, message: "マイルストンが見つかりません。" };
      }
    } else if (target.kind === "bubble") {
      if (!list.some((item) => item.id === target.id)) {
        return { ok: false, message: "吹き出しが見つかりません。" };
      }
      if (bubbleRetargetWouldCycle(list, op.bubbleId, target.id)) {
        return {
          ok: false,
          message: "吹き出し同士の取付に循環ができます。",
        };
      }
    } else if (target.kind === "predecessor" || target.kind === "connection") {
      const linkCheck = validateMcpLinkBubbleTarget(document, target);
      if (!linkCheck.ok) {
        return linkCheck;
      }
    } else {
      return { ok: false, message: "不明な target の kind です。" };
    }
  }
  const patch: SpeechBubblePatch = {};
  if (op.target !== undefined) patch.target = op.target;
  if (op.side !== undefined || op.ratio !== undefined) {
    const side =
      op.side !== undefined ? op.side : bubble.attach.side;
    const ratio =
      op.ratio !== undefined ? op.ratio : bubble.attach.ratio;
  if (op.side !== undefined && parseBubbleAttachSide(op.side) == null) {
      return {
        ok: false,
        message: 'side は top、right、bottom、left のいずれかです。',
      };
    }
    if (op.ratio !== undefined && parseBubbleAttachRatio(op.ratio) == null) {
      return {
        ok: false,
        message: "ratio は 0 以上 1 以下の有限数にしてください。",
      };
    }
    const parsedRatio =
      op.ratio !== undefined ? parseBubbleAttachRatio(op.ratio)! : ratio;
    const parsedSide =
      op.side !== undefined ? parseBubbleAttachSide(op.side)! : side;
    patch.attach = { side: parsedSide, ratio: parsedRatio };
  }
  if (op.text !== undefined) patch.text = op.text;
  if (op.dx !== undefined) patch.dx = op.dx;
  if (op.dy !== undefined) patch.dy = op.dy;
  if (op.width !== undefined) patch.width = op.width;
  if (op.fill !== undefined) {
    if (op.fill === null) {
      patch.fill = null;
    } else {
      const normalized = parseSpeechBubbleColor(op.fill);
      if (normalized == null) {
        return { ok: false, message: "fill は #rgb または #rrggbb にしてください。" };
      }
      patch.fill = normalized;
    }
  }
  if (op.textColor !== undefined) {
    if (op.textColor === null) {
      patch.textColor = null;
    } else {
      const normalized = parseSpeechBubbleColor(op.textColor);
      if (normalized == null) {
        return {
          ok: false,
          message: "textColor は #rgb または #rrggbb にしてください。",
        };
      }
      patch.textColor = normalized;
    }
  }
  if (op.bold !== undefined) {
    patch.bold = op.bold === true ? true : null;
  }
  if (op.fontSize !== undefined) {
    if (op.fontSize === null || op.fontSize === "md") {
      patch.fontSize = null;
    } else {
      const parsed = parseSpeechBubbleFontSize(op.fontSize);
      if (parsed == null) {
        return {
          ok: false,
          message: 'fontSize は "sm" または "lg" にしてください。',
        };
      }
      patch.fontSize = parsed;
    }
  }
  if (op.textAlign !== undefined) {
    if (op.textAlign === null || op.textAlign === "left") {
      patch.textAlign = null;
    } else if (op.textAlign === "center" || op.textAlign === "right") {
      patch.textAlign = op.textAlign;
    } else {
      return {
        ok: false,
        message: 'textAlign は "center"、"right"、null、または "left" にしてください。',
      };
    }
  }
  let next = replaceSpeechBubble(list, op.bubbleId, patch);
  if (next == null) {
    return { ok: true, document };
  }
  const touchesOrder =
    op.dx !== undefined || op.dy !== undefined || op.width !== undefined;
  if (touchesOrder) {
    next = moveSpeechBubbleToEnd(next, op.bubbleId);
  }
  return { ok: true, document: { ...document, bubbles: next } };
}

export function tryMcpDeleteBubble(
  document: ScheduleDocument,
  op: McpEditPlanDeleteBubbleOp,
  _visibleRows: readonly VisibleRow[],
): McpEditPlanApplyResult {
  void _visibleRows;
  const list = speechBubblesOrEmpty(document.bubbles);
  if (!list.some((item) => item.id === op.bubbleId)) {
    return { ok: false, message: "吹き出しが見つかりません。" };
  }
  if (op.attached === "keep") {
    return {
      ok: false,
      message:
        'attached の "keep" は使えません。子がある吹き出しは子孫ごと削除されます。',
    };
  }
  const children = directChildrenOfBubble(list, op.bubbleId);
  if (children.length === 0) {
    const next = removeSpeechBubble(document.bubbles, op.bubbleId);
    return { ok: true, document: { ...document, bubbles: next } };
  }
  const next = removeSpeechBubbleAndDescendants(list, op.bubbleId);
  return { ok: true, document: { ...document, bubbles: next } };
}

export function applyMcpEditPlanOps(
  document: ScheduleDocument,
  ops: readonly McpEditPlanOp[],
  visibleRows: readonly VisibleRow[],
): { ok: true; document: ScheduleDocument; movedTo?: string } | { ok: false; message: string } {
  let current = cloneDocumentForMcpEditPlan(document);
  let movedTo: string | undefined;
  for (const op of ops) {
    let result: McpEditPlanApplyResult;
    switch (op.type) {
      case "setTaskDates":
        result = tryMcpSetTaskDates(current, op.taskId, op.start, op.end);
        break;
      case "setAssigneeIds":
        result = tryMcpSetAssigneeIds(current, op.taskId, op.assigneeIds);
        break;
      case "setPredecessors":
        result = tryMcpSetPredecessors(current, op.taskId, op.predecessors);
        break;
      case "deleteTask":
      case "deleteCategory":
      case "deleteGroup":
      case "deleteOutlineHeading":
        result = tryMcpDeleteInDocument(current, op);
        break;
      case "moveCategory":
        result = tryMcpMoveCategoryInDocument(current, op.categoryId, op.insertIndex);
        break;
      case "moveGroup":
        result = tryMcpMoveGroupInDocument(
          current,
          op.groupId,
          op.targetCategoryId,
          op.insertIndex,
        );
        break;
      case "addBubble":
        result = tryMcpAddBubble(current, op);
        break;
      case "updateBubble":
        result = tryMcpUpdateBubble(current, op);
        break;
      case "deleteBubble":
        result = tryMcpDeleteBubble(current, op, visibleRows);
        break;
      case "moveTask": {
        if (scheduleStoresTasksInOutline(current)) {
          const outlineResult = tryMcpMoveTaskInOutline(
            current,
            visibleRows,
            op.taskId,
            op.targetGroupId,
            op.insertIndex,
          );
          result = outlineResult.ok
            ? {
                ok: true,
                document: outlineResult.document,
                movedTo: `task:${op.targetGroupId}:${op.insertIndex}`,
              }
            : outlineResult;
        } else {
          const catResult = tryMcpMoveTaskInCategories(
            current.categories,
            visibleRows,
            op.taskId,
            op.targetGroupId,
            op.insertIndex,
          );
          result = catResult.ok
            ? {
                ok: true,
                document: {
                  ...current,
                  categories: catResult.document.categories,
                },
                movedTo: `task:${catResult.movedTo.targetGroupId}:${catResult.movedTo.insertIndex}`,
              }
            : catResult;
        }
        break;
      }
      default:
        result = { ok: false, message: "未知の計画の操作です。" };
    }
    if (!result.ok) return result;
    current = coerceOutlineStorageDocument(result.document);
    if (result.movedTo != null) movedTo = result.movedTo;
  }
  return { ok: true, document: coerceOutlineStorageDocument(current), movedTo };
}

export function parseMcpEditPlanOps(
  envelope: Record<string, unknown>,
): { ok: true; ops: McpEditPlanOp[] } | { ok: false; message: string } {
  const raw = envelope.ops;
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, message: "ops に計画の操作を配列で渡してください。" };
  }
  const ops: McpEditPlanOp[] = [];
  for (const item of raw) {
    if (item == null || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, message: "ops の各要素はオブジェクトにしてください。" };
    }
    const op = item as Record<string, unknown>;
    const type = op.type;
    if (type === "setTaskDates") {
      if (
        typeof op.taskId !== "string" ||
        typeof op.start !== "string" ||
        typeof op.end !== "string"
      ) {
        return {
          ok: false,
          message: "setTaskDates には taskId、start、end が要ります。",
        };
      }
      ops.push({ type, taskId: op.taskId, start: op.start, end: op.end });
    } else if (type === "setAssigneeIds") {
      if (typeof op.taskId !== "string" || !Array.isArray(op.assigneeIds)) {
        return {
          ok: false,
          message: "setAssigneeIds には taskId と assigneeIds が要ります。",
        };
      }
      ops.push({
        type,
        taskId: op.taskId,
        assigneeIds: op.assigneeIds.filter(
          (id): id is string => typeof id === "string",
        ),
      });
    } else if (type === "setPredecessors") {
      if (typeof op.taskId !== "string" || !Array.isArray(op.predecessors)) {
        return {
          ok: false,
          message: "setPredecessors には taskId と predecessors が要ります。",
        };
      }
      ops.push({
        type,
        taskId: op.taskId,
        predecessors: op.predecessors.filter(
          (id): id is string => typeof id === "string",
        ),
      });
    } else if (type === "moveTask") {
      if (
        typeof op.taskId !== "string" ||
        typeof op.targetGroupId !== "string" ||
        typeof op.insertIndex !== "number" ||
        !Number.isInteger(op.insertIndex)
      ) {
        return {
          ok: false,
          message: "moveTask には taskId、targetGroupId、insertIndex が要ります。",
        };
      }
      ops.push({
        type,
        taskId: op.taskId,
        targetGroupId: op.targetGroupId,
        insertIndex: op.insertIndex,
      });
    } else if (type === "moveCategory") {
      if (
        typeof op.categoryId !== "string" ||
        typeof op.insertIndex !== "number" ||
        !Number.isInteger(op.insertIndex)
      ) {
        return {
          ok: false,
          message: "moveCategory には categoryId と insertIndex が要ります。",
        };
      }
      ops.push({ type, categoryId: op.categoryId, insertIndex: op.insertIndex });
    } else if (type === "moveGroup") {
      if (
        typeof op.groupId !== "string" ||
        typeof op.targetCategoryId !== "string" ||
        typeof op.insertIndex !== "number" ||
        !Number.isInteger(op.insertIndex)
      ) {
        return {
          ok: false,
          message: "moveGroup には groupId、targetCategoryId、insertIndex が要ります。",
        };
      }
      ops.push({
        type,
        groupId: op.groupId,
        targetCategoryId: op.targetCategoryId,
        insertIndex: op.insertIndex,
      });
    } else if (
      type === "deleteTask" ||
      type === "deleteCategory" ||
      type === "deleteGroup"
    ) {
      const idKey =
        type === "deleteTask"
          ? "taskId"
          : type === "deleteCategory"
            ? "categoryId"
            : "groupId";
      if (typeof op[idKey] !== "string") {
        return { ok: false, message: `${type} には ${idKey} が要ります。` };
      }
      ops.push({ type, [idKey]: op[idKey] } as McpEditPlanDeleteOp);
    } else if (type === "deleteOutlineHeading") {
      if (typeof op.branchId !== "string") {
        return {
          ok: false,
          message: "deleteOutlineHeading には branchId が要ります。",
        };
      }
      ops.push({ type, branchId: op.branchId });
    } else if (type === "addBubble") {
      if (op.target === undefined || op.text === undefined) {
        return { ok: false, message: "addBubble には target と text が要ります。" };
      }
      const target = parseMcpBubbleTarget(
        op.target,
        "addBubble には target と text が要ります。",
      );
      if (!target.ok) return target;
      if (typeof op.text !== "string") {
        return { ok: false, message: "addBubble には target と text が要ります。" };
      }
      const emptyText = bubbleTextEmptyMessage(op.text);
      if (emptyText != null) {
        return { ok: false, message: emptyText };
      }
      const attach = parseBubbleAttach(op.side, op.ratio);
      if (!attach.ok) return attach;
      const dx = parseFiniteDxDy(op.dx, "dx");
      if (!dx.ok) return dx;
      const dy = parseFiniteDxDy(op.dy, "dy");
      if (!dy.ok) return dy;
      const width = parseBubbleWidth(op.width);
      if (!width.ok) return width;
      const fill = parseMcpBubbleColorField(op.fill, "fill");
      if (!fill.ok) return fill;
      const textColor = parseMcpBubbleColorField(op.textColor, "textColor");
      if (!textColor.ok) return textColor;
      const bold = parseMcpBubbleBoldField(op.bold);
      if (!bold.ok) return bold;
      const fontSize = parseMcpBubbleFontSizeField(op.fontSize);
      if (!fontSize.ok) return fontSize;
      const textAlign = parseMcpBubbleTextAlignField(op.textAlign);
      if (!textAlign.ok) return textAlign;
      const addBubble: McpEditPlanAddBubbleOp = {
        type: "addBubble",
        target: target.target,
        text: op.text,
        attach: attach.value,
        dx: dx.value,
        dy: dy.value,
        width: width.value,
      };
      if (fill.value != null) addBubble.fill = fill.value;
      if (textColor.value != null) addBubble.textColor = textColor.value;
      if (bold.value === true) addBubble.bold = true;
      if (fontSize.value != null && fontSize.value !== "md") {
        addBubble.fontSize = fontSize.value;
      }
      if (
        textAlign.value != null &&
        textAlign.value !== "left" &&
        textAlign.value !== undefined
      ) {
        addBubble.textAlign = textAlign.value;
      }
      ops.push(addBubble);
    } else if (type === "updateBubble") {
      if (typeof op.bubbleId !== "string") {
        return { ok: false, message: "吹き出しが見つかりません。" };
      }
      const hasText = op.text !== undefined;
      const hasTarget = op.target !== undefined;
      const hasSide = op.side !== undefined;
      const hasRatio = op.ratio !== undefined;
      const hasDx = op.dx !== undefined;
      const hasDy = op.dy !== undefined;
      const hasWidth = op.width !== undefined;
      const hasFill = Object.prototype.hasOwnProperty.call(op, "fill");
      const hasTextColor = Object.prototype.hasOwnProperty.call(op, "textColor");
      const hasBold = Object.prototype.hasOwnProperty.call(op, "bold");
      const hasFontSize = Object.prototype.hasOwnProperty.call(op, "fontSize");
      const hasTextAlign = Object.prototype.hasOwnProperty.call(op, "textAlign");
      if (
        !hasText &&
        !hasTarget &&
        !hasSide &&
        !hasRatio &&
        !hasDx &&
        !hasDy &&
        !hasWidth &&
        !hasFill &&
        !hasTextColor &&
        !hasBold &&
        !hasFontSize &&
        !hasTextAlign
      ) {
        return { ok: false, message: "変える項目がありません。" };
      }
      if (hasTarget) {
        const parsedTarget = parseMcpBubbleTarget(op.target, "target が不正です。");
        if (!parsedTarget.ok) return parsedTarget;
        (op as { target: SpeechBubble["target"] }).target = parsedTarget.target;
      }
      if (hasSide && parseBubbleAttachSide(op.side) == null) {
        return {
          ok: false,
          message: 'side は top、right、bottom、left のいずれかです。',
        };
      }
      if (hasRatio && parseBubbleAttachRatio(op.ratio) == null) {
        return {
          ok: false,
          message: "ratio は 0 以上 1 以下の有限数にしてください。",
        };
      }
      if (hasText) {
        if (typeof op.text !== "string") {
          return { ok: false, message: "文が空です。" };
        }
        const emptyText = bubbleTextEmptyMessage(op.text);
        if (emptyText != null) {
          return { ok: false, message: emptyText };
        }
      }
      if (hasDx) {
        const dx = parseFiniteDxDy(op.dx, "dx");
        if (!dx.ok) return dx;
      }
      if (hasDy) {
        const dy = parseFiniteDxDy(op.dy, "dy");
        if (!dy.ok) return dy;
      }
      if (hasWidth) {
        const width = parseBubbleWidth(op.width);
        if (!width.ok) return width;
      }
      let fillValue: string | null | undefined;
      if (hasFill) {
        const fill = parseMcpBubbleColorField(op.fill, "fill");
        if (!fill.ok) return fill;
        fillValue = fill.value;
      }
      let textColorValue: string | null | undefined;
      if (hasTextColor) {
        const textColor = parseMcpBubbleColorField(op.textColor, "textColor");
        if (!textColor.ok) return textColor;
        textColorValue = textColor.value;
      }
      let boldValue: true | null | undefined;
      if (hasBold) {
        const bold = parseMcpBubbleBoldField(op.bold);
        if (!bold.ok) return bold;
        boldValue = bold.value === true ? true : bold.value === null ? null : undefined;
      }
      let fontSizeValue: McpEditPlanUpdateBubbleOp["fontSize"];
      if (hasFontSize) {
        const fontSize = parseMcpBubbleFontSizeField(op.fontSize);
        if (!fontSize.ok) return fontSize;
        fontSizeValue =
          fontSize.value === undefined
            ? undefined
            : fontSize.value === null || fontSize.value === "md"
              ? null
              : fontSize.value;
      }
      let textAlignValue: McpEditPlanUpdateBubbleOp["textAlign"];
      if (hasTextAlign) {
        const textAlign = parseMcpBubbleTextAlignField(op.textAlign);
        if (!textAlign.ok) return textAlign;
        textAlignValue =
          textAlign.value === undefined
            ? undefined
            : textAlign.value === null || textAlign.value === "left"
              ? null
              : textAlign.value;
      }
      const parsed: McpEditPlanUpdateBubbleOp = {
        type: "updateBubble",
        bubbleId: op.bubbleId,
      };
      if (hasTarget) parsed.target = op.target as SpeechBubble["target"];
      if (hasSide) parsed.side = op.side as BubbleAttach["side"];
      if (hasRatio) parsed.ratio = op.ratio as number;
      if (hasText) parsed.text = op.text as string;
      if (hasDx) parsed.dx = op.dx as number;
      if (hasDy) parsed.dy = op.dy as number;
      if (hasWidth) parsed.width = op.width as number;
      if (hasFill) parsed.fill = fillValue ?? null;
      if (hasTextColor) parsed.textColor = textColorValue ?? null;
      if (hasBold) parsed.bold = boldValue === true ? true : boldValue === null ? null : undefined;
      if (hasFontSize) parsed.fontSize = fontSizeValue;
      if (hasTextAlign) parsed.textAlign = textAlignValue;
      ops.push(parsed);
    } else if (type === "deleteBubble") {
      if (typeof op.bubbleId !== "string") {
        return { ok: false, message: "吹き出しが見つかりません。" };
      }
      const parsed: McpEditPlanDeleteBubbleOp = {
        type: "deleteBubble",
        bubbleId: op.bubbleId,
      };
      if ("attached" in op && op.attached !== undefined) {
        if (op.attached === "keep") {
          return {
            ok: false,
            message:
              'attached の "keep" は使えません。子がある吹き出しは子孫ごと削除されます。',
          };
        }
        if (op.attached !== "delete") {
          return {
            ok: false,
            message: 'attached は "delete" にしてください。',
          };
        }
        parsed.attached = op.attached;
      }
      ops.push(parsed);
    } else {
      return { ok: false, message: "未知の計画の操作です。" };
    }
  }
  return { ok: true, ops };
}
