// 責務: キー押下から、アプリが実行する操作を決める。

import type { ChartPointer } from "../../bar/model/chartHitTest";
import {
  blocksBrowserShortcut,
  blocksEditShortcut,
  blocksLinkShortcut,
  chartScrollOffset,
  matchAppShortcut,
  matchChartScroll,
  matchDisplayScale,
  matchDiffCopy,
  matchMacAppQuit,
  matchAddMilestoneShortcut,
  matchAddTaskShortcut,
  matchDuplicateTaskShortcut,
  matchOpenCommandPalette,
  matchOpenShortcutsHelp,
  matchReorderTaskShortcut,
  matchGoToday,
  matchOpenSettings,
  matchRenameF2,
  matchSpeechBubbleCollapseShortcut,
  matchSpeechBubbleStepShortcut,
  matchToggleConfidence,
  matchToggleFilterPanel,
  matchToggleLineage,
  matchConnectionLinkShortcut,
  matchViewTier,
  type DisplayScaleDirection,
  type ReorderTaskDirection,
  type ShortcutKeyEvent,
  type ViewTierShortcut,
} from "./shortcuts";
import type { ChartLinkKind } from "../../dependency-line/model/chartLinkMode";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
} from "../../speech-bubble/model/speechBubbleSelection";
import type { ScheduleId } from "../../../core/schedule/types";

export type AppKeyTarget = {
  tagName: string;
  isContentEditable: boolean;
} | null;

export type AppKeyAction =
  | { type: "scroll"; x: number; y: number }
  | { type: "clearLink" }
  | { type: "toggleLink" }
  | { type: "toggleConnectionLink" }
  | { type: "note" }
  | { type: "edit" }
  | { type: "focusDetailName" }
  | { type: "selectTaskPrev" }
  | { type: "selectTaskNext" }
  | { type: "selectTaskPrevExtend" }
  | { type: "selectTaskNextExtend" }
  | { type: "shiftTaskDates"; deltaDays: number }
  | { type: "shiftTaskEnd"; deltaDays: number }
  | { type: "deleteLink"; fromId: ScheduleId; toId: ScheduleId; kind: "predecessor" | "connection" }
  | { type: "deleteTask" }
  | { type: "save" }
  | { type: "saveAs" }
  | { type: "open" }
  | { type: "openNewWindow" }
  | { type: "find" }
  | { type: "openDiffCopy" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "displayScale"; direction: DisplayScaleDirection }
  | { type: "openShortcuts" }
  | { type: "openCommandPalette" }
  | { type: "closeCommandPalette" }
  | { type: "closeWindow" }
  | { type: "quitApplication" }
  | { type: "addTask" }
  | { type: "addMilestone" }
  | { type: "duplicateTask" }
  | { type: "reorderTaskInGroup"; direction: ReorderTaskDirection; insertIndex: number }
  | { type: "openSettings" }
  | { type: "goToday" }
  | { type: "setViewTier"; tier: ViewTierShortcut }
  | { type: "toggleLineage" }
  | { type: "toggleFilterPanel" }
  | { type: "toggleTaskConfidence" }
  | { type: "editSpeechBubble"; bubbleId?: ScheduleId }
  | { type: "selectSpeechBubblePrev" }
  | { type: "selectSpeechBubbleNext" }
  | { type: "toggleSpeechBubbleCollapse" }
  | { type: "expandSpeechBubble"; bubbleId: ScheduleId }
  | { type: "none" };

export type AppKeyDecision = {
  preventDefault: boolean;
  closeMenu: boolean;
  action: AppKeyAction;
};

function speechBubbleEditTarget(input: {
  selectedBubbleId: ScheduleId | null;
  hoveredBubbleId: ScheduleId | null;
  speechBubbleTextEditing: boolean;
}): ScheduleId | null {
  if (input.speechBubbleTextEditing) return null;
  return input.hoveredBubbleId ?? input.selectedBubbleId;
}

export function allowsDocumentUndo(input: {
  dialogOpen: boolean;
  target: AppKeyTarget;
}): boolean {
  if (input.dialogOpen) return false;
  if (input.target == null) return true;
  if (input.target.isContentEditable) return false;
  const tag = input.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return false;
  return true;
}

