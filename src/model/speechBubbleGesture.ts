import type { ScheduleId } from "./types";

/** 吹き出し本体移動を始めるポインタの移動量（仕様 R1）。 */
export const BUBBLE_MOVE_THRESHOLD_PX = 3;

export type SpeechBubbleHitRegion =
  | "collapseToggle"
  | "tail"
  | "edge"
  | "text"
  | "body";

export type SpeechBubbleHitResult =
  | { kind: "outside" }
  | { kind: "hit"; bubbleId: ScheduleId; region: SpeechBubbleHitRegion };

export type NormalizedPointerGesture = "click" | "drag" | "doubleClick";

function bubbleIdFromElement(element: Element): ScheduleId | null {
  const host = element.closest("[data-bubble-id]");
  if (!(host instanceof HTMLElement)) return null;
  const id = host.getAttribute("data-bubble-id");
  return id != null && id.length > 0 ? id : null;
}

/** イベントの target から、吹き出しと押した部位を返す（既存 DOM のみ。幾何は後続 PR）。 */
export function hitTest(input: {
  target: EventTarget | null;
}): SpeechBubbleHitResult {
  if (!(input.target instanceof Element)) {
    return { kind: "outside" };
  }
  const { target } = input;

  if (
    target.closest(".sidebar-bubble-toggle") != null ||
    target.closest(".sidebar-bubble-collapsed-marker") != null
  ) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "collapseToggle" };
    }
  }

  if (
    target.closest(".sidebar-bubble-tail-hit") != null ||
    target.closest(".sidebar-bubble-retarget-handle") != null
  ) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "tail" };
    }
  }

  if (target.closest(".sidebar-bubble-resize-handle") != null) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "edge" };
    }
  }

  if (target.closest(".sidebar-bubble-textarea") != null) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "text" };
    }
  }

  if (target.closest(".sidebar-bubble-body") != null) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "body" };
    }
  }

  if (target.closest(".sidebar-bubble") != null) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "body" };
    }
  }

  return { kind: "outside" };
}

/** ポインタ操作をクリック・ドラッグ・ダブルクリックに正規化する。ホールドはクリック。 */
export function normalizePointer(input: {
  distancePx: number;
  clickCount: number;
  region: SpeechBubbleHitRegion | "outside";
}): NormalizedPointerGesture {
  if (input.distancePx >= BUBBLE_MOVE_THRESHOLD_PX) {
    return "drag";
  }
  if (input.clickCount >= 2) {
    if (input.region === "body" || input.region === "text") {
      return "doubleClick";
    }
    return "click";
  }
  return "click";
}

/** 外を押したときに吹き出し選択を外してよい target か。 */
export function clearsSpeechBubbleSelectionOnOutsidePointerDown(
  target: EventTarget | null,
): boolean {
  if (hitTest({ target }).kind === "hit") {
    return false;
  }
  if (!(target instanceof Element)) {
    return true;
  }
  if (
    target.closest(".sidebar-bubble-retarget-hit") != null ||
    target.closest(".sidebar-bubble-tail-hit") != null ||
    target.closest(".sidebar-bubble-retarget-handle") != null
  ) {
    return false;
  }
  return true;
}