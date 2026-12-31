// 責務: 吹き出し文書の正規化、複製、更新、既定値を扱う。

import {
  collectDescendantBubbleIds,
  directChildrenOfBubble,
  resolveBubbleAnchorRowId,
  bubbleRetargetWouldCycle,
} from "./bubbleGraph";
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
  BubbleAttach,
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
  SpeechBubbleFontSize,
} from "../../../core/schedule/types";
import { parseSpeechBubbleColor } from "./speechBubbleAppearance";
export {
  parseSpeechBubbleColor,
  parseSpeechBubbleFontSize,
  speechBubbleChromeStyle,
  speechBubbleFontSizePx,
  SPEECH_BUBBLE_FONT_SIZE_LG_PX,
  SPEECH_BUBBLE_FONT_SIZE_MD_PX,
  SPEECH_BUBBLE_FONT_SIZE_SM_PX,
  speechBubblePickerColor,
  speechBubbleTextTypography,
} from "./speechBubbleAppearance";
export {
  collectDisappearingRowIdsForCategory,
  collectDisappearingRowIdsForOutlineBranch,
  collectRowTargetIds,
  collectScheduleEntityIds,
  collectTaskTargetIds,
  validateBubbles,
} from "./speechBubbleValidate";
export {
  mergeBubbleRemoval,
  removeBubblesForDeletedConnection,
  removeBubblesForDeletedMilestones,
  removeBubblesForDeletedPredecessorLink,
  removeBubblesForDeletedRows,
  removeBubblesForDeletedTasks,
  removeSpeechBubbleAndDescendants,
} from "./speechBubbleRemoval";
export type { SpeechBubbleRowKindMcp } from "./speechBubbleScreen";
export {
  isSpeechBubblePaletteRowKind,
  resolveSpeechBubbleRowKind,
  rowNameMap,
  speechBubblePaletteTargetRow,
  stepVisibleSpeechBubbleSelection,
  visibleSpeechBubbleOrder,
} from "./speechBubbleScreen";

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

export {
  bubbleRetargetWouldCycle,
  collectDescendantBubbleIds,
  directChildrenOfBubble,
  resolveBubbleAnchorRowId,
};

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