// 責務: 吹き出し選択の状態と、自動選択を飛ばす id の控えを保持する。
import { useCallback, useRef, useState } from "react";
import type { ScheduleId } from "../../../core/schedule/types";

export function useScheduleBubbleSelection() {
  const [selectedBubbleIds, setSelectedBubbleIds] = useState<ScheduleId[]>(
    () => [],
  );
  const skipBubbleAutoSelectIdsRef = useRef<ReadonlySet<ScheduleId>>(new Set());
  const setSelectedBubbleId = useCallback((bubbleId: ScheduleId | null) => {
    setSelectedBubbleIds(bubbleId == null ? [] : [bubbleId]);
  }, []);

  return {
    selectedBubbleIds,
    setSelectedBubbleIds,
    setSelectedBubbleId,
    skipBubbleAutoSelectIdsRef,
  };
}
