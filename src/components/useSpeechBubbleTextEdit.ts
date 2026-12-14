import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type RefObject,
} from "react";
import type { ScheduleId, SpeechBubble } from "../model/types";

export type SpeechBubbleTextEditState = {
  editingBubbleId: ScheduleId | null;
  draftText: string;
  setDraftText: (value: string) => void;
  editTextareaRef: RefObject<HTMLTextAreaElement | null>;
  startEdit: (bubble: SpeechBubble) => void;
  commitEdit: (bubbleId: ScheduleId) => void;
  onEditKeyDown: (
    bubbleId: ScheduleId,
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) => void;
  cancelEdit: () => void;
};

type UseSpeechBubbleTextEditArgs = {
  bubbles: readonly SpeechBubble[] | undefined;
  canEditDocument: boolean;
  onCommitBubbleText: (bubbleId: ScheduleId, text: string) => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  onTextEditingChange?: (editing: boolean) => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditConsumed?: () => void;
  autoEditBubbleId?: ScheduleId | null;
  onAutoEditConsumed?: () => void;
  hoveredBubbleIdRef?: MutableRefObject<ScheduleId | null>;
  selectedBubbleId?: ScheduleId | null;
  enableHoverEnterEdit?: boolean;
  speechBubbleEditingIdExternal?: ScheduleId | null;
};

export function useSpeechBubbleTextEdit(
  args: UseSpeechBubbleTextEditArgs,
): SpeechBubbleTextEditState {
  const {
    bubbles,
    canEditDocument,
    onCommitBubbleText,
    onEditingBubbleIdChange,
    onTextEditingChange,
    requestEditBubbleId,
    onRequestEditConsumed,
    autoEditBubbleId,
    onAutoEditConsumed,
    hoveredBubbleIdRef,
    selectedBubbleId,
    enableHoverEnterEdit = false,
    speechBubbleEditingIdExternal = null,
  } = args;

  const list = useMemo(() => bubbles ?? [], [bubbles]);
  const [editingBubbleId, setEditingBubbleId] = useState<ScheduleId | null>(null);
  const [draftText, setDraftText] = useState("");
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const escapeRestoreTextRef = useRef("");

  useEffect(() => {
    onEditingBubbleIdChange?.(editingBubbleId);
  }, [editingBubbleId, onEditingBubbleIdChange]);

  useEffect(() => {
    onTextEditingChange?.(editingBubbleId != null);
  }, [editingBubbleId, onTextEditingChange]);

  const startEdit = useCallback(
    (bubble: SpeechBubble) => {
      if (!canEditDocument) return;
      setEditingBubbleId(bubble.id);
      setDraftText(bubble.text);
      escapeRestoreTextRef.current = bubble.text;
    },
    [canEditDocument],
  );

  const commitEdit = useCallback(
    (bubbleId: ScheduleId) => {
      const trimmed = draftText;
      if (trimmed.trim().length === 0) {
        const original =
          list.find((item) => item.id === bubbleId)?.text ?? "";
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
        setDraftText(escapeRestoreTextRef.current);
        setEditingBubbleId(null);
        return;
      }
      if (event.key === "Enter" && !event.shiftKey) {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          commitEdit(bubbleId);
          return;
        }
        event.preventDefault();
        commitEdit(bubbleId);
      }
    },
    [commitEdit],
  );

  useEffect(() => {
    if (!enableHoverEnterEdit || editingBubbleId != null || !canEditDocument) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.isComposing) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]') != null) return;
      const bubbleId = hoveredBubbleIdRef?.current ?? selectedBubbleId;
      if (bubbleId == null) return;
      const bubble = list.find((item) => item.id === bubbleId);
      if (bubble == null) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      startEdit(bubble);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    canEditDocument,
    editingBubbleId,
    enableHoverEnterEdit,
    hoveredBubbleIdRef,
    list,
    selectedBubbleId,
    startEdit,
  ]);

  const prevSpeechBubbleEditingIdExternalRef = useRef(
    speechBubbleEditingIdExternal,
  );
  useEffect(() => {
    const prev = prevSpeechBubbleEditingIdExternalRef.current;
    prevSpeechBubbleEditingIdExternalRef.current = speechBubbleEditingIdExternal;
    if (prev != null && speechBubbleEditingIdExternal == null) {
      setEditingBubbleId(null);
    }
  }, [speechBubbleEditingIdExternal]);

  const cancelEdit = useCallback(() => {
    if (editingBubbleId == null) return;
    setDraftText(escapeRestoreTextRef.current);
    setEditingBubbleId(null);
  }, [editingBubbleId]);

  useEffect(() => {
    if (autoEditBubbleId == null || !canEditDocument) return;
    const bubble = list.find((item) => item.id === autoEditBubbleId);
    if (bubble == null) return;
    startEdit(bubble);
    onAutoEditConsumed?.();
  }, [
    autoEditBubbleId,
    canEditDocument,
    list,
    onAutoEditConsumed,
    startEdit,
  ]);

  useEffect(() => {
    if (requestEditBubbleId == null || !canEditDocument) return;
    if (editingBubbleId != null) return;
    const bubble = list.find((item) => item.id === requestEditBubbleId);
    if (bubble == null) {
      onRequestEditConsumed?.();
      return;
    }
    startEdit(bubble);
    onRequestEditConsumed?.();
  }, [
    canEditDocument,
    editingBubbleId,
    list,
    onRequestEditConsumed,
    requestEditBubbleId,
    startEdit,
  ]);

  useEffect(() => {
    if (editingBubbleId == null) return;
    if (!list.some((bubble) => bubble.id === editingBubbleId)) {
      setEditingBubbleId(null);
    }
  }, [editingBubbleId, list]);

  useLayoutEffect(() => {
    if (editingBubbleId == null) return;
    const el = editTextareaRef.current;
    if (el == null) return;
    el.focus();
    el.select();
  }, [editingBubbleId]);

  return {
    editingBubbleId,
    draftText,
    setDraftText,
    editTextareaRef,
    startEdit,
    commitEdit,
    onEditKeyDown,
    cancelEdit,
  };
}