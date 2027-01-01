// 責務: 吹き出しの右クリック項目を組み立てる。

import { Trash2 } from "lucide-react";
import {
  speechBubblePickerColor,
  type SpeechBubbleFontSizePatch,
  type SpeechBubbleTextAlignPatch,
} from "../model/bubbles";
import type { ResolvedColorScheme } from "../../../shared/design/resolvedColorScheme";
import type { ScheduleId, SpeechBubble } from "../../../core/schedule/types";
import { contextMenuLabel } from "../../../shared/operations/operationLabelLink";
import { OPERATION_ID } from "../../../shared/operations/operationIds";
import type { ContextMenuItem } from "../../commands/model/contextMenuTypes";
import { speechBubbleAddMenuItem } from "./speechBubbleAddMenu";

export type SpeechBubbleContextMenuHandlers = {
  createSpeechBubbleForBubbleContextMenu: (
    bubbleId: ScheduleId,
    clientX: number,
    clientY: number,
  ) => void;
  deleteSpeechBubble: (bubbleId: ScheduleId) => void;
  toggleSpeechBubbleCollapsed: (bubbleId: ScheduleId) => void;
  commitSpeechBubbleStyle: (
    bubbleId: ScheduleId,
    patch: {
      fill?: string | null;
      textColor?: string | null;
      bold?: true | false | null;
      fontSize?: SpeechBubbleFontSizePatch;
      textAlign?: SpeechBubbleTextAlignPatch;
    },
  ) => void;
};

export function buildSpeechBubbleContextMenuItems(params: {
  bubbleId: ScheduleId;
  bubbles: readonly SpeechBubble[] | undefined;
  speechBubbleTextEditing: boolean;
  speechBubbleCollapsed: boolean;
  colorScheme: ResolvedColorScheme;
  handlers: SpeechBubbleContextMenuHandlers;
  speechBubbleContextMenu?: {
    clientX: number;
    clientY: number;
  };
}): ContextMenuItem[] {
  const {
    bubbleId,
    bubbles,
    speechBubbleTextEditing,
    speechBubbleCollapsed,
    colorScheme,
    handlers,
    speechBubbleContextMenu,
  } = params;
  const bubble = bubbles?.find((item) => item.id === bubbleId);
  const items: ContextMenuItem[] = [];
  if (!speechBubbleTextEditing && bubble != null) {
    items.push(
      {
        type: "color",
        id: OPERATION_ID.speechBubbleFillColor,
        label: contextMenuLabel(OPERATION_ID.speechBubbleFillColor),
        value: speechBubblePickerColor(bubble, "fill", colorScheme),
        onChange: (value) =>
          handlers.commitSpeechBubbleStyle(bubbleId, { fill: value }),
      },
      {
        type: "color",
        id: OPERATION_ID.speechBubbleTextColor,
        label: contextMenuLabel(OPERATION_ID.speechBubbleTextColor),
        value: speechBubblePickerColor(bubble, "textColor", colorScheme),
        onChange: (value) =>
          handlers.commitSpeechBubbleStyle(bubbleId, { textColor: value }),
      },
    );
    if (bubble.fill != null) {
      items.push({
        type: "item",
        id: OPERATION_ID.resetSpeechBubbleFill,
        label: contextMenuLabel(OPERATION_ID.resetSpeechBubbleFill),
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { fill: null }),
      });
    }
    if (bubble.textColor != null) {
      items.push({
        type: "item",
        id: OPERATION_ID.resetSpeechBubbleTextColor,
        label: contextMenuLabel(OPERATION_ID.resetSpeechBubbleTextColor),
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { textColor: null }),
      });
    }
    items.push(
      { type: "separator", id: "speechBubbleTypographySep" },
      {
        type: "item",
        id: OPERATION_ID.speechBubbleBold,
        label: contextMenuLabel(OPERATION_ID.speechBubbleBold),
        checked: bubble.bold === true,
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, {
            bold: bubble.bold === true ? false : true,
          }),
      },
      {
        type: "label",
        id: "speechBubbleFontSizeHeading",
        label: "文字の大きさ",
      },
      {
        type: "item",
        id: OPERATION_ID.speechBubbleFontSizeSm,
        label: contextMenuLabel(OPERATION_ID.speechBubbleFontSizeSm),
        checked: bubble.fontSize === "sm",
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { fontSize: "sm" }),
      },
      {
        type: "item",
        id: OPERATION_ID.speechBubbleFontSizeMd,
        label: contextMenuLabel(OPERATION_ID.speechBubbleFontSizeMd),
        checked: bubble.fontSize == null,
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { fontSize: "md" }),
      },
      {
        type: "item",
        id: OPERATION_ID.speechBubbleFontSizeLg,
        label: contextMenuLabel(OPERATION_ID.speechBubbleFontSizeLg),
        checked: bubble.fontSize === "lg",
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { fontSize: "lg" }),
      },
      { type: "label", id: "speechBubbleTextAlignHeading", label: "文字の寄せ" },
      {
        type: "item",
        id: OPERATION_ID.speechBubbleTextAlignLeft,
        label: contextMenuLabel(OPERATION_ID.speechBubbleTextAlignLeft),
        checked: bubble.textAlign == null,
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { textAlign: "left" }),
      },
      {
        type: "item",
        id: OPERATION_ID.speechBubbleTextAlignCenter,
        label: contextMenuLabel(OPERATION_ID.speechBubbleTextAlignCenter),
        checked: bubble.textAlign === "center",
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { textAlign: "center" }),
      },
      {
        type: "item",
        id: OPERATION_ID.speechBubbleTextAlignRight,
        label: contextMenuLabel(OPERATION_ID.speechBubbleTextAlignRight),
        checked: bubble.textAlign === "right",
        onSelect: () =>
          handlers.commitSpeechBubbleStyle(bubbleId, { textAlign: "right" }),
      },
    );
    if (items.length > 0) {
      items.push({ type: "separator", id: "speechBubbleStyleSep" });
    }
    items.push({
      type: "item",
      id: OPERATION_ID.toggleSpeechBubbleCollapsed,
      label: contextMenuLabel(OPERATION_ID.toggleSpeechBubbleCollapsed, {
        collapsedOnScreen: speechBubbleCollapsed,
      }),
      onSelect: () => handlers.toggleSpeechBubbleCollapsed(bubbleId),
    });
  }
  if (!speechBubbleTextEditing) {
    items.push(
      speechBubbleAddMenuItem(() => {
        if (speechBubbleContextMenu != null) {
          handlers.createSpeechBubbleForBubbleContextMenu(
            bubbleId,
            speechBubbleContextMenu.clientX,
            speechBubbleContextMenu.clientY,
          );
        }
      }),
    );
  }
  items.push({
    type: "item",
    id: OPERATION_ID.deleteSpeechBubble,
    label: contextMenuLabel(OPERATION_ID.deleteSpeechBubble),
    danger: true,
    icon: <Trash2 size={14} strokeWidth={2} />,
    onSelect: () => handlers.deleteSpeechBubble(bubbleId),
  });
  return items;
}
