// 責務: 開発用に、吹き出し上のポインター軌跡を記録する。

import { useEffect, useSyncExternalStore } from "react";
import { hitTest } from "../model/speechBubbleGesture";
import {
  appendSpeechBubblePointerTraceEntry,
  forgetSpeechBubblePointerCapture,
  getSpeechBubblePointerTraceEnabled,
  getSpeechBubblePointerTraceGesturePhase,
  rememberSpeechBubblePointerCapture,
  setSpeechBubblePointerTraceListening,
  setSpeechBubblePointerTraceUiScale,
  speechBubblePointerCaptureHeld,
  speechBubblePointerTraceHitPart,
  subscribeSpeechBubblePointerTrace,
  type SpeechBubblePointerTraceEntry,
} from "../model/speechBubblePointerTrace";

const POINTER_MOVE_MIN_INTERVAL_MS = 50;

const pointerMoveLastRecordedAt = new Map<number, number>();

function resolveTargetKind(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) {
    return null;
  }
  if (target.closest(".chart-bar-bubbles-overlay") != null) {
    return "bar";
  }
  if (target.closest(".chart-milestone-bubbles-overlay") != null) {
    return "milestone";
  }
  if (target.closest(".chart-link-bubbles-overlay") != null) {
    return "link";
  }
  if (target.closest(".sidebar-bubble") != null) {
    return "sidebar";
  }
  if (target.closest(".sidebar-row") != null) {
    return "row";
  }
  if (
    target.closest("canvas") != null ||
    target.closest(".konvajs-content") != null
  ) {
    return "chart";
  }
  if (
    target.closest('[role="menu"]') != null ||
    target.closest('[role="menuitem"]') != null
  ) {
    return "menu";
  }
  return "other";
}

function resolvePointerCapture(
  event: Event,
  pointerId: number,
): boolean {
  if (event.type === "gotpointercapture") {
    rememberSpeechBubblePointerCapture(pointerId);
    return true;
  }
  if (event.type === "lostpointercapture") {
    forgetSpeechBubblePointerCapture(pointerId);
    return false;
  }
  if (speechBubblePointerCaptureHeld(pointerId)) {
    return true;
  }
  const target = event.target;
  if (target instanceof Element) {
    try {
      return target.hasPointerCapture(pointerId);
    } catch {
      return false;
    }
  }
  return false;
}

function shouldRecordPointerMove(event: PointerEvent): boolean {
  const phase = getSpeechBubblePointerTraceGesturePhase();
  if (phase === "idle" && event.buttons === 0) {
    return false;
  }
  const now = Date.now();
  const lastAt = pointerMoveLastRecordedAt.get(event.pointerId);
  if (lastAt != null && now - lastAt < POINTER_MOVE_MIN_INTERVAL_MS) {
    return false;
  }
  pointerMoveLastRecordedAt.set(event.pointerId, now);
  return true;
}

function recordEvent(event: Event): void {
  try {
    const gesture = getSpeechBubblePointerTraceGesturePhase();
    const timestamp = Date.now();

    if (
      event instanceof MouseEvent &&
      (event.type === "click" ||
        event.type === "dblclick" ||
        event.type === "contextmenu")
    ) {
      const hit = hitTest({ target: event.target });
      const hitPart = speechBubblePointerTraceHitPart(hit);
      const bubbleId = hit.kind === "hit" ? hit.bubbleId : null;

      appendSpeechBubblePointerTraceEntry({
        timestamp,
        type: event.type,
        pointerId: null,
        pointerType: null,
        button: event.button,
        buttons: event.buttons,
        clientX: event.clientX,
        clientY: event.clientY,
        hitPart,
        bubbleId,
        targetKind: resolveTargetKind(event.target),
        pointerCapture: false,
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
        gestureBefore: gesture,
        gestureAfter: gesture,
      });
      return;
    }

    if (event instanceof PointerEvent) {
      if (event.type === "pointermove" && !shouldRecordPointerMove(event)) {
        return;
      }

      const hit = hitTest({ target: event.target });
      const hitPart = speechBubblePointerTraceHitPart(hit);
      const bubbleId = hit.kind === "hit" ? hit.bubbleId : null;

      const entry: SpeechBubblePointerTraceEntry = {
        timestamp,
        type: event.type,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        button: event.button,
        buttons: event.buttons,
        clientX: event.clientX,
        clientY: event.clientY,
        hitPart,
        bubbleId,
        targetKind: resolveTargetKind(event.target),
        pointerCapture: resolvePointerCapture(event, event.pointerId),
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
        gestureBefore: gesture,
        gestureAfter: gesture,
      };
      appendSpeechBubblePointerTraceEntry(entry);
      return;
    }

    if (event.type === "blur" || event.type === "visibilitychange") {
      appendSpeechBubblePointerTraceEntry({
        timestamp,
        type: event.type,
        pointerId: null,
        pointerType: null,
        button: null,
        buttons: null,
        clientX: null,
        clientY: null,
        hitPart: null,
        bubbleId: null,
        targetKind: null,
        pointerCapture: false,
        shiftKey: false,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        gestureBefore: gesture,
        gestureAfter: gesture,
      });
    }
  } catch {
    // 診断の記録失敗は操作へ伝えない
  }
}

const WINDOW_EVENT_TYPES = [
  "pointerdown",
  "pointermove",
  "pointerup",
  "pointercancel",
  "lostpointercapture",
  "gotpointercapture",
  "click",
  "dblclick",
  "contextmenu",
  "blur",
] as const;

export function useSpeechBubblePointerTrace(uiScale: number): void {
  const enabled = useSyncExternalStore(
    subscribeSpeechBubblePointerTrace,
    getSpeechBubblePointerTraceEnabled,
    getSpeechBubblePointerTraceEnabled,
  );

  useEffect(() => {
    setSpeechBubblePointerTraceUiScale(uiScale);
  }, [uiScale]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handler = (event: Event) => {
      recordEvent(event);
    };

    for (const type of WINDOW_EVENT_TYPES) {
      window.addEventListener(type, handler, true);
    }
    document.addEventListener("visibilitychange", handler, true);
    setSpeechBubblePointerTraceListening(true);

    return () => {
      for (const type of WINDOW_EVENT_TYPES) {
        window.removeEventListener(type, handler, true);
      }
      document.removeEventListener("visibilitychange", handler, true);
      setSpeechBubblePointerTraceListening(false);
      pointerMoveLastRecordedAt.clear();
    };
  }, [enabled]);
}