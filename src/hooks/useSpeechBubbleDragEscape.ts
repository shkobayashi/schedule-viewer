import { useEffect } from "react";
import { speechBubbleDragIsActive } from "../model/speechBubbleGesture";
import type { ScheduleId } from "../model/types";

export type SpeechBubbleSelectionAtPress = {
  selectedBubbleIds: readonly ScheduleId[];
  selectedTaskIds: readonly ScheduleId[];
};

export function captureSpeechBubbleSelectionAtPress(
  selectedBubbleIds: readonly ScheduleId[],
  selectedTaskIds: readonly ScheduleId[],
): SpeechBubbleSelectionAtPress {
  return {
    selectedBubbleIds: [...selectedBubbleIds],
    selectedTaskIds: [...selectedTaskIds],
  };
}

export function restoreSpeechBubbleSelectionOnDragEscape(
  selectionAtPress: SpeechBubbleSelectionAtPress,
  setSelectedBubbleIds: (bubbleIds: ScheduleId[]) => void,
  restoreTaskSelection: (ids: readonly ScheduleId[]) => void,
): void {
  setSelectedBubbleIds([...selectionAtPress.selectedBubbleIds]);
  restoreTaskSelection(selectionAtPress.selectedTaskIds);
}

export type SpeechBubbleDragEscapeSnapshot =
  | {
      kind: "move";
      bubbleId: ScheduleId;
      pointerId: number;
      distancePx: number;
      selectionAtPress: SpeechBubbleSelectionAtPress;
    }
  | {
      kind: "width";
      bubbleId: ScheduleId;
      pointerId: number;
      widthDragMoved: boolean;
      selectionAtPress: SpeechBubbleSelectionAtPress;
    }
  | {
      kind: "retarget";
      bubbleId: ScheduleId;
      pointerId: number;
      retargetActive: boolean;
      selectionAtPress: SpeechBubbleSelectionAtPress;
    }
  | {
      kind: "press";
      pointerId: number;
    }
  | null;

export type SpeechBubbleDragEscapeCancelSnapshot = Exclude<
  SpeechBubbleDragEscapeSnapshot,
  null | { kind: "press" }
>;

export function useSpeechBubbleDragEscape(options: {
  enabled: boolean;
  editingBubbleId: ScheduleId | null;
  getSnapshot: () => SpeechBubbleDragEscapeSnapshot;
  onCancelDrag: (snapshot: SpeechBubbleDragEscapeCancelSnapshot) => void;
  clearSelectionPending: (pointerId: number) => void;
}): void {
  const {
    enabled,
    editingBubbleId,
    getSnapshot,
    onCancelDrag,
    clearSelectionPending,
  } = options;

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      if (editingBubbleId != null) return;

      const snapshot = getSnapshot();
      if (snapshot == null || snapshot.kind === "press") return;

      const gesture =
        snapshot.kind === "move"
          ? "move"
          : snapshot.kind === "width"
            ? "width"
            : "retarget";

      const active = speechBubbleDragIsActive({
        gesture,
        distancePx: snapshot.kind === "move" ? snapshot.distancePx : 0,
        widthDragMoved:
          snapshot.kind === "width" ? snapshot.widthDragMoved : false,
        retargetActive:
          snapshot.kind === "retarget" ? snapshot.retargetActive : false,
      });
      if (!active) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      clearSelectionPending(snapshot.pointerId);
      onCancelDrag(snapshot);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    clearSelectionPending,
    editingBubbleId,
    enabled,
    getSnapshot,
    onCancelDrag,
  ]);
}