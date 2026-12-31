// 責務: 吹き出し本文の編集開始、確定、空文、フォーカスを扱う。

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
import { singleBubbleActionAllowed } from "../model/speechBubbleSelection";
import { speechBubbleEditPressDecision } from "../model/speechBubbleEditPress";
import type {
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

export type UseSpeechBubbleTextEditOptions = {
  canEditDocument: boolean;
  documentBubbles: readonly SpeechBubble[] | undefined;
  findBubbleForEdit: (bubbleId: ScheduleId) => SpeechBubble | undefined;
  onCommitBubbleText: (bubbleId: ScheduleId, text: string) => void;
  selectBubble: (bubbleId: ScheduleId) => void;
  selectedBubbleId: ScheduleId | null;
  hoveredBubbleId?: ScheduleId | null;
  hoveredBubbleIdRef?: MutableRefObject<ScheduleId | null>;
  autoEditBubbleId?: ScheduleId | null;
  onAutoEditBubbleConsumed?: () => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  onTextEditingChange?: (editing: boolean) => void;
  enableEnterShortcut?: boolean;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  clearTaskSelection?: () => void;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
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
    hoveredBubbleIdRef,
    autoEditBubbleId = null,
    onAutoEditBubbleConsumed,
    requestEditBubbleId = null,
    onRequestEditBubbleConsumed,
    onEditingBubbleIdChange,
    onTextEditingChange,
    enableEnterShortcut = false,
    selectedBubbleIds: selectedBubbleIdsProp,
    selectedTaskIds = [],
    clearTaskSelection,
    collapsedBubbleIds,
    onToggleSpeechBubbleCollapsed,
  } = options;

  const [editingBubbleId, setEditingBubbleId] = useState<ScheduleId | null>(null);
  const [draftText, setDraftTextState] = useState("");
  const draftTextRef = useRef("");
  const escapeRestoreTextRef = useRef<string | null>(null);
  const editSessionBubbleIdRef = useRef<ScheduleId | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editingBubbleIdRef = useRef<ScheduleId | null>(null);
  const commitEditRef = useRef<(bubbleId: ScheduleId) => void>(() => {});
  const selectBubbleRef = useRef(selectBubble);

  const armCommitPointerFollowUpSuppression = useCallback((commitTarget: EventTarget | null) => {
    if (!(commitTarget instanceof Node)) return;
    const root =
      commitTarget instanceof Element ? commitTarget : commitTarget.parentElement;
    if (root == null) return;

    const isRelatedTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Node)) return false;
      const element = target instanceof Element ? target : target.parentElement;
      if (element == null) return false;
      return root.contains(element) || element.contains(root);
    };

    const removeClick = () => {
      document.removeEventListener("click", onClick, true);
    };
    const removeContextMenu = () => {
      document.removeEventListener("contextmenu", onContextMenu, true);
    };
    const removePointerDown = () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
    const disarmAll = () => {
      removeClick();
      removeContextMenu();
      removePointerDown();
    };

    const onClick = (event: MouseEvent) => {
      if (!isRelatedTarget(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      removeClick();
    };
    const onContextMenu = (event: MouseEvent) => {
      if (!isRelatedTarget(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      removeContextMenu();
    };
    const onPointerDown = () => {
      disarmAll();
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onContextMenu, true);
    document.addEventListener("pointerdown", onPointerDown, true);
  }, []);

  const setDraftText = useCallback((value: string) => {
    draftTextRef.current = value;
    setDraftTextState(value);
  }, []);

  useEffect(() => {
    draftTextRef.current = draftText;
  }, [draftText]);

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
      clearTaskSelection?.();
      editSessionBubbleIdRef.current = bubble.id;
      setEditingBubbleId(bubble.id);
      setDraftText(bubble.text);
      escapeRestoreTextRef.current = bubble.text;
    },
    [canEditDocument, clearTaskSelection, selectBubble, setDraftText],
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
      const bubbleId =
        hoveredBubbleIdRef?.current ?? hoveredBubbleId ?? selectedBubbleId;
      if (bubbleId == null) return;
      const selectedBubbleIds =
        selectedBubbleIdsProp ??
        (selectedBubbleId != null ? [selectedBubbleId] : []);
      const bothSelectionEmpty =
        selectedBubbleIds.length === 0 && selectedTaskIds.length === 0;
      if (
        !singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds) &&
        !(bothSelectionEmpty && bubbleId != null)
      ) {
        return;
      }
      const bubble = findBubbleForEdit(bubbleId);
      if (bubble == null) return;
      if (
        collapsedBubbleIds?.has(bubbleId) &&
        onToggleSpeechBubbleCollapsed != null
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        onToggleSpeechBubbleCollapsed(bubbleId);
        return;
      }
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
    hoveredBubbleIdRef,
    selectedBubbleId,
    selectedBubbleIdsProp,
    selectedTaskIds,
    startEdit,
    collapsedBubbleIds,
    onToggleSpeechBubbleCollapsed,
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
      if (editSessionBubbleIdRef.current !== bubbleId) {
        return;
      }
      editSessionBubbleIdRef.current = null;
      const fromTextarea = editTextareaRef.current?.value;
      if (fromTextarea != null) {
        draftTextRef.current = fromTextarea;
      }
      const trimmed = draftTextRef.current;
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
    [documentBubbles, findBubbleForEdit, onCommitBubbleText, setDraftText],
  );

  editingBubbleIdRef.current = editingBubbleId;
  commitEditRef.current = commitEdit;
  selectBubbleRef.current = selectBubble;

  useEffect(() => {
    if (editingBubbleId == null) return;
    const onPointerDown = (event: PointerEvent) => {
      const editingId = editingBubbleIdRef.current;
      if (editingId == null) return;
      const decision = speechBubbleEditPressDecision({
        eventType: "pointerdown",
        target: event.target,
        editingBubbleId: editingId,
        button: event.button,
      });
      if (decision === "keep" || decision === "ignore") return;
      event.stopImmediatePropagation();
      if (decision === "commit-and-prevent") {
        event.preventDefault();
        armCommitPointerFollowUpSuppression(event.target);
      }
      commitEditRef.current(editingId);
      selectBubbleRef.current(editingId);
    };
    const onContextMenu = (event: MouseEvent) => {
      const editingId = editingBubbleIdRef.current;
      if (editingId == null) return;
      const decision = speechBubbleEditPressDecision({
        eventType: "contextmenu",
        target: event.target,
        editingBubbleId: editingId,
      });
      if (decision !== "commit-and-prevent") return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("contextmenu", onContextMenu, true);
    };
  }, [armCommitPointerFollowUpSuppression, editingBubbleId]);

  const onEditKeyDown = useCallback(
    (bubbleId: ScheduleId, event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        const restore = escapeRestoreTextRef.current ?? "";
        editSessionBubbleIdRef.current = null;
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
    [commitEdit, setDraftText],
  );

  const cancelEdit = useCallback(() => {
    if (editingBubbleId == null) return;
    const restore = escapeRestoreTextRef.current ?? "";
    editSessionBubbleIdRef.current = null;
    setDraftText(restore);
    setEditingBubbleId(null);
  }, [editingBubbleId, setDraftText]);

  const bindTextareaPointerDown = useCallback(() => {
    escapeRestoreTextRef.current = draftTextRef.current;
  }, []);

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