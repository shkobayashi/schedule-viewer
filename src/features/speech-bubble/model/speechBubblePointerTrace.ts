// 責務: 開発用ポインター診断の記録内容と、有効・無効の状態を持つ。

import type { SpeechBubbleHitResult } from "./speechBubbleGesture";

export const SPEECH_BUBBLE_POINTER_TRACE_LIMIT = 500;

export type SpeechBubblePointerTraceGesturePhase = "idle" | "press" | "drag";

export type SpeechBubblePointerTraceHitPart =
  | "edge"
  | "body"
  | "text"
  | "toggle"
  | "tail"
  | "outside";

export type SpeechBubblePointerTraceEntry = {
  timestamp: number;
  type: string;
  pointerId: number | null;
  pointerType: string | null;
  button: number | null;
  buttons: number | null;
  clientX: number | null;
  clientY: number | null;
  hitPart: SpeechBubblePointerTraceHitPart | null;
  bubbleId: string | null;
  targetKind: string | null;
  pointerCapture: boolean;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  gestureBefore: SpeechBubblePointerTraceGesturePhase;
  gestureAfter: SpeechBubblePointerTraceGesturePhase;
};

type GestureTransitionInput = {
  type: "press" | "drag-start" | "drag-end" | "cancel" | "selection-apply";
  bubbleId: string | null;
  pointerId: number | null;
  pointerType: string | null;
  button: number | null;
  buttons: number | null;
  clientX: number | null;
  clientY: number | null;
  hitPart: SpeechBubblePointerTraceHitPart | null;
  targetKind: string | null;
  pointerCapture: boolean;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
};

export function isSpeechBubblePointerTraceDevBuild(): boolean {
  return import.meta.env.DEV || import.meta.env.MODE === "manual-screenshot";
}

let enabled = false;
let listening = false;
let gesturePhase: SpeechBubblePointerTraceGesturePhase = "idle";
let uiScale = 1;
const entries: SpeechBubblePointerTraceEntry[] = [];
const capturePointerIds = new Set<number>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function speechBubblePointerTraceHitPart(
  hit: SpeechBubbleHitResult,
): SpeechBubblePointerTraceHitPart | null {
  if (hit.kind === "outside") {
    return "outside";
  }
  switch (hit.region) {
    case "collapseToggle":
      return "toggle";
    case "edge":
      return "edge";
    case "body":
      return "body";
    case "text":
      return "text";
    case "tail":
      return "tail";
    default:
      return null;
  }
}

export function getSpeechBubblePointerTraceEnabled(): boolean {
  if (!isSpeechBubblePointerTraceDevBuild()) {
    return false;
  }
  return enabled;
}

export function setSpeechBubblePointerTraceEnabled(next: boolean): void {
  if (!isSpeechBubblePointerTraceDevBuild()) {
    return;
  }
  const wasEnabled = enabled;
  enabled = next;
  if (!wasEnabled && next) {
    entries.length = 0;
    gesturePhase = "idle";
    capturePointerIds.clear();
  }
  notify();
}

