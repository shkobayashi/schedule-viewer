// 責務: 吹き出しの付け位置（辺と比率）を読み書きし、既定値へ揃える。

import type {
  BubbleAnchor,
  BubbleAttach,
  BubbleAttachSide,
  ScheduleDocument,
  SpeechBubble,
} from "../../../core/schedule/types";

export const SPEECH_BUBBLE_DEFAULT_ATTACH: BubbleAttach = {
  side: "right",
  ratio: 0.5,
};

const BUBBLE_ATTACH_SIDES = new Set<BubbleAttachSide>([
  "top",
  "right",
  "bottom",
  "left",
]);

const MCP_BUBBLE_ANCHORS = new Set<BubbleAnchor>([
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w",
  "nw",
]);

export function anchorToAttach(anchor: BubbleAnchor): BubbleAttach {
  switch (anchor) {
    case "e":
      return { side: "right", ratio: 0.5 };
    case "w":
      return { side: "left", ratio: 0.5 };
    case "n":
      return { side: "top", ratio: 0.5 };
    case "s":
      return { side: "bottom", ratio: 0.5 };
    case "ne":
      return { side: "right", ratio: 0 };
    case "se":
      return { side: "right", ratio: 1 };
    case "nw":
      return { side: "left", ratio: 0 };
    case "sw":
      return { side: "left", ratio: 1 };
    default: {
      const _exhaustive: never = anchor;
      return _exhaustive;
    }
  }
}

export function parseBubbleAttachSide(
  value: unknown,
): BubbleAttachSide | null {
  if (
    typeof value === "string" &&
    BUBBLE_ATTACH_SIDES.has(value as BubbleAttachSide)
  ) {
    return value as BubbleAttachSide;
  }
  return null;
}

export function parseBubbleAttachRatio(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < 0 || value > 1) return null;
  return value;
}

export function resolveSpeechBubbleAttachFromFields(input: {
  attach?: unknown;
  anchor?: unknown;
}):
  | { ok: true; attach: BubbleAttach }
  | { ok: false; message: string } {
  const attachField = input.attach;
  if (attachField != null) {
    if (typeof attachField !== "object" || Array.isArray(attachField)) {
      return { ok: false, message: "attach の形が正しくありません" };
    }
    const record = attachField as Record<string, unknown>;
    const side = parseBubbleAttachSide(record.side);
    if (side == null) {
      return {
        ok: false,
        message: 'attach.side は top、right、bottom、left のいずれかです',
      };
    }
    const ratio = parseBubbleAttachRatio(record.ratio);
    if (ratio == null) {
      return {
        ok: false,
        message: "attach.ratio は 0 以上 1 以下の有限数です",
      };
    }
    return { ok: true, attach: { side, ratio } };
  }
  const anchor = input.anchor;
  if (anchor !== undefined) {
    if (typeof anchor !== "string" || !MCP_BUBBLE_ANCHORS.has(anchor as BubbleAnchor)) {
      return {
        ok: false,
        message: "anchor は n, ne, e, se, s, sw, w, nw のいずれかです",
      };
    }
    return { ok: true, attach: anchorToAttach(anchor as BubbleAnchor) };
  }
  return { ok: false, message: "attach または anchor が要ります" };
}

function bubbleWithResolvedAttach(
  bubble: SpeechBubble & { anchor?: BubbleAnchor },
): SpeechBubble | null {
  const resolved = resolveSpeechBubbleAttachFromFields({
    attach: bubble.attach,
    anchor: bubble.anchor,
  });
  if (!resolved.ok) return null;
  const { anchor: _anchor, ...rest } = bubble;
  void _anchor;
  return { ...rest, attach: resolved.attach };
}

export function normalizeSpeechBubblesAttachInDocument(
  doc: ScheduleDocument,
): ScheduleDocument {
  if (doc.bubbles == null || doc.bubbles.length === 0) return doc;
  const bubbles = doc.bubbles.map((bubble) => {
    const normalized = bubbleWithResolvedAttach(
      bubble as SpeechBubble & { anchor?: BubbleAnchor },
    );
    return normalized ?? bubble;
  });
  const anyChanged = bubbles.some((bubble, i) => bubble !== doc.bubbles![i]);
  return anyChanged ? { ...doc, bubbles } : doc;
}