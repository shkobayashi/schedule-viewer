import { useEffect, useRef } from "react";
import { clearsSpeechBubbleSelectionOnOutsidePointerDown } from "../model/speechBubbleGesture";
import type { ScheduleId } from "../model/types";

/** 吹き出し選択中に、外で離したら選択を外す（畳んだ「+」は外に含めない）。 */
export function useSpeechBubblePointer(options: {
  selectedBubbleId: ScheduleId | null;
  clearSelection: () => void;
}) {
  const { selectedBubbleId, clearSelection } = options;
  const outsideDownPointerIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (selectedBubbleId == null) {
      outsideDownPointerIdsRef.current.clear();
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!clearsSpeechBubbleSelectionOnOutsidePointerDown(event.target)) {
        return;
      }
      outsideDownPointerIdsRef.current.add(event.pointerId);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!outsideDownPointerIdsRef.current.has(event.pointerId)) {
        return;
      }
      outsideDownPointerIdsRef.current.delete(event.pointerId);
      if (!clearsSpeechBubbleSelectionOnOutsidePointerDown(event.target)) {
        return;
      }
      clearSelection();
    };
    const onPointerCancel = (event: PointerEvent) => {
      outsideDownPointerIdsRef.current.delete(event.pointerId);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerCancel);
    const outsideDownPointerIds = outsideDownPointerIdsRef.current;
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerCancel);
      outsideDownPointerIds.clear();
    };
  }, [selectedBubbleId, clearSelection]);
}