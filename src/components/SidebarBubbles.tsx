import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  layoutSidebarBubblePaint,
  pointerDeltaToUnscaled,
  sidebarBubbleDisplayBox,
  visibleRowId,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import type { StickyLayout } from "../model/stickyRows";
import type { ScheduleId, SpeechBubble, VisibleRow } from "../model/types";

const BUBBLE_MIN_WIDTH = 72;
const BUBBLE_MOVE_THRESHOLD_PX = 3;
const EMPTY_BUBBLES: readonly SpeechBubble[] = [];

type SidebarBubblesProps = {
  bubbles: readonly SpeechBubble[] | undefined;
  rows: readonly VisibleRow[];
  scrollY: number;
  viewportHeight: number;
  rowHeight: number;
  sticky: StickyLayout;
  sidebarWidth: number;
  uiScale: number;
  canEditDocument: boolean;
  onCommitBubbleText: (bubbleId: ScheduleId, text: string) => void;
  onCommitBubbleMove: (
    bubbleId: ScheduleId,
    dx: number,
    dy: number,
    touchOrder: boolean,
  ) => void;
  onCommitBubbleWidth: (bubbleId: ScheduleId, width: number) => void;
  onDeleteBubble: (bubbleId: ScheduleId) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  autoEditBubbleId?: ScheduleId | null;
  onAutoEditBubbleConsumed?: () => void;
  selectedBubbleId: ScheduleId | null;
  onSelectedBubbleIdChange: (bubbleId: ScheduleId | null) => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  hoveredBubbleIdRef?: MutableRefObject<ScheduleId | null>;
  onWheel: (event: WheelEvent) => void;
  onTextEditingChange?: (editing: boolean) => void;
  onDraggingChange?: (dragging: boolean) => void;
  discardInProgressRef?: MutableRefObject<(() => void) | null>;
  skipBubbleAutoSelectIdsRef?: MutableRefObject<ReadonlySet<ScheduleId>>;
  onBubbleHeightMeasured?: (bubbleId: ScheduleId, height: number) => void;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  bubblesHidden?: boolean;
};

type DragMode =
  | {
      kind: "move";
      bubbleId: ScheduleId;
      pointerId: number;
      startX: number;
      startY: number;
      startDx: number;
      startDy: number;
      nextDx: number;
      nextDy: number;
      moved: boolean;
    }
  | {
      kind: "resize";
      bubbleId: ScheduleId;
      pointerId: number;
      startX: number;
      startWidth: number;
      nextWidth: number;
      moved: boolean;
    };

