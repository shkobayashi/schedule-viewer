import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
} from "react";
import { isSpeechBubbleDragInteractionLocked } from "./useSpeechBubbleDragInteractionLock";
import type { ScheduleId, SpeechBubble } from "../model/types";

export type UseSpeechBubbleTextEditOptions = {
  canEditDocument: boolean;
  documentBubbles: readonly SpeechBubble[] | undefined;
  findBubbleForEdit: (bubbleId: ScheduleId) => SpeechBubble | undefined;
  onCommitBubbleText: (bubbleId: ScheduleId, text: string) => void;
  selectBubble: (bubbleId: ScheduleId) => void;
  selectedBubbleId: ScheduleId | null;
  hoveredBubbleId?: ScheduleId | null;
  autoEditBubbleId?: ScheduleId | null;
  onAutoEditBubbleConsumed?: () => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  onTextEditingChange?: (editing: boolean) => void;
  enableEnterShortcut?: boolean;
};

export function useSpeechBubbleTextEdit(options: UseSpeechBubbleTextEditOptions) {
  const {
    canEditDocument,
    documentBubbles,
    findBubbleForEdit,
    onCommitBubbleText,
    selectBubble,
    selectedBubbleId,
    hoveredBubbleId = null,
    autoEditBubbleId = null,
    onAutoEditBubbleConsumed,
    requestEditBubbleId = null,
    onRequestEditBubbleConsumed,
    onEditingBubbleIdChange,
    onTextEditingChange,
    enableEnterShortcut = false,
  } = options;

  const [editingBubbleId, setEditingBubbleId] = useState<ScheduleId | null>(null);
  const [draftText, setDraftText] = useState("");
  const escapeRestoreTextRef = useRef<string | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    onEditingBubbleIdChange?.(editingBubbleId);
  }, [editingBubbleId, onEditingBubbleIdChange]);

  useEffect(() => {
    onTextEditingChange?.(editingBubbleId != null);
  }, [editingBubbleId, onTextEditingChange]);

  const startEdit = useCallback(
    (bubble: SpeechBubble) => {
      if (!canEditDocument) return;
      selectBubble(bubble.id);
      setEditingBubbleId(bubble.id);
      setDraftText(bubble.text);
      escapeRestoreTextRef.current = bubble.text;
    },
    [canEditDocument, selectBubble],
  );

  useEffect(() => {
    if (!enableEnterShortcut || editingBubbleId != null || !canEditDocument) {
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
      if (isSpeechBubbleDragInteractionLocked()) return;
      const bubbleId = hoveredBubbleId ?? selectedBubbleId;
      if (bubbleId == null) return;
      const bubble = findBubbleForEdit(bubbleId);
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
    enableEnterShortcut,
    findBubbleForEdit,
    hoveredBubbleId,
    selectedBubbleId,
    startEdit,
  ]);

  useEffect(() => {
    if (autoEditBubbleId == null || !canEditDocument) return;
    const bubble = findBubbleForEdit(autoEditBubbleId);
    if (bubble == null) return;
    startEdit(bubble);
    onAutoEditBubbleConsumed?.();
  }, [
    autoEditBubbleId,
    canEditDocument,
    findBubbleForEdit,
    onAutoEditBubbleConsumed,
    startEdit,
  ]);

  useEffect(() => {
    if (requestEditBubbleId == null || !canEditDocument) return;
    if (editingBubbleId != null) return;
    const bubble = findBubbleForEdit(requestEditBubbleId);
    if (bubble == null) {
      const existsInDoc = (documentBubbles ?? []).some(
        (item) => item.id === requestEditBubbleId,
      );
      if (!existsInDoc) {
        onRequestEditBubbleConsumed?.();
      }
      return;
    }
    startEdit(bubble);
    onRequestEditBubbleConsumed?.();
  }, [
    canEditDocument,
    documentBubbles,
    editingBubbleId,
    findBubbleForEdit,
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
        const original =
          findBubbleForEdit(bubbleId)?.text ??
          documentBubbles?.find((item) => item.id === bubbleId)?.text ??
          "";
        setDraftText(original);
        setEditingBubbleId(null);
        return;
      }
      const bubble =
        findBubbleForEdit(bubbleId) ??
        documentBubbles?.find((item) => item.id === bubbleId);
      if (bubble != null && bubble.text !== trimmed) {
        onCommitBubbleText(bubbleId, trimmed);
      }
      setEditingBubbleId(null);
    },
    [documentBubbles, draftText, findBubbleForEdit, onCommitBubbleText],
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

  const cancelEdit = useCallback(() => {
    if (editingBubbleId == null) return;
    const restore = escapeRestoreTextRef.current ?? "";
    setDraftText(restore);
    setEditingBubbleId(null);
  }, [editingBubbleId]);

  const bindTextareaPointerDown = useCallback(() => {
    escapeRestoreTextRef.current = draftText;
  }, [draftText]);

  return {
    editingBubbleId,
    draftText,
    setDraftText,
    editTextareaRef,
    escapeRestoreTextRef: escapeRestoreTextRef as MutableRefObject<string | null>,
    startEdit,
    commitEdit,
    onEditKeyDown,
    cancelEdit,
    bindTextareaPointerDown,
  };
}