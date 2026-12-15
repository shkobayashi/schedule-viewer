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

export type SelectBubbleGesturePhase = "down" | "move" | "up";

function resolveTargetElement(target: EventTarget | null): Element | null {
  if (target == null) return null;
  if (
    target instanceof Node &&
    target.nodeType === Node.TEXT_NODE &&
    target.parentElement != null
  ) {
    return target.parentElement;
  }
  if (!(target instanceof Element)) return null;
  return target;
}

function bubbleIdFromElement(element: Element): ScheduleId | null {
  const selfId = element.getAttribute("data-bubble-id");
  if (selfId != null && selfId.length > 0) return selfId;
  const host = element.closest("[data-bubble-id]");
  if (!(host instanceof HTMLElement)) return null;
  const id = host.getAttribute("data-bubble-id");
  return id != null && id.length > 0 ? id : null;
}

function isSelectableTailSideElement(element: Element): boolean {
  return (
    element.closest(".sidebar-bubble-tail-hit") != null ||
    element.closest(".sidebar-bubble-retarget-hit") != null ||
    element.closest(".sidebar-bubble-retarget-handle") != null
  );
}

/** イベントの target から、吹き出しと押した部位を返す。 */
export function hitTest(input: {
  target: EventTarget | null;
}): SpeechBubbleHitResult {
  const target = resolveTargetElement(input.target);
  if (target == null) {
    return { kind: "outside" };
  }

  if (
    target.closest(".sidebar-bubble-toggle") != null ||
    target.closest(".sidebar-bubble-collapsed-marker") != null
  ) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "collapseToggle" };
    }
  }

  if (target.closest(".sidebar-bubble-tail") === target) {
    return { kind: "outside" };
  }

  if (isSelectableTailSideElement(target)) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "tail" };
    }
    return { kind: "outside" };
  }

  if (target.closest(".sidebar-bubble-resize-handle") != null) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "edge" };
    }
  }

  if (
    target.classList.contains("sidebar-bubble") &&
    target.getAttribute("data-bubble-id") != null &&
    target === resolveTargetElement(input.target)
  ) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return { kind: "hit", bubbleId, region: "edge" };
    }
  }

  if (
    target.closest(".sidebar-bubble-text") != null ||
    target.closest(".sidebar-bubble-textarea") != null
  ) {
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

/** 未選択の吹き出しを、このポインタ段階で選ぶか。 */
export function selectsUnselectedBubble(input: {
  phase: SelectBubbleGesturePhase;
  button: number;
  wasSelectedAtDown: boolean;
  region: SpeechBubbleHitRegion | "outside";
  distancePx: number;
}): boolean {
  if (input.phase === "down") return false;
  if (input.button !== 0) return false;
  if (input.wasSelectedAtDown) return false;
  if (
    input.region !== "edge" &&
    input.region !== "body" &&
    input.region !== "text" &&
    input.region !== "tail"
  ) {
    return false;
  }
  if (input.phase === "move") {
    return input.distancePx >= BUBBLE_MOVE_THRESHOLD_PX;
  }
  return input.distancePx < BUBBLE_MOVE_THRESHOLD_PX;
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