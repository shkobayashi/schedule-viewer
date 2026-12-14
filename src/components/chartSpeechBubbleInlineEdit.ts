import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import type { ScheduleId, SpeechBubble } from "../model/types";

export function useChartSpeechBubbleInlineEdit(options: {
  list: readonly SpeechBubble[];
  bubbleIds: ReadonlySet<ScheduleId>;
  canEditDocument: boolean;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  onCommitBubbleText: (bubbleId: ScheduleId, text: string) => void;
}) {
  const {
    list,
    bubbleIds,
    canEditDocument,
    requestEditBubbleId = null,
    onRequestEditBubbleConsumed,
    onEditingBubbleIdChange,
    onCommitBubbleText,
  } = options;

  const [editingBubbleId, setEditingBubbleId] = useState<ScheduleId | null>(
    null,
  );
  const [draftText, setDraftText] = useState("");
  const escapeRestoreTextRef = useRef<string | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    onEditingBubbleIdChange?.(editingBubbleId);
  }, [editingBubbleId, onEditingBubbleIdChange]);

  const startEdit = useCallback(
    (bubble: SpeechBubble) => {
      if (!canEditDocument) return;
      escapeRestoreTextRef.current = bubble.text;
      setDraftText(bubble.text);
      setEditingBubbleId(bubble.id);
    },
    [canEditDocument],
  );

  useEffect(() => {
    if (requestEditBubbleId == null || !canEditDocument) return;
    if (editingBubbleId != null) return;
    if (!bubbleIds.has(requestEditBubbleId)) return;
    const bubble = list.find((item) => item.id === requestEditBubbleId);
    if (bubble == null) {
      onRequestEditBubbleConsumed?.();
      return;
    }
    startEdit(bubble);
    onRequestEditBubbleConsumed?.();
  }, [
    bubbleIds,
    canEditDocument,
    editingBubbleId,
    list,
    onRequestEditBubbleConsumed,
    requestEditBubbleId,
    startEdit,
  ]);

  useLayoutEffect(() => {
    if (editingBubbleId == null) return;
    const el = editTextareaRef.current;
    if (el == null) return;
    el.focus();
    el.select();
  }, [editingBubbleId]);

  const commitEdit = useCallback(
    (bubbleId: ScheduleId) => {
      const trimmed = draftText;
      if (trimmed.trim().length === 0) {
        const original = list.find((item) => item.id === bubbleId)?.text ?? "";
        setDraftText(original);
        setEditingBubbleId(null);
        return;
      }
      const bubble = list.find((item) => item.id === bubbleId);
      if (bubble != null && bubble.text !== trimmed) {
        onCommitBubbleText(bubbleId, trimmed);
      }
      setEditingBubbleId(null);
    },
    [draftText, list, onCommitBubbleText],
  );

  const onEditKeyDown = useCallback(
    (bubbleId: ScheduleId, event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        const restore = escapeRestoreTextRef.current ?? "";
        setDraftText(restore);
        setEditingBubbleId(null);
        return;
      }
      if (event.key !== "Enter") return;
      const native = event.nativeEvent;
      if (native.isComposing || native.keyCode === 229) {
        return;
      }
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        commitEdit(bubbleId);
        return;
      }
      if (event.shiftKey) return;
      event.preventDefault();
      commitEdit(bubbleId);
    },
    [commitEdit],
  );

  return {
    editingBubbleId,
    draftText,
    setDraftText,
    escapeRestoreTextRef,
    editTextareaRef: editTextareaRef as RefObject<HTMLTextAreaElement | null>,
    startEdit,
    commitEdit,
    onEditKeyDown,
  };
}