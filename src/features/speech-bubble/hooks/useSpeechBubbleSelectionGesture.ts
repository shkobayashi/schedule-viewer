// 責務: 部位へのポインター操作から、吹き出しの選択ジェスチャを決める。

import { useCallback, useEffect, useRef } from "react";
import type { SpeechBubbleHitRegion } from "../model/speechBubbleGesture";
import {
  singleBubbleActionAllowed,
  speechBubblePointerModifiers,
  speechBubbleSelectionAction,
  type SpeechBubbleSelectionAction,
} from "../model/speechBubbleSelection";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import type { ScheduleId } from "../../../core/schedule/types";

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

function nextBubbleIdsAfterAction(
  action: SpeechBubbleSelectionAction,
  bubbleId: ScheduleId,
  selectedBubbleIds: readonly ScheduleId[],
): ScheduleId[] {
  switch (action.kind) {
    case "none":
      return [...selectedBubbleIds];
    case "select-single":
      return [bubbleId];
    case "add":
      return selectedBubbleIds.includes(bubbleId)
        ? [...selectedBubbleIds]
        : [...selectedBubbleIds, bubbleId];
    case "remove":
      return selectedBubbleIds.includes(bubbleId)
        ? selectedBubbleIds.filter((id) => id !== bubbleId)
        : [...selectedBubbleIds];
  }
}

export function useSpeechBubbleSelectionGesture(options: {
  linkMode: boolean;
  selectedBubbleIds: readonly ScheduleId[];
  selectedTaskIds: readonly ScheduleId[];
  commandKey: boolean;
  setSelectedBubbleIds: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection: () => void;
}) {
  const {
    linkMode,
    selectedBubbleIds,
    selectedTaskIds,
    commandKey,
    setSelectedBubbleIds,
    clearTaskSelection,
  } = options;
  const selectedBubbleIdsRef = useRef(selectedBubbleIds);
  selectedBubbleIdsRef.current = selectedBubbleIds;
  const selectedTaskIdsRef = useRef(selectedTaskIds);
  selectedTaskIdsRef.current = selectedTaskIds;
  const pendingRef = useRef<PendingGesture | null>(null);

  const applyAction = useCallback(
    (
      action: SpeechBubbleSelectionAction,
      bubbleId: ScheduleId,
      traceEvent?: {
        pointerId: number;
        clientX: number;
        clientY: number;
        shiftKey: boolean;
        ctrlKey: boolean;
        metaKey: boolean;
        button: 0;
      },
    ) => {
      const pending = pendingRef.current;
      if (action.kind !== "none" && pending != null && traceEvent != null) {
        noteSpeechBubblePointerGesture(
          "selection-apply",
          traceEvent,
          pending.bubbleId,
          pending.region,
        );
      }
      const currentBubbleIds = selectedBubbleIdsRef.current;
      switch (action.kind) {
        case "none":
          return;
        case "select-single":
          setSelectedBubbleIds([bubbleId]);
          if (action.clearOther) {
            clearTaskSelection();
          }
          return;
        case "add":
          if (currentBubbleIds.includes(bubbleId)) return;
          setSelectedBubbleIds([...currentBubbleIds, bubbleId]);
          return;
        case "remove":
          if (!currentBubbleIds.includes(bubbleId)) return;
          setSelectedBubbleIds(
            currentBubbleIds.filter((id) => id !== bubbleId),
          );
          return;
      }
    },
    [clearTaskSelection, setSelectedBubbleIds],
  );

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
        buttons?: number;
        pointerType?: string;
        altKey?: boolean;
        currentTarget?: EventTarget | null;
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
      noteSpeechBubblePointerGesture("press", event, bubbleId, region);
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
      const action = speechBubbleSelectionAction({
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
        commandKey,
      });
      applyAction(action, pending.bubbleId, {
        pointerId,
        clientX,
        clientY,
        shiftKey,
        ctrlKey,
        metaKey,
        button: 0,
      });
      const resultingBubbleIds = nextBubbleIdsAfterAction(
        action,
        pending.bubbleId,
        selectedBubbleIdsRef.current,
      );
      const taskIdsForAllow =
        action.kind === "select-single" && action.clearOther
          ? []
          : selectedTaskIdsRef.current;
      return (
        action.kind === "select-single" &&
        singleBubbleActionAllowed(resultingBubbleIds, taskIdsForAllow)
      );
    },
    [applyAction, commandKey, linkMode],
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
      const action = speechBubbleSelectionAction({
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
        commandKey,
      });
      applyAction(action, pending.bubbleId, {
        pointerId,
        clientX,
        clientY,
        shiftKey,
        ctrlKey,
        metaKey,
        button: 0,
      });
      clearPending(pointerId);
      return action.kind === "select-single";
    },
    [applyAction, clearPending, commandKey, linkMode],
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