// 責務: 押した瞬間に、選択・移動準備・幅変更のどれを始めるかを決める。

import { hitTest } from "./speechBubbleGesture";
import type { ScheduleId } from "../../../core/schedule/types";
import type { SpeechBubbleWidthEdge } from "./speechBubbleGesture";

export type SpeechBubblePointerDownDecision =
  | { kind: "ignore"; stopPropagation: boolean }
  | { kind: "capture"; region: "edge" | "body" | "text" }
  | { kind: "move"; region: "body" | "text" | "edge" }
  | { kind: "resize"; widthEdge: SpeechBubbleWidthEdge };

function edgeResizeStopForNonPrimaryButton(input: {
  region: string;
  widthEdge: SpeechBubbleWidthEdge | undefined;
}): boolean {
  return input.region === "edge" && input.widthEdge != null;
}

export function speechBubblePointerDownDecision(input: {
  target: EventTarget | null;
  button: number;
  bubbleId: ScheduleId;
  editingBubbleId: string | null;
  linkMode: boolean;
  canEditDocument: boolean;
  bubbleCollapsed: boolean;
  bubbleSelected: boolean;
  allowMove: boolean;
  allowResize: boolean;
  listener: "shell" | "edge" | "body";
}): SpeechBubblePointerDownDecision {
  if (
    input.bubbleCollapsed ||
    input.editingBubbleId != null ||
    !input.canEditDocument
  ) {
    return { kind: "ignore", stopPropagation: false };
  }

  if (input.linkMode && input.listener === "edge") {
    return { kind: "ignore", stopPropagation: false };
  }

  const hit = hitTest({ target: input.target });
  if (hit.kind === "outside") {
    return { kind: "ignore", stopPropagation: false };
  }
  if (hit.bubbleId !== input.bubbleId) {
    return { kind: "ignore", stopPropagation: false };
  }

  if (hit.region === "collapseToggle") {
    return { kind: "ignore", stopPropagation: false };
  }
  if (hit.region === "tail") {
    return { kind: "ignore", stopPropagation: false };
  }

  if (input.button !== 0) {
    if (
      edgeResizeStopForNonPrimaryButton({
        region: hit.region,
        widthEdge: hit.widthEdge,
      })
    ) {
      return { kind: "ignore", stopPropagation: true };
    }
    return { kind: "ignore", stopPropagation: false };
  }

  if (hit.region === "edge") {
    if (hit.widthEdge == null) {
      return { kind: "capture", region: "edge" };
    }
    if (!input.allowResize) {
      return { kind: "ignore", stopPropagation: false };
    }
    if (input.bubbleSelected) {
      return { kind: "resize", widthEdge: hit.widthEdge };
    }
    if (input.allowMove) {
      return { kind: "move", region: "edge" };
    }
    return { kind: "capture", region: "edge" };
  }

  if (hit.region === "body" || hit.region === "text") {
    if (input.allowMove) {
      return { kind: "move", region: hit.region };
    }
    return { kind: "capture", region: hit.region };
  }

  return { kind: "ignore", stopPropagation: false };
}