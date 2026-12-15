import { useEffect } from "react";
import { clearsSpeechBubbleSelectionOnOutsidePointerDown } from "../model/speechBubbleGesture";
import type { ScheduleId } from "../model/types";

/** 吹き出し選択中に、外を押したら選択を外す（畳んだ「+」は外に含めない）。 */
export function useSpeechBubblePointer(options: {
  selectedBubbleId: ScheduleId | null;
  clearSelection: () => void;
}) {
  const { selectedBubbleId, clearSelection } = options;
  useEffect(() => {
    if (selectedBubbleId == null) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!clearsSpeechBubbleSelectionOnOutsidePointerDown(event.target)) {
        return;
      }
      clearSelection();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [selectedBubbleId, clearSelection]);
}