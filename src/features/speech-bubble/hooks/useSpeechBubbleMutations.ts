// 責務: 吹き出しの作成、本文、移動、付け替え、幅、見た目、削除を文書へ反映する。
import {
  useCallback,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { DocumentCommit } from "../../../core/schedule/documentCommit";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import {
  collectScheduleIds,
  uniqueScheduleId,
} from "../../task-edit/model/tasks";
import { rowSpeechBubbleAddOffer } from "../model/bubbleLayout";
import type { SpeechBubbleAddOffer } from "../model/bubbleSnapAnchor";
import {
  bubbleRetargetWouldCycle,
  directChildrenOfBubble,
  moveSpeechBubbleToEnd,
  parseSpeechBubbleColor,
  removeSpeechBubble,
  removeSpeechBubbleAndDescendants,
  replaceSpeechBubble,
  type SpeechBubblePatch,
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_TEXT,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
  speechBubblesOrEmpty,
} from "../model/bubbles";

export type UseSpeechBubbleMutationsParams = {
  commitDocument: DocumentCommit;
  applyPartialFilterViewState: (update: { bubblesHidden?: boolean }) => void;
  setSelectedBubbleIds: Dispatch<SetStateAction<ScheduleId[]>>;
  setSpeechBubbleAutoEditId: Dispatch<SetStateAction<ScheduleId | null>>;
};

export function useSpeechBubbleMutations({
  commitDocument,
  applyPartialFilterViewState,
  setSelectedBubbleIds,
  setSpeechBubbleAutoEditId,
}: UseSpeechBubbleMutationsParams) {
  const createSpeechBubbleForRow = useCallback(
    (rowId: ScheduleId) => {
      let createdId: ScheduleId | null = null;
      commitDocument((doc) => {
        const taken = collectScheduleIds(
          doc.categories,
          doc.milestoneGroups,
          doc.milestones,
        );
        for (const existing of doc.bubbles ?? []) taken.add(existing.id);
        const offer = rowSpeechBubbleAddOffer(rowId);
        const bubble: SpeechBubble = {
          id: uniqueScheduleId(taken),
          target: offer.target,
          attach: offer.attach,
          dx: SPEECH_BUBBLE_DEFAULT_DX,
          dy: SPEECH_BUBBLE_DEFAULT_DY,
          width: SPEECH_BUBBLE_DEFAULT_WIDTH,
          text: SPEECH_BUBBLE_DEFAULT_TEXT,
        };
        createdId = bubble.id;
        const list = speechBubblesOrEmpty(doc.bubbles);
        return { ...doc, bubbles: [...list, bubble] };
      });
      if (createdId != null) {
        applyPartialFilterViewState({ bubblesHidden: false });
        setSpeechBubbleAutoEditId(createdId);
      }
    },
    [applyPartialFilterViewState, commitDocument, setSpeechBubbleAutoEditId],
  );

  const createSpeechBubbleFromOffer = useCallback(
    (offer: SpeechBubbleAddOffer) => {
      let createdId: ScheduleId | null = null;
      commitDocument((doc) => {
        const taken = collectScheduleIds(
          doc.categories,
          doc.milestoneGroups,
          doc.milestones,
        );
        for (const existing of doc.bubbles ?? []) taken.add(existing.id);
        const bubble: SpeechBubble = {
          id: uniqueScheduleId(taken),
          target: offer.target,
          attach: offer.attach,
          dx: SPEECH_BUBBLE_DEFAULT_DX,
          dy: SPEECH_BUBBLE_DEFAULT_DY,
          width: SPEECH_BUBBLE_DEFAULT_WIDTH,
          text: SPEECH_BUBBLE_DEFAULT_TEXT,
        };
        createdId = bubble.id;
        const list = speechBubblesOrEmpty(doc.bubbles);
        return { ...doc, bubbles: [...list, bubble] };
      });
      if (createdId != null) {
        applyPartialFilterViewState({ bubblesHidden: false });
        setSpeechBubbleAutoEditId(createdId);
      }
    },
    [applyPartialFilterViewState, commitDocument, setSpeechBubbleAutoEditId],
  );

  const createSpeechBubbleForBar = useCallback(
    (taskId: ScheduleId, attach: SpeechBubble["attach"]) => {
      createSpeechBubbleFromOffer({
        target: { kind: "bar", id: taskId },
        attach,
      });
    },
    [createSpeechBubbleFromOffer],
  );

  const commitSpeechBubbleText = useCallback(
    (bubbleId: ScheduleId, text: string) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const next = replaceSpeechBubble(list, bubbleId, { text });
        if (next == null) return doc;
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const commitSpeechBubbleMove = useCallback(
    (
      bubbleId: ScheduleId,
      dx: number,
      dy: number,
      touchOrder: boolean,
    ) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const bubble = list.find((item) => item.id === bubbleId);
        if (bubble == null) return doc;
        const alreadyLast = list[list.length - 1]?.id === bubbleId;
        const sameGeometry = bubble.dx === dx && bubble.dy === dy;
        if (sameGeometry && (!touchOrder || alreadyLast)) return doc;
        let next = replaceSpeechBubble(list, bubbleId, { dx, dy });
        if (next == null) next = list;
        if (touchOrder && !alreadyLast) {
          next = moveSpeechBubbleToEnd(next, bubbleId);
        }
        if (next === list) return doc;
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const commitSpeechBubbleRetarget = useCallback(
    (
      bubbleId: ScheduleId,
      target: SpeechBubble["target"],
      attach: BubbleAttach,
      dx: number,
      dy: number,
    ) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const bubble = list.find((item) => item.id === bubbleId);
        if (bubble == null) return doc;
        if (
          target.kind === "bubble" &&
          bubbleRetargetWouldCycle(list, bubbleId, target.id)
        ) {
          return doc;
        }
        const unchanged =
          bubble.target.kind === target.kind &&
          bubble.target.id === target.id &&
          bubble.attach.side === attach.side &&
          bubble.attach.ratio === attach.ratio &&
          bubble.dx === dx &&
          bubble.dy === dy;
        if (unchanged) return doc;
        const next = replaceSpeechBubble(list, bubbleId, {
          target,
          attach,
          dx,
          dy,
        });
        if (next == null) return doc;
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const commitSpeechBubbleWidth = useCallback(
    (bubbleId: ScheduleId, width: number, dx?: number) => {
      if (width < 72) return;
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const patch: { width: number; dx?: number } = { width };
        if (dx !== undefined) patch.dx = dx;
        let next = replaceSpeechBubble(list, bubbleId, patch) ?? list;
        next = moveSpeechBubbleToEnd(next, bubbleId);
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const commitSpeechBubbleStyle = useCallback(
    (
      bubbleId: ScheduleId,
      patch: Pick<
        SpeechBubblePatch,
        "fill" | "textColor" | "bold" | "fontSize" | "textAlign"
      >,
    ) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const normalized: SpeechBubblePatch = {};
        if ("fill" in patch) {
          if (patch.fill === null) normalized.fill = null;
          else {
            const color = parseSpeechBubbleColor(patch.fill);
            if (color == null) return doc;
            normalized.fill = color;
          }
        }
        if ("textColor" in patch) {
          if (patch.textColor === null) normalized.textColor = null;
          else {
            const color = parseSpeechBubbleColor(patch.textColor);
            if (color == null) return doc;
            normalized.textColor = color;
          }
        }
        if ("bold" in patch) {
          normalized.bold =
            patch.bold === true ? true : patch.bold === null ? null : false;
        }
        if ("fontSize" in patch) {
          normalized.fontSize = patch.fontSize;
        }
        if ("textAlign" in patch) {
          normalized.textAlign = patch.textAlign;
        }
        const next = replaceSpeechBubble(list, bubbleId, normalized);
        if (next == null) return doc;
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const deleteSpeechBubble = useCallback(
    (bubbleId: ScheduleId) => {
      setSelectedBubbleIds((prev) => prev.filter((id) => id !== bubbleId));
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const children = directChildrenOfBubble(list, bubbleId);
        if (children.length === 0) {
          return { ...doc, bubbles: removeSpeechBubble(doc.bubbles, bubbleId) };
        }
        return {
          ...doc,
          bubbles: removeSpeechBubbleAndDescendants(list, bubbleId),
        };
      });
    },
    [commitDocument, setSelectedBubbleIds],
  );

  return {
    createSpeechBubbleForRow,
    createSpeechBubbleForBar,
    createSpeechBubbleFromOffer,
    commitSpeechBubbleText,
    commitSpeechBubbleMove,
    commitSpeechBubbleRetarget,
    commitSpeechBubbleWidth,
    commitSpeechBubbleStyle,
    deleteSpeechBubble,
  };
}
