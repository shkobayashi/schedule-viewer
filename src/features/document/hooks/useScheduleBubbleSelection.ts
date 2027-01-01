// 責務: 吹き出し選択の状態と送り、文書差し替え時の整理、自動選択を飛ばす id の控えを保持する。
import { useCallback, useRef, useState } from "react";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import {
  stepVisibleSpeechBubbleSelection,
  visibleSpeechBubbleOrder,
} from "../../speech-bubble/model/bubbles";
import { soleSelectedBubbleId } from "../../speech-bubble/model/speechBubbleSelection";
import { pruneBubbleSelectionForDocument as pruneBubbleIdsForDocument } from "../model/scheduleViewPrune";

export type UseScheduleBubbleSelectionParams = {
  bubbles: DocumentSnapshot["bubbles"];
};

export function useScheduleBubbleSelection({
  bubbles,
}: UseScheduleBubbleSelectionParams) {
  const [selectedBubbleIds, setSelectedBubbleIds] = useState<ScheduleId[]>(
    () => [],
  );
  const skipBubbleAutoSelectIdsRef = useRef<ReadonlySet<ScheduleId>>(new Set());
  const setSelectedBubbleId = useCallback((bubbleId: ScheduleId | null) => {
    setSelectedBubbleIds(bubbleId == null ? [] : [bubbleId]);
  }, []);

  const pruneBubbleSelectionForDocument = useCallback(
    (snapshot: DocumentSnapshot) => {
      setSelectedBubbleIds((current) =>
        pruneBubbleIdsForDocument(snapshot, current),
      );
    },
    [],
  );

  const stepSpeechBubbleSelection = useCallback(
    (
      visibleRows: readonly VisibleRow[],
      visibleBubbleIds: ReadonlySet<ScheduleId>,
      direction: "prev" | "next",
    ) => {
      const order = visibleSpeechBubbleOrder(
        bubbles,
        visibleBubbleIds,
        visibleRows,
      );
      const current = soleSelectedBubbleId(selectedBubbleIds);
      const next = stepVisibleSpeechBubbleSelection(order, current, direction);
      if (next != null) setSelectedBubbleId(next);
    },
    [bubbles, selectedBubbleIds, setSelectedBubbleId],
  );

  return {
    selectedBubbleIds,
    setSelectedBubbleIds,
    setSelectedBubbleId,
    skipBubbleAutoSelectIdsRef,
    pruneBubbleSelectionForDocument,
    stepSpeechBubbleSelection,
  };
}