export function subscribeSpeechBubblePointerTrace(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isSpeechBubblePointerTraceListening(): boolean {
  return listening;
}

export function setSpeechBubblePointerTraceListening(next: boolean): void {
  listening = next;
}

export function getSpeechBubblePointerTraceGesturePhase(): SpeechBubblePointerTraceGesturePhase {
  return gesturePhase;
}

export function getSpeechBubblePointerTraceEntries(): readonly SpeechBubblePointerTraceEntry[] {
  return [...entries];
}

export function appendSpeechBubblePointerTraceEntry(
  entry: SpeechBubblePointerTraceEntry,
): void {
  if (!isSpeechBubblePointerTraceDevBuild()) {
    return;
  }
  if (!enabled) {
    return;
  }
  entries.push(entry);
  while (entries.length > SPEECH_BUBBLE_POINTER_TRACE_LIMIT) {
    entries.shift();
  }
}

export function noteSpeechBubbleGestureTransition(
  input: GestureTransitionInput,
): void {
  if (!isSpeechBubblePointerTraceDevBuild()) {
    return;
  }
  if (!enabled) {
    return;
  }
  try {
    const gestureBefore = gesturePhase;
    let gestureAfter = gesturePhase;
    switch (input.type) {
      case "press":
        gestureAfter = "press";
        break;
      case "drag-start":
        gestureAfter = "drag";
        break;
      case "drag-end":
      case "cancel":
        gestureAfter = "idle";
        break;
      case "selection-apply":
        if (gesturePhase === "press") {
          gestureAfter = "idle";
        }
        break;
      default: {
        const _exhaustive: never = input.type;
        return _exhaustive;
      }
    }
    gesturePhase = gestureAfter;
    if (input.type === "selection-apply" && gestureBefore === gestureAfter) {
      return;
    }
    appendSpeechBubblePointerTraceEntry({
      timestamp: Date.now(),
      type: input.type,
      pointerId: input.pointerId,
      pointerType: input.pointerType,
      button: input.button,
      buttons: input.buttons,
      clientX: input.clientX,
      clientY: input.clientY,
      hitPart: input.hitPart,
      bubbleId: input.bubbleId,
      targetKind: input.targetKind,
      pointerCapture: input.pointerCapture,
      shiftKey: input.shiftKey,
      ctrlKey: input.ctrlKey,
      altKey: input.altKey,
      metaKey: input.metaKey,
      gestureBefore,
      gestureAfter,
    });
  } catch {
    // 診断の記録失敗は操作へ伝えない
  }
}

export function noteSpeechBubblePointerGesture(
  type: "press" | "drag-start" | "drag-end" | "cancel" | "selection-apply",
  event: {
    pointerId?: number;
    pointerType?: string;
    button?: number;
    buttons?: number;
    clientX?: number;
    clientY?: number;
    shiftKey?: boolean;
    ctrlKey?: boolean;
    altKey?: boolean;
    metaKey?: boolean;
    currentTarget?: EventTarget | null;
  } | null,
  bubbleId: string | null,
  hitPart: SpeechBubblePointerTraceHitPart | null,
): void {
  if (!isSpeechBubblePointerTraceDevBuild()) {
    return;
  }
  if (!enabled) {
    return;
  }
  let pointerCapture = false;
  const pointerId = event?.pointerId ?? null;
  const currentTarget = event?.currentTarget ?? null;
  const captureTarget = currentTarget as unknown as {
    hasPointerCapture?: (id: number) => boolean;
  } | null;
  if (
    captureTarget != null &&
    typeof captureTarget.hasPointerCapture === "function" &&
    pointerId != null
  ) {
    try {
      pointerCapture = captureTarget.hasPointerCapture(pointerId);
    } catch {
      pointerCapture = false;
    }
  } else if (pointerId != null) {
    pointerCapture = speechBubblePointerCaptureHeld(pointerId);
  }
  noteSpeechBubbleGestureTransition({
    type,
    bubbleId,
    pointerId,
    pointerType: event?.pointerType ?? null,
    button: event?.button ?? null,
    buttons: event?.buttons ?? null,
    clientX: event?.clientX ?? null,
    clientY: event?.clientY ?? null,
    hitPart,
    targetKind: null,
    pointerCapture,
    shiftKey: event?.shiftKey ?? false,
    ctrlKey: event?.ctrlKey ?? false,
    altKey: event?.altKey ?? false,
    metaKey: event?.metaKey ?? false,
  });
}

export function setSpeechBubblePointerTraceUiScale(next: number): void {
  uiScale = next;
}

export function getSpeechBubblePointerTraceUiScale(): number {
  return uiScale;
}

export function buildSpeechBubblePointerTraceExport(input: {
  appVersion: string;
  os: string;
  platform: string;
  uiScale: number;
  entries: readonly SpeechBubblePointerTraceEntry[];
}): {
  appVersion: string;
  os: string;
  platform: string;
  uiScale: number;
  entries: SpeechBubblePointerTraceEntry[];
} {
  return {
    appVersion: input.appVersion,
    os: input.os,
    platform: input.platform,
    uiScale: input.uiScale,
    entries: [...input.entries],
  };
}

export function resetSpeechBubblePointerTraceForTests(): void {
  enabled = false;
  listening = false;
  gesturePhase = "idle";
  uiScale = 1;
  entries.length = 0;
  capturePointerIds.clear();
  listeners.clear();
}

export function rememberSpeechBubblePointerCapture(pointerId: number): void {
  if (!enabled) {
    return;
  }
  capturePointerIds.add(pointerId);
}

export function forgetSpeechBubblePointerCapture(pointerId: number): void {
  if (!enabled) {
    return;
  }
  capturePointerIds.delete(pointerId);
}

export function speechBubblePointerCaptureHeld(pointerId: number): boolean {
  if (!enabled) {
    return false;
  }
  return capturePointerIds.has(pointerId);
}
