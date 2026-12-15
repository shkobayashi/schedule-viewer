import type { CSSProperties } from "react";
import type { ScheduleId } from "./types";

/** 吹き出し本体移動を始めるポインタの移動量（仕様 R1）。 */
export const BUBBLE_MOVE_THRESHOLD_PX = 3;

export const BUBBLE_MIN_WIDTH = 72;

export type SpeechBubbleWidthEdge = "left" | "right";

export type SpeechBubbleHitRegion =
  | "collapseToggle"
  | "tail"
  | "edge"
  | "text"
  | "body";

export type SpeechBubbleHitResult =
  | { kind: "outside" }
  | {
      kind: "hit";
      bubbleId: ScheduleId;
      region: SpeechBubbleHitRegion;
      widthEdge?: SpeechBubbleWidthEdge;
    };

export type NormalizedPointerGesture = "click" | "drag" | "doubleClick";

export type SelectBubbleGesturePhase = "down" | "move" | "up";

export function resizeBubbleWidth(input: {
  widthEdge: SpeechBubbleWidthEdge;
  startWidth: number;
  startDx: number;
  deltaXScreenPx: number;
  scale: number;
}): { width: number; dx: number } {
  const deltaUnscaled = input.deltaXScreenPx / input.scale;
  if (input.widthEdge === "right") {
    const width = Math.max(
      BUBBLE_MIN_WIDTH,
      input.startWidth + deltaUnscaled,
    );
    return { width, dx: input.startDx };
  }
  const raw = input.startWidth - deltaUnscaled;
  const width = Math.max(BUBBLE_MIN_WIDTH, raw);
  return {
    width,
    dx: input.startDx + input.startWidth - width,
  };
}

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

function widthEdgeFromCornerName(
  corner: string | null,
): SpeechBubbleWidthEdge | null {
  if (corner === "top-left" || corner === "bottom-left") return "left";
  if (corner === "top-right" || corner === "bottom-right") return "right";
  return null;
}

function widthEdgeFromEdgeName(edge: string | null): SpeechBubbleWidthEdge | null {
  if (edge === "left") return "left";
  if (edge === "right") return "right";
  return null;
}

/** 縁の当たり要素から、幅を変える辺を返す。上辺と下辺は null。 */
export function speechBubbleWidthEdgeFromTarget(
  target: EventTarget | null,
): SpeechBubbleWidthEdge | null {
  const element = resolveTargetElement(target);
  if (element == null) return null;
  const corner = element.closest(".sidebar-bubble-corner-hit");
  if (corner instanceof HTMLElement) {
    return widthEdgeFromCornerName(
      corner.getAttribute("data-bubble-corner"),
    );
  }
  const edge = element.closest(".sidebar-bubble-edge-hit");
  if (edge instanceof HTMLElement) {
    return widthEdgeFromEdgeName(edge.getAttribute("data-bubble-edge"));
  }
  if (element.closest(".sidebar-bubble-resize-handle") != null) {
    return "right";
  }
  return null;
}

function isSelectableTailSideElement(element: Element): boolean {
  return (
    element.closest(".sidebar-bubble-tail-hit") != null ||
    element.closest(".sidebar-bubble-retarget-hit") != null ||
    element.closest(".sidebar-bubble-retarget-handle") != null
  );
}

/** 標準枠の当たりレイアウト用。箱の border-width（px）を渡す。 */
export function speechBubbleEdgeHitInlineStyle(
  edge: "left" | "right" | "top" | "bottom",
  uiScale: number,
  borderBoxPx: number,
): CSSProperties {
  const thickness = 6 * uiScale;
  const offset = borderBoxPx / 2 + thickness / 2;
  const cursor =
    edge === "top" || edge === "bottom" ? "grab" : "ew-resize";
  const offsetPx = `${-offset}px`;
  const thicknessPx = `${thickness}px`;
  switch (edge) {
    case "left":
      return {
        width: thicknessPx,
        top: 0,
        bottom: 0,
        left: offsetPx,
        cursor,
        userSelect: "none",
      };
    case "right":
      return {
        width: thicknessPx,
        top: 0,
        bottom: 0,
        right: offsetPx,
        cursor,
        userSelect: "none",
      };
    case "top":
      return {
        height: thicknessPx,
        left: 0,
        right: 0,
        top: offsetPx,
        cursor,
        userSelect: "none",
      };
    case "bottom":
      return {
        height: thicknessPx,
        left: 0,
        right: 0,
        bottom: offsetPx,
        cursor,
        userSelect: "none",
      };
    default: {
      const _exhaustive: never = edge;
      return _exhaustive;
    }
  }
}

