// 責務: 吹き出しの編集要求と編集中の対象を保持し、開始と取り消しを扱う。
import { useCallback, useState } from "react";
import type { ScheduleId } from "../../../core/schedule/types";
import { soleSelectedBubbleId } from "../model/speechBubbleSelection";

export type UseSpeechBubbleEditRequestsParams = {
  selectedBubbleIds: readonly ScheduleId[];
  collapsedBubbleIdSet: ReadonlySet<ScheduleId>;
  expandSpeechBubble: (bubbleId: ScheduleId) => void;
};

export function useSpeechBubbleEditRequests({
  selectedBubbleIds,
  collapsedBubbleIdSet,
  expandSpeechBubble,
}: UseSpeechBubbleEditRequestsParams) {
  const [speechBubbleAutoEditId, setSpeechBubbleAutoEditId] =
    useState<ScheduleId | null>(null);
  const clearSpeechBubbleAutoEdit = useCallback(() => {
    setSpeechBubbleAutoEditId(null);
  }, []);
  const [speechBubbleRequestEditId, setSpeechBubbleRequestEditId] =
    useState<ScheduleId | null>(null);
  const clearSpeechBubbleRequestEdit = useCallback(() => {
    setSpeechBubbleRequestEditId(null);
  }, []);
  const [speechBubbleEditingId, setSpeechBubbleEditingId] =
    useState<ScheduleId | null>(null);
  const requestSpeechBubbleEdit = useCallback(
    (bubbleId?: ScheduleId) => {
      const id = bubbleId ?? soleSelectedBubbleId(selectedBubbleIds);
      if (id == null) return;
      if (collapsedBubbleIdSet.has(id)) {
        expandSpeechBubble(id);
      }
      setSpeechBubbleRequestEditId(id);
    },
    [collapsedBubbleIdSet, expandSpeechBubble, selectedBubbleIds],
  );

  return {
    speechBubbleAutoEditId,
    setSpeechBubbleAutoEditId,
    clearSpeechBubbleAutoEdit,
    speechBubbleRequestEditId,
    clearSpeechBubbleRequestEdit,
    speechBubbleEditingId,
    setSpeechBubbleEditingId,
    requestSpeechBubbleEdit,
  };
}
