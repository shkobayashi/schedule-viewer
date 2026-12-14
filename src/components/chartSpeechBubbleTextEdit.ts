import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { ScheduleId, SpeechBubble } from "../model/types";

export function useChartSpeechBubbleTextEdit(params: {
  bubbles: readonly SpeechBubble[] | undefined;
  paintBubbleIds: ReadonlySet<ScheduleId>;
  canEditDocument: boolean;
  speechBubbleEditingId: ScheduleId | null;
  onSpeechBubbleEditingIdChange?: (bubbleId: ScheduleId | null) => void;
  speechBubbleRequestEditId?: ScheduleId | null;
  onSpeechBubbleRequestEditConsumed?: () => void;
  speechBubbleAutoEditId?: ScheduleId | null;
  onSpeechBubbleAutoEditConsumed?: () => void;
  onCommitSpeechBubbleText?: (bubbleId: ScheduleId, text: string) => void;
}) {
  const {
    bubbles,
    paintBubbleIds,
    canEditDocument,
    speechBubbleEditingId,
    onSpeechBubbleEditingIdChange,
    speechBubbleRequestEditId,
    onSpeechBubbleRequestEditConsumed,
    speechBubbleAutoEditId,
    onSpeechBubbleAutoEditConsumed,
    onCommitSpeechBubbleText,
  } = params;

  const [draftText, setDraftText] = useState("");
  const escapeRestoreTextRef = useRef("");
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const startEdit = useCallback(
    (bubble: SpeechBubble) => {
      if (!canEditDocument) return;
      onSpeechBubbleEditingIdChange?.(bubble.id);
      setDraftText(bubble.text);
      escapeRestoreTextRef.current = bubble.text;
    },
    [canEditDocument, onSpeechBubbleEditingIdChange],
  );

  useEffect(() => {
    if (speechBubbleRequestEditId == null || !canEditDocument) {
      return;
    }
    if (speechBubbleEditingId != null) return;
    if (!paintBubbleIds.has(speechBubbleRequestEditId)) return;
    const list = bubbles ?? [];
    const bubble = list.find((item) => item.id === speechBubbleRequestEditId);
    if (bubble == null) {
      onSpeechBubbleRequestEditConsumed?.();
      return;
    }
    startEdit(bubble);
    onSpeechBubbleRequestEditConsumed?.();
  }, [
    bubbles,
    canEditDocument,
    onSpeechBubbleRequestEditConsumed,
    paintBubbleIds,
    speechBubbleEditingId,
    speechBubbleRequestEditId,
    startEdit,
  ]);

  useEffect(() => {
    if (speechBubbleAutoEditId == null || !canEditDocument) return;
    if (!paintBubbleIds.has(speechBubbleAutoEditId)) return;
    const list = bubbles ?? [];
    const bubble = list.find((item) => item.id === speechBubbleAutoEditId);
    if (bubble == null) {
      onSpeechBubbleAutoEditConsumed?.();
      return;
    }
    startEdit(bubble);
    onSpeechBubbleAutoEditConsumed?.();
  }, [
    bubbles,
    canEditDocument,
    onSpeechBubbleAutoEditConsumed,
    paintBubbleIds,
    speechBubbleAutoEditId,
    startEdit,
  ]);

  useLayoutEffect(() => {
    if (speechBubbleEditingId == null) return;
    const el = editTextareaRef.current;
    if (el == null) return;
    el.focus();
    el.select();
  }, [speechBubbleEditingId]);

  const commitEdit = useCallback(
    (bubbleId: ScheduleId) => {
      const trimmed = draftText;
      const list = bubbles ?? [];
      const bubble = list.find((item) => item.id === bubbleId);
      if (trimmed.trim().length === 0) {
        const original = bubble?.text ?? "";
        setDraftText(original);
        onSpeechBubbleEditingIdChange?.(null);
        return;
      }
      if (bubble != null && bubble.text !== trimmed) {
        onCommitSpeechBubbleText?.(bubbleId, trimmed);
      }
      onSpeechBubbleEditingIdChange?.(null);
    },
    [bubbles, draftText, onCommitSpeechBubbleText, onSpeechBubbleEditingIdChange],
  );

  const onEditKeyDown = useCallback(
    (bubbleId: ScheduleId, event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        setDraftText(escapeRestoreTextRef.current);
        onSpeechBubbleEditingIdChange?.(null);
        return;
      }
      if (event.key !== "Enter") return;
      const native = event.nativeEvent;
      if (native.isComposing || native.keyCode === 229) return;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        commitEdit(bubbleId);
        return;
      }
      if (event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      commitEdit(bubbleId);
    },
    [commitEdit, onSpeechBubbleEditingIdChange],
  );

  return {
    startEdit,
    commitEdit,
    draftText,
    setDraftText,
    editTextareaRef,
    escapeRestoreTextRef,
    onEditKeyDown,
    editingBubbleId: speechBubbleEditingId,
  };
}