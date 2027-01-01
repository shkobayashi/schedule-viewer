// 責務: 操作 ID を正式名と右クリックの固定ラベルへ結びつける。

import { OPERATION_FORMAL, lineagePaletteLabel } from "./operationLabels";
import { OPERATION_ID, type OperationId } from "./operationIds";

type FormalKey = keyof typeof OPERATION_FORMAL;

/** `OPERATION_FORMAL` のキーへつなぐ操作 ID。 */
export const OPERATION_FORMAL_LINK: Partial<Record<OperationId, FormalKey>> = {
  [OPERATION_ID.editTask]: "editTask",
  [OPERATION_ID.deleteTask]: "deleteTask",
  [OPERATION_ID.duplicateTask]: "duplicateTask",
  [OPERATION_ID.note]: "note",
  [OPERATION_ID.addMilestone]: "addMilestone",
  [OPERATION_ID.editMilestone]: "editTask",
  [OPERATION_ID.deleteMilestone]: "deleteTask",
  [OPERATION_ID.deleteHierarchy]: "deleteTask",
  [OPERATION_ID.deleteSpeechBubble]: "deleteTask",
};

/** 右クリック専用の固定ラベル（`docs/operation-entries.md` の「右クリック」列）。 */
export const CONTEXT_MENU_FIXED_LABEL: Partial<Record<OperationId, string>> = {
  [OPERATION_ID.hideMilestoneMark]: "非表示",
  [OPERATION_ID.showOnlyMilestoneMark]: "このマイルストンだけ表示",
  [OPERATION_ID.hideMilestoneGroup]: "非表示",
  [OPERATION_ID.showOnlyMilestoneGroup]: "この行だけ表示",
  [OPERATION_ID.renameHierarchy]: "名前を変更",
  [OPERATION_ID.addCategoryBelow]: "下にカテゴリを追加",
  [OPERATION_ID.addGroupToCategory]: "グループを追加",
  [OPERATION_ID.addGroupBelow]: "下にグループを追加",
  [OPERATION_ID.unlinkPredecessor]: "線を外す",
  [OPERATION_ID.unlinkConnection]: "繋がりを外す",
  [OPERATION_ID.addConnection]: "繋がり",
  [OPERATION_ID.addSpeechBubble]: "吹き出しを追加",
  [OPERATION_ID.deleteSpeechBubble]: "削除",
  [OPERATION_ID.speechBubbleFillColor]: "地の色",
  [OPERATION_ID.speechBubbleTextColor]: "文字色",
  [OPERATION_ID.resetSpeechBubbleFill]: "地の色を既定に戻す",
  [OPERATION_ID.resetSpeechBubbleTextColor]: "文字色を既定に戻す",
  [OPERATION_ID.speechBubbleBold]: "太字",
  [OPERATION_ID.speechBubbleFontSizeSm]: "小",
  [OPERATION_ID.speechBubbleFontSizeMd]: "中",
  [OPERATION_ID.speechBubbleFontSizeLg]: "大",
  [OPERATION_ID.speechBubbleTextAlignLeft]: "左",
  [OPERATION_ID.speechBubbleTextAlignCenter]: "中央",
  [OPERATION_ID.speechBubbleTextAlignRight]: "右",
};

/** パレット専用（右クリック列・主表の固定ラベル検査の対象外）。 */
const PALETTE_ONLY_CONTEXT_LABEL: Partial<Record<OperationId, string>> = {
  [OPERATION_ID.editSpeechBubble]: OPERATION_FORMAL.editSpeechBubble,
  [OPERATION_ID.toggleSpeechBubbleBold]: OPERATION_FORMAL.toggleSpeechBubbleBold,
  [OPERATION_ID.setSpeechBubbleFontSizeSm]: OPERATION_FORMAL.setSpeechBubbleFontSizeSm,
  [OPERATION_ID.setSpeechBubbleFontSizeMd]: OPERATION_FORMAL.setSpeechBubbleFontSizeMd,
  [OPERATION_ID.setSpeechBubbleFontSizeLg]: OPERATION_FORMAL.setSpeechBubbleFontSizeLg,
  [OPERATION_ID.selectNextSpeechBubble]: OPERATION_FORMAL.selectNextSpeechBubble,
  [OPERATION_ID.selectPreviousSpeechBubble]: OPERATION_FORMAL.selectPreviousSpeechBubble,
  [OPERATION_ID.toggleBubblesHidden]: OPERATION_FORMAL.hideSpeechBubbles,
};

export type ContextMenuLabelContext = {
  tentative?: boolean;
  lineageActive?: boolean;
  levelName?: string;
  childName?: string;
  collapsedOnScreen?: boolean;
};

export function operationFormalLabel(
  formalKey: FormalKey,
): (typeof OPERATION_FORMAL)[FormalKey] {
  return OPERATION_FORMAL[formalKey];
}

export function contextMenuLabel(
  operationId: OperationId,
  ctx: ContextMenuLabelContext = {},
): string {
  if (
    operationId === OPERATION_ID.toggleTaskConfidence ||
    operationId === OPERATION_ID.toggleMilestoneConfidence
  ) {
    return ctx.tentative ? "確定にする" : "未確定にする";
  }
  if (operationId === OPERATION_ID.toggleLineage) {
    return lineagePaletteLabel(ctx.lineageActive ?? false);
  }
  if (operationId === OPERATION_ID.addOutlineSibling) {
    return `下に${ctx.levelName ?? "階層"}を追加`;
  }
  if (operationId === OPERATION_ID.addOutlineChild) {
    return `${ctx.childName ?? "階層"}を追加`;
  }
  if (operationId === OPERATION_ID.toggleSpeechBubbleCollapsed) {
    return ctx.collapsedOnScreen ? "広げる" : "畳む";
  }
  const fixed = CONTEXT_MENU_FIXED_LABEL[operationId];
  if (fixed != null) return fixed;
  const paletteOnly = PALETTE_ONLY_CONTEXT_LABEL[operationId];
  if (paletteOnly != null) return paletteOnly;
  const formalKey = OPERATION_FORMAL_LINK[operationId];
  if (formalKey != null) return OPERATION_FORMAL[formalKey];
  throw new Error(`contextMenuLabel: unmapped operationId ${operationId}`);
}
