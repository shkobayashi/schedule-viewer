// 責務: コマンドパレットの行に出すショートカット文言を返す。

import type { CommandPaletteCommandId } from "./commandPalette";
import {
  addMilestoneShortcutHint,
  addTaskShortcutHint,
  deleteShortcutHint,
  diffCopyShortcutHint,
  editShortcutHint,
  speechBubbleEditShortcutHint,
  fileShortcutHint,
  filterPanelShortcutHint,
  findShortcutHint,
  goTodayShortcutHint,
  lineageToggleShortcutHint,
  connectionLinkShortcutHint,
  linkShortcutHint,
  noteShortcutHint,
  redoShortcutHint,
  settingsShortcutHint,
  undoShortcutHint,
  viewTierShortcutHint,
} from "../../../model/shortcuts";

/** コマンドパレットの行右に出すショートカット（無いときは null）。 */
export function commandPaletteCommandShortcut(
  id: CommandPaletteCommandId,
  commandKey: boolean,
): string | null {
  switch (id) {
    case "open":
      return fileShortcutHint("open", commandKey);
    case "openNewWindow":
      return fileShortcutHint("openNew", commandKey);
    case "save":
      return fileShortcutHint("save", commandKey);
    case "saveAs":
      return fileShortcutHint("saveAs", commandKey);
    case "find":
      return findShortcutHint(commandKey);
    case "toggleFilterPanel":
      return filterPanelShortcutHint(commandKey);
    case "settings":
      return settingsShortcutHint(commandKey);
    case "goToday":
      return goTodayShortcutHint();
    case "tierDay":
      return viewTierShortcutHint("day", commandKey);
    case "tierWeek":
      return viewTierShortcutHint("week", commandKey);
    case "tierMonth":
      return viewTierShortcutHint("month", commandKey);
    case "fit":
      return viewTierShortcutHint("fit", commandKey);
    case "lineage":
      return lineageToggleShortcutHint(commandKey);
    case "copyDiff":
      return diffCopyShortcutHint(commandKey);
    case "undo":
      return undoShortcutHint(commandKey);
    case "redo":
      return redoShortcutHint(commandKey);
    case "link":
      return linkShortcutHint(commandKey);
    case "addConnection":
      return connectionLinkShortcutHint(commandKey);
    case "note":
      return noteShortcutHint(commandKey);
    case "editTask":
      return editShortcutHint();
    case "deleteTask":
      return deleteShortcutHint();
    case "addTask":
      return addTaskShortcutHint(commandKey);
    case "addMilestone":
      return addMilestoneShortcutHint(commandKey);
    case "editSpeechBubble":
      return speechBubbleEditShortcutHint();
    case "deleteSpeechBubble":
      return deleteShortcutHint();
    case "selectPreviousSpeechBubble":
      return commandKey ? "⌘⌥↑" : "Ctrl+Alt+↑";
    case "selectNextSpeechBubble":
      return commandKey ? "⌘⌥↓" : "Ctrl+Alt+↓";
    default:
      return null;
  }
}