export function speechBubbleCornerHitInlineStyle(
  corner:
    | "top-left"
    | "top-right"
    | "bottom-left"
    | "bottom-right",
  uiScale: number,
  borderBoxPx: number,
): CSSProperties {
  const side = 10 * uiScale;
  const offset = borderBoxPx / 2 + side / 2;
  const offsetPx = `${-offset}px`;
  const sidePx = `${side}px`;
  const style: CSSProperties = {
    width: sidePx,
    height: sidePx,
    cursor: "ew-resize",
    userSelect: "none",
  };
  if (corner.includes("top")) style.top = offsetPx;
  if (corner.includes("bottom")) style.bottom = offsetPx;
  if (corner.includes("left")) style.left = offsetPx;
  if (corner.includes("right")) style.right = offsetPx;
  return style;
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

  const cornerHost = target.closest(".sidebar-bubble-corner-hit");
  if (cornerHost instanceof HTMLElement) {
    const bubbleId = bubbleIdFromElement(cornerHost);
    const widthEdge = widthEdgeFromCornerName(
      cornerHost.getAttribute("data-bubble-corner"),
    );
    if (bubbleId != null && widthEdge != null) {
      return {
        kind: "hit",
        bubbleId,
        region: "edge",
        widthEdge,
      };
    }
  }

  const edgeHost = target.closest(".sidebar-bubble-edge-hit");
  if (edgeHost instanceof HTMLElement) {
    const bubbleId = bubbleIdFromElement(edgeHost);
    const edgeName = edgeHost.getAttribute("data-bubble-edge");
    if (bubbleId != null) {
      if (edgeName === "top" || edgeName === "bottom") {
        return { kind: "hit", bubbleId, region: "body" };
      }
      const widthEdge = widthEdgeFromEdgeName(edgeName);
      if (widthEdge != null) {
        return {
          kind: "hit",
          bubbleId,
          region: "edge",
          widthEdge,
        };
      }
    }
  }

  if (target.closest(".sidebar-bubble-resize-handle") != null) {
    const bubbleId = bubbleIdFromElement(target);
    if (bubbleId != null) {
      return {
        kind: "hit",
        bubbleId,
        region: "edge",
        widthEdge: "right",
      };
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

/** 吹き出しのドラッグ中か（Esc で戻す対象）。描画側はこれだけを見る。 */
export function speechBubbleDragIsActive(input: {
  gesture: "move" | "width" | "retarget" | "press";
  distancePx: number;
  widthDragMoved: boolean;
  retargetActive: boolean;
}): boolean {
  if (input.gesture === "press") return false;
  if (input.gesture === "move") {
    return input.distancePx >= BUBBLE_MOVE_THRESHOLD_PX;
  }
  if (input.gesture === "width") return input.widthDragMoved;
  return input.retargetActive;
}

export type SpeechBubbleDragLockSnapshot =
  | {
      kind: "move";
      bubbleId: ScheduleId;
      distancePx: number;
    }
  | {
      kind: "width";
      bubbleId: ScheduleId;
      widthDragMoved: boolean;
    }
  | {
      kind: "retarget";
      bubbleId: ScheduleId;
      retargetActive: boolean;
    }
  | null;

/** Esc と同じ間のドラッグロック。描画側の getSnapshot から呼ぶ。 */
export function speechBubbleDragLockFromSnapshot(
  snapshot: SpeechBubbleDragLockSnapshot,
): { active: boolean; draggingBubbleId: ScheduleId | null } {
  if (snapshot == null) {
    return { active: false, draggingBubbleId: null };
  }
  const gesture =
    snapshot.kind === "move"
      ? "move"
      : snapshot.kind === "width"
        ? "width"
        : "retarget";
  const active = speechBubbleDragIsActive({
    gesture,
    distancePx: snapshot.kind === "move" ? snapshot.distancePx : 0,
    widthDragMoved: snapshot.kind === "width" ? snapshot.widthDragMoved : false,
    retargetActive:
      snapshot.kind === "retarget" ? snapshot.retargetActive : false,
  });
  if (!active) {
    return { active: false, draggingBubbleId: null };
  }
  return { active: true, draggingBubbleId: snapshot.bubbleId };
}

/** ドラッグロック中にポインタを通す target か（ドラッグ中の吹き出しと付け替え候補）。 */
export function speechBubbleDragLockAllowsPointerTarget(
  target: EventTarget | null,
  draggingBubbleId: ScheduleId,
): boolean {
  const element = resolveTargetElement(target);
  if (element == null) return false;
  if (element.closest(".sidebar-bubble-retarget-candidate") != null) {
    return true;
  }
  const bubbleId = bubbleIdFromElement(element);
  return bubbleId === draggingBubbleId;
}

export type SpeechBubbleEditPointerAction = "keep" | "commit" | "ignore";

/** 編集中の吹き出しで、pointerdown や contextmenu が確定・継続・無視のどれか。 */
export function speechBubbleEditPointerAction(input: {
  target: EventTarget | null;
  editingBubbleId: ScheduleId | null;
}): SpeechBubbleEditPointerAction {
  if (input.editingBubbleId == null) {
    return "ignore";
  }
  if (input.target == null) {
    return "commit";
  }
  const element = resolveTargetElement(input.target);
  if (element == null) {
    return "commit";
  }
  if (
    element.closest(".sidebar-bubble-toggle") != null ||
    element.closest(".sidebar-bubble-collapsed-marker") != null
  ) {
    return "ignore";
  }
  const textareaHost = element.closest(".sidebar-bubble-textarea");
  if (textareaHost != null) {
    const bubbleId = bubbleIdFromElement(textareaHost);
    if (bubbleId === input.editingBubbleId) {
      return "keep";
    }
  }
  return "commit";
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