export function decideAppKey(input: {
  event: ShortcutKeyEvent & { repeat: boolean };
  dialogOpen: boolean;
  commandPaletteOpen: boolean;
  macAppQuit: boolean;
  isTauriDesktop: boolean;
  menuOpen: boolean;
  target: AppKeyTarget;
  linkSourceId: ScheduleId | null;
  linkKind: ChartLinkKind | null;
  fileBusy: boolean;
  pointer: ChartPointer;
  selectedTaskId: ScheduleId | null;
  selectedTaskCount: number;
  rowHeight: number;
  startupSettled: boolean;
  canReorderInGroup: boolean;
  taskIndexInGroup: number | null;
  groupTaskCount: number;
  diffStripListFocused: boolean;
  filterPanelOpen: boolean;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  hoveredBubbleId?: ScheduleId | null;
  speechBubbleTextEditing: boolean;
  speechBubbleDragInteractionLocked?: boolean;
  visibleSpeechBubbleCount: number;
  isSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => boolean;
}): AppKeyDecision {
  const hoveredBubbleId = input.hoveredBubbleId ?? null;
  const selectedBubbleIds =
    input.selectedBubbleIds ??
    (input.selectedBubbleId != null ? [input.selectedBubbleId] : []);
  const selectedTaskIds = input.selectedTaskIds ?? [];
  const soleSelectedBubble = soleSelectedBubbleId(selectedBubbleIds);
  const bubbleSingleActionAllowed = singleBubbleActionAllowed(
    selectedBubbleIds,
    selectedTaskIds,
  );
  const bothSelectionEmpty =
    selectedBubbleIds.length === 0 && selectedTaskIds.length === 0;
  const { event } = input;
  const targetFields = input.target ?? {
    tagName: "",
    isContentEditable: false,
  };
  const blocksEditKeys = input.target != null && blocksEditShortcut(targetFields);
  const blocksLinkKeys = input.target != null && blocksLinkShortcut(targetFields);
  const paletteToggle = matchOpenCommandPalette(event, {
    dialogOpen: input.dialogOpen,
    commandPaletteOpen: input.commandPaletteOpen,
  });
  if (paletteToggle === "open") {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "openCommandPalette" },
    };
  }
  if (paletteToggle === "close") {
    return {
      preventDefault: true,
      closeMenu: false,
      action: { type: "closeCommandPalette" },
    };
  }
  if (input.commandPaletteOpen) {
    return { preventDefault: false, closeMenu: false, action: { type: "none" } };
  }
  if (
    input.macAppQuit &&
    matchMacAppQuit(event, {
      dialogOpen: input.dialogOpen,
      commandPaletteOpen: input.commandPaletteOpen,
    })
  ) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "quitApplication" },
    };
  }
  if (
    matchOpenShortcutsHelp(event, {
      dialogOpen: input.dialogOpen,
      blocksEditKeys,
    })
  ) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "openShortcuts" },
    };
  }
  if (input.diffStripListFocused && !input.dialogOpen) {
    if (matchDiffCopy(event, { dialogOpen: false, fileBusy: input.fileBusy })) {
      return {
        preventDefault: true,
        closeMenu: true,
        action: { type: "openDiffCopy" },
      };
    }
    return { preventDefault: false, closeMenu: false, action: { type: "none" } };
  }
  if (
    !input.dialogOpen &&
    !input.filterPanelOpen &&
    !event.ctrlKey &&
    !event.metaKey &&
    !blocksEditShortcut(
      input.target ?? { tagName: "", isContentEditable: false },
    )
  ) {
    if (event.altKey && !event.repeat) {
      const delta =
        event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (delta !== 0 && input.selectedTaskCount > 0) {
        if (event.shiftKey) {
          if (input.selectedTaskId == null) {
            return { preventDefault: true, closeMenu: true, action: { type: "none" } };
          }
          return {
            preventDefault: true,
            closeMenu: true,
            action: { type: "shiftTaskEnd", deltaDays: delta },
          };
        }
        return {
          preventDefault: true,
          closeMenu: true,
          action: { type: "shiftTaskDates", deltaDays: delta },
        };
      }
    }
    if (
      !event.altKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      const extend = event.shiftKey;
      const up = event.key === "ArrowUp";
      return {
        preventDefault: true,
        closeMenu: true,
        action: {
          type: extend
            ? up
              ? "selectTaskPrevExtend"
              : "selectTaskNextExtend"
            : up
              ? "selectTaskPrev"
              : "selectTaskNext",
        },
      };
    }
  }

  const chartScroll = matchChartScroll(event, { dialogOpen: input.dialogOpen });
  if (chartScroll) {
    const offset = chartScrollOffset(chartScroll, input.rowHeight);
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "scroll", x: offset.x, y: offset.y },
    };
  }

  if (matchDiffCopy(event, { dialogOpen: input.dialogOpen, fileBusy: input.fileBusy })) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "openDiffCopy" },
    };
  }

  const displayScale = matchDisplayScale(event);
  if (displayScale) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "displayScale", direction: displayScale },
    };
  }

  const navModCtx = {
    dialogOpen: input.dialogOpen,
    blocksLinkKeys,
    linkSourceId: input.linkSourceId,
    selectedTaskCount: input.selectedTaskCount,
  };
  if (matchOpenSettings(event, navModCtx)) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "openSettings" },
    };
  }
  const viewTier = matchViewTier(event, navModCtx);
  if (viewTier) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "setViewTier", tier: viewTier },
    };
  }
  if (matchToggleFilterPanel(event, navModCtx)) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "toggleFilterPanel" },
    };
  }
  if (matchToggleLineage(event, navModCtx)) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "toggleLineage" },
    };
  }
  if (matchToggleConfidence(event, navModCtx)) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "toggleTaskConfidence" },
    };
  }

  const navEditCtx = {
    dialogOpen: input.dialogOpen,
    blocksEditKeys,
    selectedTaskCount: input.selectedTaskCount,
    selectedBubbleCount: selectedBubbleIds.length,
    commandPaletteOpen: input.commandPaletteOpen,
  };
  const speechBubbleNavCtx = {
    dialogOpen: input.dialogOpen,
    blocksEditKeys,
    filterPanelOpen: input.filterPanelOpen,
    linkSourceId: input.linkSourceId,
    speechBubbleTextEditing: input.speechBubbleTextEditing,
    visibleSpeechBubbleCount: input.visibleSpeechBubbleCount,
  };
  const speechBubbleStep = matchSpeechBubbleStepShortcut(
    event,
    speechBubbleNavCtx,
  );
  if (speechBubbleStep != null) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: {
        type:
          speechBubbleStep === "prev"
            ? "selectSpeechBubblePrev"
            : "selectSpeechBubbleNext",
      },
    };
  }
  let collapseTargetId: ScheduleId | null = null;
  if (bubbleSingleActionAllowed && soleSelectedBubble != null) {
    collapseTargetId = soleSelectedBubble;
  } else if (bothSelectionEmpty && hoveredBubbleId != null) {
    collapseTargetId = hoveredBubbleId;
  }
  if (
    collapseTargetId != null &&
    matchSpeechBubbleCollapseShortcut(event, {
      ...speechBubbleNavCtx,
      selectedBubbleId: collapseTargetId,
    })
  ) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "toggleSpeechBubbleCollapse" },
    };
  }
  if (matchGoToday(event, navEditCtx)) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "goToday" },
    };
  }
  if (
    event.key === "F2" &&
    !input.dialogOpen &&
    !blocksEditKeys &&
    bubbleSingleActionAllowed &&
    soleSelectedBubble != null &&
    !input.speechBubbleTextEditing
  ) {
    const bubbleId = soleSelectedBubble;
    const collapsed = input.isSpeechBubbleCollapsed?.(bubbleId) ?? false;
    return {
      preventDefault: true,
      closeMenu: true,
      action: collapsed
        ? { type: "expandSpeechBubble", bubbleId }
        : { type: "editSpeechBubble", bubbleId },
    };
  }
  if (matchRenameF2(event, navEditCtx)) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "focusDetailName" },
    };
  }

  const workflowContext = {
    dialogOpen: input.dialogOpen,
    blocksLinkKeys,
  };
  const workflowKeyContext = {
    dialogOpen: false,
    blocksLinkKeys,
  };
  const reorderKey = matchReorderTaskShortcut(event, workflowKeyContext);
  const isWorkflowShortcutKey =
    reorderKey != null ||
    matchAddTaskShortcut(event, workflowKeyContext) ||
    matchAddMilestoneShortcut(event, workflowKeyContext) ||
    matchDuplicateTaskShortcut(event, workflowKeyContext);
  if (
    isWorkflowShortcutKey &&
    !blocksLinkKeys &&
    (input.dialogOpen || input.linkSourceId != null)
  ) {
    return {
      preventDefault: true,
      closeMenu: true,
      action: { type: "none" },
    };
  }
  if (!input.dialogOpen && input.linkSourceId == null) {
    const reorderDir = matchReorderTaskShortcut(event, workflowContext);
    if (reorderDir != null) {
      const preventReorder = true;
      if (event.repeat) {
        return {
          preventDefault: preventReorder,
          closeMenu: true,
          action: { type: "none" },
        };
      }
      if (
        !input.startupSettled ||
        input.selectedTaskId == null ||
        !input.canReorderInGroup ||
        input.taskIndexInGroup == null
      ) {
        return {
          preventDefault: preventReorder,
          closeMenu: true,
          action: { type: "none" },
        };
      }
      const current = input.taskIndexInGroup;
      const insertIndex =
        reorderDir === "up" ? current - 1 : current + 1;
      if (insertIndex < 0 || insertIndex >= input.groupTaskCount) {
        return {
          preventDefault: preventReorder,
          closeMenu: true,
          action: { type: "none" },
        };
      }
      return {
        preventDefault: preventReorder,
        closeMenu: true,
        action: {
          type: "reorderTaskInGroup",
          direction: reorderDir,
          insertIndex,
        },
      };
    }

    const opensDialog =
      matchAddTaskShortcut(event, workflowContext) ||
      matchAddMilestoneShortcut(event, workflowContext) ||
      matchDuplicateTaskShortcut(event, workflowContext);
    if (opensDialog) {
      const preventDialog = true;
      if (event.repeat) {
        return {
          preventDefault: preventDialog,
          closeMenu: true,
          action: { type: "none" },
        };
      }
      if (matchAddTaskShortcut(event, workflowContext)) {
        return {
          preventDefault: preventDialog,
          closeMenu: true,
          action: { type: "addTask" },
        };
      }
      if (matchAddMilestoneShortcut(event, workflowContext)) {
        return {
          preventDefault: preventDialog,
          closeMenu: true,
          action: { type: "addMilestone" },
        };
      }
      if (input.selectedTaskId == null) {
        return {
          preventDefault: preventDialog,
          closeMenu: true,
          action: { type: "none" },
        };
      }
      return {
        preventDefault: preventDialog,
        closeMenu: true,
        action: { type: "duplicateTask" },
      };
    }
  }

  let preventDefault = blocksBrowserShortcut(event);
  if (
    event.key === "Escape" &&
    !input.dialogOpen &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  ) {
    if (input.menuOpen) {
      return { preventDefault, closeMenu: false, action: { type: "none" } };
    }
    if (input.linkSourceId != null || input.linkKind != null) {
      return {
        preventDefault: true,
        closeMenu: false,
        action: { type: "clearLink" },
      };
    }
    return { preventDefault, closeMenu: false, action: { type: "none" } };
  }

  if (
    matchConnectionLinkShortcut(event, {
      dialogOpen: input.dialogOpen,
      blocksLinkKeys,
    })
  ) {
    const preventConnectionLink = true;
    if (event.repeat) {
      return {
        preventDefault: preventConnectionLink,
        closeMenu: true,
        action: { type: "none" },
      };
    }
    return {
      preventDefault: preventConnectionLink,
      closeMenu: true,
      action: { type: "toggleConnectionLink" },
    };
  }

  const shortcut = matchAppShortcut(event, {
    dialogOpen: input.dialogOpen,
    blocksEditKeys,
    blocksLinkKeys,
  });
  if (shortcut) {
    preventDefault = true;
    if (event.repeat) {
      return { preventDefault, closeMenu: true, action: { type: "none" } };
    }
    if (shortcut === "note") {
      if (input.linkSourceId != null || input.selectedTaskId == null) {
        return { preventDefault, closeMenu: true, action: { type: "none" } };
      }
      return { preventDefault, closeMenu: true, action: { type: "note" } };
    }
    if (shortcut === "link") {
      return { preventDefault, closeMenu: true, action: { type: "toggleLink" } };
    }
    if (shortcut === "edit") {
      if (input.speechBubbleDragInteractionLocked) {
        return { preventDefault, closeMenu: true, action: { type: "none" } };
      }
      if (input.linkSourceId != null) {
        return { preventDefault, closeMenu: true, action: { type: "none" } };
      }
      const bubbleEditId = speechBubbleEditTarget({
        selectedBubbleId: soleSelectedBubble,
        hoveredBubbleId,
        speechBubbleTextEditing: input.speechBubbleTextEditing,
      });
      if (bubbleEditId != null) {
        if (
          !singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds) &&
          !(bothSelectionEmpty && hoveredBubbleId != null)
        ) {
          return { preventDefault, closeMenu: true, action: { type: "none" } };
        }
        const collapsed =
          input.isSpeechBubbleCollapsed?.(bubbleEditId) ?? false;
        return {
          preventDefault,
          closeMenu: true,
          action: collapsed
            ? { type: "expandSpeechBubble", bubbleId: bubbleEditId }
            : { type: "editSpeechBubble" },
        };
      }
      return {
        preventDefault,
        closeMenu: true,
        action: { type: "focusDetailName" },
      };
    }
    if (shortcut === "delete") {
      const hovered = input.pointer.link;
      if (hovered && !input.pointer.overTask && !input.pointer.overMilestone) {
        return {
          preventDefault,
          closeMenu: true,
          action: {
            type: "deleteLink",
            fromId: hovered.fromId,
            toId: hovered.toId,
            kind: hovered.kind,
          },
        };
      }
      if (
        input.selectedBubbleId != null &&
        !input.speechBubbleTextEditing
      ) {
        return { preventDefault, closeMenu: true, action: { type: "none" } };
      }
      if (input.selectedTaskCount > 0) {
        return { preventDefault, closeMenu: true, action: { type: "deleteTask" } };
      }
      return { preventDefault, closeMenu: true, action: { type: "none" } };
    }
    if (input.fileBusy && shortcut !== "find") {
      return { preventDefault, closeMenu: true, action: { type: "none" } };
    }
    if (shortcut === "save") {
      return { preventDefault, closeMenu: true, action: { type: "save" } };
    }
    if (shortcut === "saveAs") {
      return { preventDefault, closeMenu: true, action: { type: "saveAs" } };
    }
    if (shortcut === "open") {
      return { preventDefault, closeMenu: true, action: { type: "open" } };
    }
    if (shortcut === "openNew") {
      if (!input.isTauriDesktop) {
        return { preventDefault: false, closeMenu: true, action: { type: "none" } };
      }
      return { preventDefault, closeMenu: true, action: { type: "openNewWindow" } };
    }
    return { preventDefault, closeMenu: true, action: { type: "find" } };
  }

  if (!allowsDocumentUndo({ dialogOpen: input.dialogOpen, target: input.target })) {
    return { preventDefault, closeMenu: false, action: { type: "none" } };
  }
  const mod = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();
  if (key === "z" && mod && !event.altKey) {
    return {
      preventDefault: true,
      closeMenu: false,
      action: { type: event.shiftKey ? "redo" : "undo" },
    };
  }
  if (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    return { preventDefault: true, closeMenu: false, action: { type: "redo" } };
  }
  return { preventDefault, closeMenu: false, action: { type: "none" } };
}
