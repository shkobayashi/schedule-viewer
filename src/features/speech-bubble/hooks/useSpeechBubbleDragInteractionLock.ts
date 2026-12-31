// 責務: ドラッグ中に、対象以外のポインター操作を止める。

import { useEffect, useRef } from "react";
import {
  speechBubbleDragLockAllowsPointerTarget,
  speechBubbleDragLockFromSnapshot,
  type SpeechBubbleDragLockSnapshot,
} from "../model/speechBubbleGesture";
import type { ScheduleId } from "../../../core/schedule/types";

let lockActive = false;
let draggingBubbleId: ScheduleId | null = null;

const snapshotProviders = new Set<() => SpeechBubbleDragLockSnapshot>();
let globalListenersAttached = false;

export function refreshSpeechBubbleDragInteractionLock(): void {
  recomputeLockState();
}

function recomputeLockState(): void {
  let nextActive = false;
  let nextBubbleId: ScheduleId | null = null;
  for (const getSnapshot of snapshotProviders) {
    const state = speechBubbleDragLockFromSnapshot(getSnapshot());
    if (state.active) {
      nextActive = true;
      nextBubbleId = state.draggingBubbleId;
      break;
    }
  }
  lockActive = nextActive;
  draggingBubbleId = nextBubbleId;
}

const syncLock = () => {
  recomputeLockState();
};

/** ドラッグ確定（window の pointerup）のあと、描画側が ref を片付けてから再計算する。 */
const syncLockAfterPointerEnd = () => {
  recomputeLockState();
  queueMicrotask(recomputeLockState);
};

const blockIfLocked = (event: Event) => {
  if (!lockActive || draggingBubbleId == null) return;
  if (
    speechBubbleDragLockAllowsPointerTarget(event.target, draggingBubbleId)
  ) {
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
};

function attachGlobalListeners(): void {
  if (globalListenersAttached) return;
  globalListenersAttached = true;
  window.addEventListener("pointermove", syncLock);
  window.addEventListener("pointerup", syncLockAfterPointerEnd);
  window.addEventListener("pointercancel", syncLockAfterPointerEnd);
  window.addEventListener("pointerdown", blockIfLocked, true);
  window.addEventListener("click", blockIfLocked, true);
}

function detachGlobalListeners(): void {
  if (!globalListenersAttached) return;
  globalListenersAttached = false;
  window.removeEventListener("pointermove", syncLock);
  window.removeEventListener("pointerup", syncLockAfterPointerEnd);
  window.removeEventListener("pointercancel", syncLockAfterPointerEnd);
  window.removeEventListener("pointerdown", blockIfLocked, true);
  window.removeEventListener("click", blockIfLocked, true);
}

export function isSpeechBubbleDragInteractionLocked(): boolean {
  return lockActive;
}

export function speechBubbleDragInteractionLockBubbleId(): ScheduleId | null {
  return draggingBubbleId;
}

export function useSpeechBubbleDragInteractionLock(options: {
  enabled: boolean;
  getSnapshot: () => SpeechBubbleDragLockSnapshot;
}): void {
  const { enabled, getSnapshot } = options;
  const getSnapshotRef = useRef(getSnapshot);
  getSnapshotRef.current = getSnapshot;

  useEffect(() => {
    if (!enabled) return;

    const provider = () => getSnapshotRef.current();
    snapshotProviders.add(provider);
    attachGlobalListeners();
    recomputeLockState();

    return () => {
      snapshotProviders.delete(provider);
      recomputeLockState();
      if (snapshotProviders.size === 0) {
        detachGlobalListeners();
        lockActive = false;
        draggingBubbleId = null;
      }
    };
  }, [enabled]);
}