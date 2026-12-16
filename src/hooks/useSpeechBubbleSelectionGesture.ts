import { useCallback, useEffect, useRef } from "react";
import type { SpeechBubbleHitRegion } from "../model/speechBubbleGesture";
import {
  speechBubblePointerModifiers,
  speechBubbleSelectionAction,
} from "../model/speechBubbleSelection";
import type { ScheduleId } from "../model/types";

export type SpeechBubbleSelectionGestureRegion =
  | "edge"
  | "body"
  | "text"
  | "tail";

type PendingGesture = {
  bubbleId: ScheduleId;
  region: SpeechBubbleSelectionGestureRegion;
  pointerId: number;
  startX: number;
  startY: number;
  wasSelectedAtDown: boolean;
};

export function isSelectableBubbleRegion(
  region: SpeechBubbleHitRegion,
): region is SpeechBubbleSelectionGestureRegion {
  return (
    region === "edge" ||
    region === "body" ||
    region === "text" ||
    region === "tail"
  );
}

export function useSpeechBubbleSelectionGesture(options: {
  linkMode: boolean;
  selectBubble: (bubbleId: ScheduleId) => void;
}) {
  const { linkMode, selectBubble } = options;
  const pendingRef = useRef<PendingGesture | null>(null);

  const clearPending = useCallback((pointerId?: number) => {
    if (pointerId == null) {
      pendingRef.current = null;
      return;
    }
    if (pendingRef.current?.pointerId === pointerId) {
      pendingRef.current = null;
    }
  }, []);

  const captureOnPointerDown = useCallback(
    (
      event: {
        button: number;
        pointerId: number;
        clientX: number;
        clientY: number;
        shiftKey: boolean;
        ctrlKey: boolean;
        metaKey: boolean;
      },
      bubbleId: ScheduleId,
      region: SpeechBubbleSelectionGestureRegion,
      wasSelectedAtDown: boolean,
    ) => {
      if (linkMode || event.button !== 0) return;
      pendingRef.current = {
        bubbleId,
        region,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        wasSelectedAtDown,
      };
    },
    [linkMode],
  );

  const applyMoveSelection = useCallback(
    (
      clientX: number,
      clientY: number,
      pointerId: number,
      shiftKey: boolean,
      ctrlKey: boolean,
      metaKey: boolean,
    ) => {
      const pending = pendingRef.current;
      if (pending == null || pending.pointerId !== pointerId) return false;
      const distancePx = Math.hypot(
        clientX - pending.startX,
        clientY - pending.startY,
      );
      if (
        speechBubbleSelectionAction({
          phase: "move",
          button: 0,
          wasSelectedAtDown: pending.wasSelectedAtDown,
          region: pending.region,
          distancePx,
          linkMode,
          modifiers: speechBubblePointerModifiers({
            shiftKey,
            ctrlKey,
            metaKey,
          }),
        }) === "select-single"
      ) {
        selectBubble(pending.bubbleId);
        return true;
      }
      return false;
    },
    [linkMode, selectBubble],
  );

  const applyUpSelection = useCallback(
    (
      clientX: number,
      clientY: number,
      pointerId: number,
      shiftKey: boolean,
      ctrlKey: boolean,
      metaKey: boolean,
    ) => {
      const pending = pendingRef.current;
      if (pending == null || pending.pointerId !== pointerId) return false;
      const distancePx = Math.hypot(
        clientX - pending.startX,
        clientY - pending.startY,
      );
      const shouldSelect =
        speechBubbleSelectionAction({
          phase: "up",
          button: 0,
          wasSelectedAtDown: pending.wasSelectedAtDown,
          region: pending.region,
          distancePx,
          linkMode,
          modifiers: speechBubblePointerModifiers({
            shiftKey,
            ctrlKey,
            metaKey,
          }),
        }) === "select-single";
      clearPending(pointerId);
      if (shouldSelect) {
        selectBubble(pending.bubbleId);
        return true;
      }
      return false;
    },
    [clearPending, linkMode, selectBubble],
  );

  useEffect(() => {
    const onPointerUp = (event: PointerEvent) => {
      applyUpSelection(
        event.clientX,
        event.clientY,
        event.pointerId,
        event.shiftKey,
        event.ctrlKey,
        event.metaKey,
      );
    };
    const onPointerCancel = (event: PointerEvent) => {
      clearPending(event.pointerId);
    };
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    return () => {
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
    };
  }, [applyUpSelection, clearPending]);

  return {
    captureOnPointerDown,
    applyMoveSelection,
    applyUpSelection,
    clearPending,
  };
}