export function SidebarBubbles({
  bubbles,
  rows,
  scrollY,
  viewportHeight,
  rowHeight,
  sticky,
  sidebarWidth,
  uiScale,
  canEditDocument,
  onCommitBubbleText,
  onCommitBubbleMove,
  onCommitBubbleWidth,
  onDeleteBubble,
  onBubbleContextMenu,
  autoEditBubbleId = null,
  onAutoEditBubbleConsumed,
  selectedBubbleId,
  onSelectedBubbleIdChange,
  requestEditBubbleId = null,
  onRequestEditBubbleConsumed,
  onEditingBubbleIdChange,
  hoveredBubbleIdRef,
  onWheel,
  onTextEditingChange,
  onDraggingChange,
  discardInProgressRef,
  skipBubbleAutoSelectIdsRef,
  onBubbleHeightMeasured,
  collapsedBubbleIds = new Set(),
  onToggleSpeechBubbleCollapsed,
  bubblesHidden = false,
}: SidebarBubblesProps) {
  const [editingBubbleId, setEditingBubbleId] = useState<ScheduleId | null>(
    null,
  );
  useEffect(() => {
    onEditingBubbleIdChange?.(editingBubbleId);
  }, [editingBubbleId, onEditingBubbleIdChange]);
  const [draftText, setDraftText] = useState("");
  const escapeRestoreTextRef = useRef<string | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [hoveredBubbleId, setHoveredBubbleId] = useState<ScheduleId | null>(
    null,
  );
  useEffect(() => {
    if (hoveredBubbleIdRef != null) {
      hoveredBubbleIdRef.current = hoveredBubbleId;
    }
  }, [hoveredBubbleId, hoveredBubbleIdRef]);
  const dragRef = useRef<DragMode | null>(null);
  const [liveDxDy, setLiveDxDy] = useState<{
    id: ScheduleId;
    dx: number;
    dy: number;
  } | null>(null);
  const [liveWidth, setLiveWidth] = useState<{
    id: ScheduleId;
    width: number;
  } | null>(null);
  const heightByIdRef = useRef<Map<ScheduleId, number>>(new Map());
  const [, bumpMeasure] = useState(0);
  const onSelectedBubbleIdChangeRef = useRef(onSelectedBubbleIdChange);
  onSelectedBubbleIdChangeRef.current = onSelectedBubbleIdChange;
  const selectBubble = useCallback((bubbleId: ScheduleId | null) => {
    onSelectedBubbleIdChangeRef.current(bubbleId);
  }, []);

  const cancelInProgress = useCallback(() => {
    if (editingBubbleId != null) {
      const restore = escapeRestoreTextRef.current ?? "";
      setDraftText(restore);
      setEditingBubbleId(null);
    }
    if (dragRef.current != null) {
      dragRef.current = null;
      setLiveDxDy(null);
      setLiveWidth(null);
      onDraggingChange?.(false);
    }
  }, [editingBubbleId, onDraggingChange]);

  useEffect(() => {
    if (discardInProgressRef == null) return;
    discardInProgressRef.current = cancelInProgress;
    return () => {
      discardInProgressRef.current = null;
    };
  }, [cancelInProgress, discardInProgressRef]);

  useEffect(() => {
    onTextEditingChange?.(editingBubbleId != null);
  }, [editingBubbleId, onTextEditingChange]);

  const list = useMemo(
    () => bubbles ?? EMPTY_BUBBLES,
    [bubbles],
  );

  const paintLayouts = useMemo(() => {
    return list
      .map((bubble) => {
        const dx =
          liveDxDy?.id === bubble.id ? liveDxDy.dx : bubble.dx;
        const dy =
          liveDxDy?.id === bubble.id ? liveDxDy.dy : bubble.dy;
        const width =
          liveWidth?.id === bubble.id ? liveWidth.width : bubble.width;
        const measuredHeight =
          heightByIdRef.current.get(bubble.id) ??
          Math.max(24 * uiScale, 20 * uiScale);
        return layoutSidebarBubblePaint({
          bubble: { ...bubble, dx, dy, width },
          rows,
          scrollY,
          viewportHeight,
          rowHeight,
          hiddenIndexes: sticky.hiddenIndexes,
          stickyDraws: sticky.draws,
          sidebarWidth,
          scale: uiScale,
          measuredHeight,
        });
      })
      .filter((item): item is NonNullable<typeof item> => item != null);
  }, [
    list,
    liveDxDy,
    liveWidth,
    rowHeight,
    rows,
    scrollY,
    sidebarWidth,
    sticky.draws,
    sticky.hiddenIndexes,
    uiScale,
    viewportHeight,
  ]);

  const remeasureBubble = useCallback((id: ScheduleId, height: number) => {
    const prev = heightByIdRef.current.get(id);
    if (prev === height) return;
    heightByIdRef.current.set(id, height);
    onBubbleHeightMeasured?.(id, height);
    bumpMeasure((value) => value + 1);
  }, [onBubbleHeightMeasured]);

  const applyDragPointerMove = useCallback(
    (clientX: number, clientY: number, pointerId: number) => {
      const drag = dragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      if (drag.kind === "move") {
        const deltaX = clientX - drag.startX;
        const deltaY = clientY - drag.startY;
        if (
          !drag.moved &&
          Math.hypot(deltaX, deltaY) >= BUBBLE_MOVE_THRESHOLD_PX
        ) {
          drag.moved = true;
        }
        const nextDx =
          drag.startDx + pointerDeltaToUnscaled(deltaX, uiScale);
        const nextDy =
          drag.startDy + pointerDeltaToUnscaled(deltaY, uiScale);
        drag.nextDx = nextDx;
        drag.nextDy = nextDy;
        if (drag.moved) {
          setLiveDxDy({ id: drag.bubbleId, dx: nextDx, dy: nextDy });
        }
        return;
      }
      const delta = pointerDeltaToUnscaled(clientX - drag.startX, uiScale);
      if (Math.abs(delta) >= 1 / uiScale) drag.moved = true;
      const nextWidth = Math.max(BUBBLE_MIN_WIDTH, drag.startWidth + delta);
      drag.nextWidth = nextWidth;
      setLiveWidth({ id: drag.bubbleId, width: nextWidth });
    },
    [uiScale],
  );

  const finishDrag = useCallback((pointerId?: number) => {
      const drag = dragRef.current;
      if (drag == null) return;
      if (pointerId != null && drag.pointerId !== pointerId) return;
      dragRef.current = null;
      onDraggingChange?.(false);
      if (drag.kind === "move") {
        const bubble = list.find((item) => item.id === drag.bubbleId);
        if (bubble == null) {
          setLiveDxDy(null);
          return;
        }
        const touchOrder =
          drag.moved || list[list.length - 1]?.id !== bubble.id;
        if (drag.moved) {
          onCommitBubbleMove(
            bubble.id,
            drag.nextDx,
            drag.nextDy,
            touchOrder,
          );
        } else if (touchOrder) {
          onCommitBubbleMove(bubble.id, bubble.dx, bubble.dy, true);
        }
        setLiveDxDy(null);
        return;
      }
      const bubble = list.find((item) => item.id === drag.bubbleId);
      if (bubble != null && drag.moved) {
        onCommitBubbleWidth(
          bubble.id,
          Math.max(BUBBLE_MIN_WIDTH, drag.nextWidth),
        );
      }
      setLiveWidth(null);
    },
    [list, onCommitBubbleMove, onCommitBubbleWidth, onDraggingChange],
  );

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      applyDragPointerMove(event.clientX, event.clientY, event.pointerId);
    };
    const onMouseMove = (event: MouseEvent) => {
      const drag = dragRef.current;
      if (drag == null || event.buttons === 0) return;
      applyDragPointerMove(event.clientX, event.clientY, drag.pointerId);
    };
    const onPointerUp = (event: PointerEvent) => {
      finishDrag(event.pointerId);
    };
    const onMouseUp = () => {
      finishDrag();
    };
    const onPointerCancel = (event: PointerEvent) => {
      finishDrag(event.pointerId);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("pointercancel", onPointerCancel);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("pointercancel", onPointerCancel);
    };
  }, [applyDragPointerMove, finishDrag]);

  useEffect(() => {
    if (selectedBubbleId == null || editingBubbleId != null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace") return;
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
      event.preventDefault();
      event.stopImmediatePropagation();
      onDeleteBubble(selectedBubbleId);
      selectBubble(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [editingBubbleId, onDeleteBubble, selectBubble, selectedBubbleId]);

  useEffect(() => {
    if (selectedBubbleId == null) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".sidebar-bubble")) return;
      selectBubble(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [selectBubble, selectedBubbleId]);

  useEffect(() => {
    if (selectedBubbleId == null) return;
    if (!list.some((bubble) => bubble.id === selectedBubbleId)) {
      selectBubble(null);
    }
  }, [list, selectBubble, selectedBubbleId]);

  useEffect(() => {
    if (editingBubbleId == null) return;
    if (!list.some((bubble) => bubble.id === editingBubbleId)) {
      setEditingBubbleId(null);
    }
  }, [editingBubbleId, list]);

  const rowIdsKey = useMemo(
    () => rows.map((row) => visibleRowId(row)).join("\0"),
    [rows],
  );
  const prevRowIdsKeyRef = useRef<string | null>(null);
  const prevBubbleIdsRef = useRef<ReadonlySet<ScheduleId>>(new Set());
  useEffect(() => {
    const currentIds = new Set(list.map((bubble) => bubble.id));
    const prevIds = prevBubbleIdsRef.current;
    const added = list
      .map((bubble) => bubble.id)
      .filter((id) => !prevIds.has(id));
    const removed = [...prevIds].filter((id) => !currentIds.has(id));

    const skipBefore = skipBubbleAutoSelectIdsRef?.current;
    const rowKeysUnchanged =
      rows.length > 0 && prevRowIdsKeyRef.current === rowIdsKey;
    const shouldAutoSelect =
      rowKeysUnchanged &&
      added.length === 1 &&
      removed.length === 0 &&
      !skipBefore?.has(added[0]!);

    if (skipBubbleAutoSelectIdsRef) {
      const next = new Set(skipBefore ?? []);
      let changed = false;
      for (const id of added) {
        if (next.delete(id)) changed = true;
      }
      for (const id of skipBefore ?? []) {
        if (!currentIds.has(id) && next.delete(id)) changed = true;
      }
      if (changed) skipBubbleAutoSelectIdsRef.current = next;
    }

    if (prevRowIdsKeyRef.current !== rowIdsKey) {
      prevRowIdsKeyRef.current = rowIdsKey;
    }
    prevBubbleIdsRef.current = currentIds;

    if (shouldAutoSelect) {
      selectBubble(added[0]!);
    }
  }, [list, rowIdsKey, rows.length, selectBubble, skipBubbleAutoSelectIdsRef]);

  const beginMove = (
    bubble: SpeechBubble,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (collapsedBubbleIds.has(bubble.id)) return;
    if (!canEditDocument || editingBubbleId != null) return;
    if (event.button !== 0) return;
    event.stopPropagation();
    selectBubble(bubble.id);
    const startDx =
      liveDxDy?.id === bubble.id ? liveDxDy.dx : bubble.dx;
    const startDy =
      liveDxDy?.id === bubble.id ? liveDxDy.dy : bubble.dy;
    dragRef.current = {
      kind: "move",
      bubbleId: bubble.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startDx,
      startDy,
      nextDx: startDx,
      nextDy: startDy,
      moved: false,
    };
    onDraggingChange?.(true);
    if ("setPointerCapture" in event.currentTarget) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const beginResizeFromMouse = (
    bubble: SpeechBubble,
    event: React.MouseEvent<HTMLElement>,
  ) => {
    if (collapsedBubbleIds.has(bubble.id)) return;
    if (!canEditDocument || editingBubbleId != null) return;
    if (event.button !== 0) return;
    event.stopPropagation();
    selectBubble(bubble.id);
    const startWidth =
      liveWidth?.id === bubble.id ? liveWidth.width : bubble.width;
    dragRef.current = {
      kind: "resize",
      bubbleId: bubble.id,
      pointerId: 1,
      startX: event.clientX,
      startWidth,
      nextWidth: startWidth,
      moved: false,
    };
    onDraggingChange?.(true);
  };

  const beginResize = (
    bubble: SpeechBubble,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (collapsedBubbleIds.has(bubble.id)) return;
    if (!canEditDocument || editingBubbleId != null) return;
    if (event.button !== 0) return;
    event.stopPropagation();
    selectBubble(bubble.id);
    const startWidth =
      liveWidth?.id === bubble.id ? liveWidth.width : bubble.width;
    dragRef.current = {
      kind: "resize",
      bubbleId: bubble.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth,
      nextWidth: startWidth,
      moved: false,
    };
    onDraggingChange?.(true);
    if ("setPointerCapture" in event.currentTarget) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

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
    if (editingBubbleId != null || !canEditDocument) return;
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
      const bubbleId = hoveredBubbleId ?? selectedBubbleId;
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
    hoveredBubbleId,
    list,
    selectedBubbleId,
    startEdit,
  ]);

  useEffect(() => {
    if (autoEditBubbleId == null || !canEditDocument) return;
    const bubble = list.find((item) => item.id === autoEditBubbleId);
    if (bubble == null) return;
    startEdit(bubble);
    onAutoEditBubbleConsumed?.();
  }, [
    autoEditBubbleId,
    canEditDocument,
    list,
    onAutoEditBubbleConsumed,
    startEdit,
  ]);

  useEffect(() => {
    if (requestEditBubbleId == null || !canEditDocument) return;
    if (editingBubbleId != null) return;
    const bubble = list.find((item) => item.id === requestEditBubbleId);
    if (bubble == null) {
      onRequestEditBubbleConsumed?.();
      return;
    }
    startEdit(bubble);
    onRequestEditBubbleConsumed?.();
  }, [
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

  const commitEdit = (bubbleId: ScheduleId) => {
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
  };

  const onEditKeyDown = (
    bubbleId: ScheduleId,
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) => {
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
    if (
      native.isComposing ||
      native.keyCode === 229
    ) {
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
  };

  const stopToggleBubbleEvent = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
  };

  const collapseBubbleFromToggle = (bubbleId: ScheduleId) => {
    onToggleSpeechBubbleCollapsed?.(bubbleId);
  };

  if (bubblesHidden || list.length === 0) return null;

  return (
    <div
      className="sidebar-bubbles-overlay"
      onWheel={(event) => onWheel(event.nativeEvent)}
    >
      <svg className="sidebar-bubbles-tails" aria-hidden>
        {paintLayouts.map((layout) => {
          if (collapsedBubbleIds.has(layout.bubble.id)) return null;
          return (
            <line
              key={`tail-${layout.bubble.id}`}
              x1={layout.anchorPoint.x}
              y1={layout.anchorPoint.y}
              x2={layout.tailEnd.x}
              y2={layout.tailEnd.y}
              className="sidebar-bubble-tail"
            />
          );
        })}
      </svg>
      {paintLayouts.map((layout) => {
        const bubble = layout.bubble;
        const collapsed = collapsedBubbleIds.has(bubble.id);
        const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
        const editing = editingBubbleId === bubble.id;
        const selected = selectedBubbleId === bubble.id;
        if (collapsed) {
          return (
            <button
              key={bubble.id}
              type="button"
              data-bubble-id={bubble.id}
              title={bubble.text}
              tabIndex={-1}
              className={`sidebar-bubble-toggle sidebar-bubble-collapsed-marker${
                selected ? " selected" : ""
              }`}
              style={{
                left: displayBox.left,
                top: displayBox.top,
                width: displayBox.width,
                height: displayBox.height,
                ...speechBubbleChromeStyle(bubble),
              }}
              aria-expanded={false}
              aria-label="吹き出しを展開"
              onPointerDown={stopToggleBubbleEvent}
              onClick={(event) => {
                stopToggleBubbleEvent(event);
                collapseBubbleFromToggle(bubble.id);
              }}
              onDoubleClick={stopToggleBubbleEvent}
              onPointerEnter={() => setHoveredBubbleId(bubble.id)}
              onPointerLeave={() => {
                setHoveredBubbleId((current) =>
                  current === bubble.id ? null : current,
                );
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
                selectBubble(bubble.id);
                onBubbleContextMenu(bubble.id, event.clientX, event.clientY);
              }}
            >
              +
            </button>
          );
        }
        const chrome = speechBubbleChromeStyle(bubble);
        const textTypography = speechBubbleTextTypography(bubble, uiScale);
        const shellStyle = {
          ...(chrome.color != null ? { color: chrome.color } : {}),
          fontSize: textTypography.fontSize,
          fontWeight: textTypography.fontWeight,
          lineHeight: textTypography.lineHeight,
        };
        const bodyFillStyle =
          chrome.backgroundColor != null
            ? { backgroundColor: chrome.backgroundColor }
            : undefined;
        return (
          <div
            key={bubble.id}
            data-bubble-id={bubble.id}
            className={`sidebar-bubble${selected ? " selected" : ""}${
              chrome.backgroundColor != null ? " sidebar-bubble--custom-fill" : ""
            }`}
            style={{
              left: displayBox.left,
              top: displayBox.top,
              width: displayBox.width,
              ...shellStyle,
            }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              selectBubble(bubble.id);
            }}
            onDoubleClick={(event) => {
              event.stopPropagation();
              startEdit(bubble);
            }}
            onPointerEnter={() => setHoveredBubbleId(bubble.id)}
            onPointerLeave={() => {
              setHoveredBubbleId((current) =>
                current === bubble.id ? null : current,
              );
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
              selectBubble(bubble.id);
              onBubbleContextMenu(bubble.id, event.clientX, event.clientY);
            }}
          >
            {editing ? (
              <textarea
                ref={editTextareaRef}
                className="sidebar-bubble-textarea"
                value={draftText}
                autoFocus
                rows={1}
                style={{ ...shellStyle, ...bodyFillStyle }}
                onChange={(event) => setDraftText(event.target.value)}
                onBlur={() => commitEdit(bubble.id)}
                onKeyDown={(event) => onEditKeyDown(bubble.id, event)}
                onKeyUp={(event) => event.stopPropagation()}
                onPointerDown={(event) => {
                  escapeRestoreTextRef.current = draftText;
                  event.stopPropagation();
                }}
              />
            ) : (
              <BubbleBody
                text={bubble.text}
                uiScale={uiScale}
                width={layout.box.width}
                style={bodyFillStyle}
                textStyle={{
                  fontSize: textTypography.fontSize,
                  fontWeight: textTypography.fontWeight,
                  lineHeight: textTypography.lineHeight,
                }}
                onMeasure={(height) => remeasureBubble(bubble.id, height)}
                onPointerDown={(event) => beginMove(bubble, event)}
              />
            )}
            {editing ? null : (
              <button
                type="button"
                className="sidebar-bubble-toggle"
                tabIndex={-1}
                aria-expanded
                aria-label="吹き出しを畳む"
                onPointerDown={stopToggleBubbleEvent}
                onClick={(event) => {
                  stopToggleBubbleEvent(event);
                  collapseBubbleFromToggle(bubble.id);
                }}
              >
                {"\u2212"}
              </button>
            )}
            {canEditDocument ? (
              <div
                className="sidebar-bubble-resize-handle"
                aria-hidden
                onPointerDown={(event) => beginResize(bubble, event)}
                onMouseDown={(event) => beginResizeFromMouse(bubble, event)}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function BubbleBody({
  text,
  uiScale,
  width,
  style,
  textStyle,
  onMeasure,
  onPointerDown,
}: {
  text: string;
  uiScale: number;
  width: number;
  style?: CSSProperties;
  textStyle?: CSSProperties;
  onMeasure: (height: number) => void;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el == null) return;
    onMeasure(el.offsetHeight);
  }, [onMeasure, text, uiScale, width, textStyle]);

  return (
    <div
      ref={ref}
      className="sidebar-bubble-body"
      style={{ ...textStyle, ...style }}
      aria-hidden
      onPointerDown={onPointerDown}
    >
      {text}
    </div>
  );
}