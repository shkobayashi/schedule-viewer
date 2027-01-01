// 責務: パレット・☰・右クリックで同じ操作を指す操作 ID の正本を持つ。

/**
 * 操作 ID の正本（Issue #490 PR 3 以降）。
 * パレット・☰・右クリックで同じ操作を指すときは同じ文字列に揃える。
 */
export const OPERATION_ID = {
  editTask: "editTask",
  deleteTask: "deleteTask",
  duplicateTask: "duplicateTask",
  note: "note",
  addMilestone: "addMilestone",
  toggleTaskConfidence: "toggleTaskConfidence",
  toggleMilestoneConfidence: "toggleMilestoneConfidence",
  toggleLineage: "toggleLineage",
  hideMilestoneMark: "hideMilestoneMark",
  showOnlyMilestoneMark: "showOnlyMilestoneMark",
  hideMilestoneGroup: "hideMilestoneGroup",
  showOnlyMilestoneGroup: "showOnlyMilestoneGroup",
  editMilestone: "editMilestone",
  deleteMilestone: "deleteMilestone",
  unlinkPredecessor: "unlinkPredecessor",
  unlinkConnection: "unlinkConnection",
  renameHierarchy: "renameHierarchy",
  addCategoryBelow: "addCategoryBelow",
  addGroupToCategory: "addGroupToCategory",
  addGroupBelow: "addGroupBelow",
  addOutlineSibling: "addOutlineSibling",
  addOutlineChild: "addOutlineChild",
  deleteHierarchy: "deleteHierarchy",
  addConnection: "addConnection",
  addSpeechBubble: "addSpeechBubble",
  editSpeechBubble: "editSpeechBubble",
  deleteSpeechBubble: "deleteSpeechBubble",
  speechBubbleFillColor: "speechBubbleFillColor",
  speechBubbleTextColor: "speechBubbleTextColor",
  resetSpeechBubbleFill: "resetSpeechBubbleFill",
  resetSpeechBubbleTextColor: "resetSpeechBubbleTextColor",
  speechBubbleBold: "speechBubbleBold",
  speechBubbleFontSizeSm: "speechBubbleFontSizeSm",
  speechBubbleFontSizeMd: "speechBubbleFontSizeMd",
  speechBubbleFontSizeLg: "speechBubbleFontSizeLg",
  speechBubbleTextAlignLeft: "speechBubbleTextAlignLeft",
  speechBubbleTextAlignCenter: "speechBubbleTextAlignCenter",
  speechBubbleTextAlignRight: "speechBubbleTextAlignRight",
  toggleSpeechBubbleCollapsed: "toggleSpeechBubbleCollapsed",
  toggleSpeechBubbleBold: "toggleSpeechBubbleBold",
  setSpeechBubbleFontSizeSm: "setSpeechBubbleFontSizeSm",
  setSpeechBubbleFontSizeMd: "setSpeechBubbleFontSizeMd",
  setSpeechBubbleFontSizeLg: "setSpeechBubbleFontSizeLg",
  selectNextSpeechBubble: "selectNextSpeechBubble",
  selectPreviousSpeechBubble: "selectPreviousSpeechBubble",
  toggleBubblesHidden: "toggleBubblesHidden",
} as const;

export type OperationId = (typeof OPERATION_ID)[keyof typeof OPERATION_ID];

/** 右クリックメニューで使う操作 ID。 */
export type ContextMenuOperationId = OperationId;

/** `src/features/commands/model/commandPalette.ts` の ID と共有する操作（値が一致すること）。 */
export const COMMAND_PALETTE_OPERATION_IDS = [
  OPERATION_ID.editTask,
  OPERATION_ID.deleteTask,
  OPERATION_ID.duplicateTask,
  OPERATION_ID.note,
  OPERATION_ID.addMilestone,
  OPERATION_ID.addSpeechBubble,
  OPERATION_ID.editSpeechBubble,
  OPERATION_ID.deleteSpeechBubble,
  OPERATION_ID.toggleSpeechBubbleBold,
  OPERATION_ID.setSpeechBubbleFontSizeSm,
  OPERATION_ID.setSpeechBubbleFontSizeMd,
  OPERATION_ID.setSpeechBubbleFontSizeLg,
  OPERATION_ID.selectNextSpeechBubble,
  OPERATION_ID.selectPreviousSpeechBubble,
] as const;

export type CommandPaletteLinkedOperationId =
  (typeof COMMAND_PALETTE_OPERATION_IDS)[number];
