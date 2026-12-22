import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import { SpeechBubbleBox, SpeechBubbleText } from "./SpeechBubbleBox";
import { SpeechBubbleTails } from "./SpeechBubbleTails";
import {
  chartRetargetAnchorPointForCandidate,
  chartRetargetCommitFromCandidate,
  resolveSidebarRetargetSnapHighlight,
  sidebarRetargetPreviewAnchorWithBars,
  type BubbleSnapAnchor,
  type SidebarRetargetSnapHighlight,
} from "../model/chartBubbleRetarget";
import {
  bubbleRetargetCandidatesNearExpandedBubbles,
  layoutVisibleSidebarBubblePaints,
  sidebarBubbleDisplayBox,
  sidebarBubbleLayoutEnvForVisibleRows,
  speechBubbleDxDyPreservingBoxScreenPosition,
  visibleRowId,
  visibleRowRetargetCandidates,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import {
  speechBubbleBorderPx,
  type SpeechBubbleBorderWidthLevel,
} from "../model/speechBubbleBorderWidth";
import type { StickyLayout } from "../../../model/stickyRows";
import { useSpeechBubblePointer } from "../hooks/useSpeechBubblePointer";
import { useSpeechBubbleSelectionGesture } from "../hooks/useSpeechBubbleSelectionGesture";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
} from "../model/speechBubbleSelection";
import {
  captureSpeechBubbleSelectionAtPress,
  restoreSpeechBubbleSelectionOnDragEscape,
  type SpeechBubbleDragEscapeCancelSnapshot,
  type SpeechBubbleDragEscapeSnapshot,
  type SpeechBubbleSelectionAtPress,
} from "../hooks/useSpeechBubbleDragEscape";
import {
  isSpeechBubbleDragInteractionLocked,
  refreshSpeechBubbleDragInteractionLock,
  speechBubbleDragInteractionLockBubbleId,
} from "../hooks/useSpeechBubbleDragInteractionLock";
import { useSpeechBubbleBoxInteraction } from "../hooks/useSpeechBubbleBoxInteraction";
import { useSpeechBubbleTextEdit } from "../hooks/useSpeechBubbleTextEdit";
import { speechBubblePointerDownDecision } from "../model/speechBubblePointerDown";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import type { BubbleBorderWidth } from "../../../model/viewPreferences";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
  VisibleRow,
} from "../../../model/types";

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
  onCommitBubbleRetarget: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onCommitBubbleWidth: (
    bubbleId: ScheduleId,
    width: number,
    dx?: number,
  ) => void;
  onDeleteBubble: (bubbleId: ScheduleId) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  autoEditBubbleId?: ScheduleId | null;
  onAutoEditBubbleConsumed?: () => void;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  setSelectedBubbleIds?: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection?: () => void;
  restoreTaskSelection?: (ids: readonly ScheduleId[]) => void;
  commandKey?: boolean;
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
  linkMode?: boolean;
  chartBarRetargetCandidates?: readonly BubbleSnapAnchor[];
  rowRetargetCandidates: ReturnType<typeof visibleRowRetargetCandidates>;
  onSidebarChartBarRetargetChange?: (state: {
    active: boolean;
    highlight: BubbleSnapAnchor | null;
  }) => void;
  bubbleBorderWidth?: BubbleBorderWidth;
};

type RetargetDrag = {
  kind: "retarget";
  bubbleId: ScheduleId;
  pointerId: number;
  boxLeft: number;
  boxTop: number;
  rowCandidates: ReturnType<typeof visibleRowRetargetCandidates>;
  highlight: SidebarRetargetSnapHighlight | null;
  wasSelectedAtDown: boolean;
  selectionAtPress: SpeechBubbleSelectionAtPress;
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
  onCommitBubbleRetarget,
  onCommitBubbleWidth,
  onDeleteBubble,
  onBubbleContextMenu,
  autoEditBubbleId = null,
  onAutoEditBubbleConsumed,
  selectedBubbleId,
  selectedBubbleIds: selectedBubbleIdsProp,
  selectedTaskIds = [],
  setSelectedBubbleIds: setSelectedBubbleIdsProp,
  clearTaskSelection = () => undefined,
  restoreTaskSelection = () => undefined,
  commandKey = false,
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
  linkMode = false,
  chartBarRetargetCandidates = [],
  rowRetargetCandidates,
  onSidebarChartBarRetargetChange,
  bubbleBorderWidth = "standard",
}: SidebarBubblesProps) {
  const borderPx = useMemo(
    () =>
      speechBubbleBorderPx(
        bubbleBorderWidth as SpeechBubbleBorderWidthLevel,
        uiScale,
      ),
    [bubbleBorderWidth, uiScale],
  );
  const [hoveredBubbleId, setHoveredBubbleId] = useState<ScheduleId | null>(
    null,
  );
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<RetargetDrag | null>(null);
  const paintLayoutsRef = useRef<SidebarBubblePaintLayout[]>([]);
  const [retargetHighlight, setRetargetHighlight] =
    useState<SidebarRetargetSnapHighlight | null>(null);
  const [retargetBubbleCandidates, setRetargetBubbleCandidates] = useState<
    BubbleSnapAnchor[]
  >([]);
  const [retargetActive, setRetargetActive] = useState(false);
  const [retargetPreviewEnd, setRetargetPreviewEnd] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const heightByIdRef = useRef<Map<ScheduleId, number>>(new Map());
  const [, bumpMeasure] = useState(0);
  const onSelectedBubbleIdChangeRef = useRef(onSelectedBubbleIdChange);
  onSelectedBubbleIdChangeRef.current = onSelectedBubbleIdChange;
  const selectBubble = useCallback((bubbleId: ScheduleId | null) => {
    onSelectedBubbleIdChangeRef.current(bubbleId);
  }, []);
  const selectedBubbleIds = useMemo(
    () =>
      selectedBubbleIdsProp ??
      (selectedBubbleId != null ? [selectedBubbleId] : []),
    [selectedBubbleId, selectedBubbleIdsProp],
  );
  const setSelectedBubbleIds = useCallback(
    (ids: ScheduleId[]) => {
      if (setSelectedBubbleIdsProp != null) {
        setSelectedBubbleIdsProp(ids);
        return;
      }
      onSelectedBubbleIdChangeRef.current(ids.length === 1 ? ids[0]! : null);
    },
    [setSelectedBubbleIdsProp],
  );
  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode,
    selectedBubbleIds,
    selectedTaskIds,
    commandKey,
    setSelectedBubbleIds,
    clearTaskSelection,
  });
  const pendingRetargetRef = useRef<{
    bubble: SpeechBubble;
    layout: SidebarBubblePaintLayout;
    collapsed: boolean;
    pointerId: number;
    wasSelectedAtDown: boolean;
    selectionAtPress: SpeechBubbleSelectionAtPress;
  } | null>(null);

  const textEditCancelRef = useRef<(() => void) | null>(null);
  const paintLayoutMapRef = useRef(
    new Map<ScheduleId, SidebarBubblePaintLayout>(),
  );
  const clearInProgressBoxDragRef = useRef<(() => void) | null>(null);

  const list = useMemo(
    () => bubbles ?? EMPTY_BUBBLES,
    [bubbles],
  );

  const bubbleLayoutEnv = useMemo(
    () =>
      sidebarBubbleLayoutEnvForVisibleRows(rows, {
        collapsedBubbleIds,
        bubblesHidden,
        scrollY,
        viewportHeight,
        rowHeight,
        hiddenIndexes: sticky.hiddenIndexes,
        stickyDraws: sticky.draws,
        sidebarWidth,
        scale: uiScale,
        measuredHeightFor: (bubble) =>
          heightByIdRef.current.get(bubble.id) ??
          Math.max(24 * uiScale, 20 * uiScale),
      }),
    [
      bubblesHidden,
      collapsedBubbleIds,
      rowHeight,
      rows,
      scrollY,
      sidebarWidth,
      sticky.draws,
      sticky.hiddenIndexes,
      uiScale,
      viewportHeight,
    ],
  );

  const findBubbleForEdit = useCallback(
    (bubbleId: ScheduleId) =>
      paintLayoutsRef.current.find((layout) => layout.bubble.id === bubbleId)
        ?.bubble,
    [],
  );

  const textEdit = useSpeechBubbleTextEdit({
    canEditDocument,
    documentBubbles: bubbles,
    findBubbleForEdit,
    onCommitBubbleText,
    selectBubble,
    selectedBubbleId,
    hoveredBubbleId,
    hoveredBubbleIdRef,
    autoEditBubbleId,
    onAutoEditBubbleConsumed,
    requestEditBubbleId,
    onRequestEditBubbleConsumed,
    onEditingBubbleIdChange,
    onTextEditingChange,
    enableEnterShortcut: true,
    collapsedBubbleIds,
    onToggleSpeechBubbleCollapsed,
    selectedBubbleIds,
    selectedTaskIds,
    clearTaskSelection,
  });

  useEffect(() => {
    textEditCancelRef.current = textEdit.cancelEdit;
  }, [textEdit.cancelEdit]);

  const { editingBubbleId, startEdit } = textEdit;

  const clearRetargetLiveState = useCallback(() => {
    setRetargetHighlight(null);
    setRetargetBubbleCandidates([]);
    setRetargetActive(false);
    setRetargetPreviewEnd(null);
  }, []);

  const clearRetargetDragLiveState = useCallback(() => {
    clearRetargetLiveState();
    onDraggingChange?.(false);
  }, [clearRetargetLiveState, onDraggingChange]);

  const cancelRetargetDragEscape = useCallback(
    (snapshot: SpeechBubbleDragEscapeCancelSnapshot) => {
      if (snapshot.kind !== "retarget") return;
      noteSpeechBubblePointerGesture(
        "cancel",
        { pointerId: snapshot.pointerId },
        snapshot.bubbleId,
        null,
      );
      pendingRetargetRef.current = null;
      dragRef.current = null;
      flushSync(() => {
        clearRetargetDragLiveState();
        restoreSpeechBubbleSelectionOnDragEscape(
          snapshot.selectionAtPress,
          setSelectedBubbleIds,
          restoreTaskSelection,
        );
      });
    },
    [
      clearRetargetDragLiveState,
      restoreTaskSelection,
      setSelectedBubbleIds,
    ],
  );

  const getAdditionalDragEscapeSnapshot =
    useCallback((): SpeechBubbleDragEscapeSnapshot => {
      const drag = dragRef.current;
      if (drag != null) {
        return {
          kind: "retarget" as const,
          bubbleId: drag.bubbleId,
          pointerId: drag.pointerId,
          retargetActive,
          selectionAtPress: drag.selectionAtPress,
        };
      }
      const pending = pendingRetargetRef.current;
      if (pending != null) {
        return { kind: "press" as const, pointerId: pending.pointerId };
      }
      return null;
    }, [retargetActive]);

  const pointerPositionInOverlay = useCallback(
    (clientX: number, clientY: number) => {
      const overlay = overlayRef.current;
      if (overlay == null) return { x: clientX, y: clientY };
      const rect = overlay.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    },
    [],
  );

  const beginRetargetRef = useRef<
    (
      bubble: SpeechBubble,
      layout: SidebarBubblePaintLayout,
      collapsed: boolean,
      event: ReactPointerEvent<Element>,
      selectionAtPress: SpeechBubbleSelectionAtPress,
      wasSelectedAtDown: boolean,
    ) => void
  >(() => undefined);

  const finishRetargetDrag = useCallback(
    (pointerId?: number) => {
      const drag = dragRef.current;
      if (drag == null) return;
      if (pointerId != null && drag.pointerId !== pointerId) return;
      noteSpeechBubblePointerGesture(
        "drag-end",
        { pointerId: drag.pointerId },
        drag.bubbleId,
        null,
      );
      dragRef.current = null;
      onDraggingChange?.(false);
      refreshSpeechBubbleDragInteractionLock();
      setRetargetHighlight(null);
      setRetargetBubbleCandidates([]);
      setRetargetActive(false);
      setRetargetPreviewEnd(null);
      const bubble = list.find((item) => item.id === drag.bubbleId);
      if (bubble == null) return;
      const snap = drag.highlight;
      if (snap == null) return;
      const commit = chartRetargetCommitFromCandidate(snap);
      const paintLayoutMap = paintLayoutMapRef.current;
      const newAnchor = chartBarRetargetCandidates.some(
        (item) => item.key === snap.key,
      )
        ? { x: snap.x, y: snap.y }
        : chartRetargetAnchorPointForCandidate(
            snap,
            paintLayoutMap,
            0,
            rowRetargetCandidates,
          );
      if (newAnchor == null) return;
      const { dx, dy } = speechBubbleDxDyPreservingBoxScreenPosition({
        boxLeft: drag.boxLeft,
        boxTop: drag.boxTop,
        newAnchorPoint: newAnchor,
        scale: uiScale,
      });
      onCommitBubbleRetarget(
        bubble.id,
        commit.target,
        commit.attach,
        dx,
        dy,
      );
    },
    [
      chartBarRetargetCandidates,
      list,
      onCommitBubbleRetarget,
      onDraggingChange,
      rowRetargetCandidates,
      uiScale,
    ],
  );

  const cancelRetargetWithoutCommit = useCallback(
    (pointerId: number) => {
      if (pendingRetargetRef.current?.pointerId === pointerId) {
        pendingRetargetRef.current = null;
      }
      const drag = dragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      dragRef.current = null;
      flushSync(() => {
        clearRetargetDragLiveState();
      });
    },
    [clearRetargetDragLiveState],
  );

  const onRetargetPointerMoveExtra = useCallback(
    (
      clientX: number,
      clientY: number,
      pointerId: number,
      _shiftKey: boolean,
      _ctrlKey: boolean,
      _metaKey: boolean,
      _buttons: number,
      selectedOnMove: boolean,
    ) => {
      const pendingRetarget = pendingRetargetRef.current;
      if (
        selectedOnMove &&
        pendingRetarget != null &&
        pendingRetarget.pointerId === pointerId &&
        dragRef.current == null
      ) {
        pendingRetargetRef.current = null;
        const captureTarget = document.querySelector(
          `.sidebar-bubble-tail-hit[data-bubble-id="${pendingRetarget.bubble.id}"]`,
        );
        const pseudoEvent = {
          button: 0,
          pointerId,
          clientX,
          clientY,
          preventDefault: () => undefined,
          stopPropagation: () => undefined,
          currentTarget: captureTarget ?? document.body,
          setPointerCapture: () => undefined,
        } as unknown as ReactPointerEvent<Element>;
        beginRetargetRef.current(
          pendingRetarget.bubble,
          pendingRetarget.layout,
          pendingRetarget.collapsed,
          pseudoEvent,
          pendingRetarget.selectionAtPress,
          pendingRetarget.wasSelectedAtDown,
        );
      }
      const drag = dragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      const pointer = pointerPositionInOverlay(clientX, clientY);
      const paintLayoutMap = paintLayoutMapRef.current;
      const bubbleNear = bubbleRetargetCandidatesNearExpandedBubbles(
        pointer,
        paintLayoutMap,
        collapsedBubbleIds,
        drag.bubbleId,
        uiScale,
      );
      const draggingBubble = list.find((item) => item.id === drag.bubbleId);
      if (draggingBubble == null) return;
      const snap = resolveSidebarRetargetSnapHighlight(
        pointer,
        drag.rowCandidates,
        bubbleNear,
        chartBarRetargetCandidates,
        draggingBubble,
        list,
        uiScale,
      );
      drag.highlight = snap;
      setRetargetHighlight(snap);
      setRetargetPreviewEnd(
        sidebarRetargetPreviewAnchorWithBars(
          pointer,
          drag.rowCandidates,
          bubbleNear,
          chartBarRetargetCandidates,
          draggingBubble,
          uiScale,
        ),
      );
      setRetargetBubbleCandidates(bubbleNear);
    },
    [
      chartBarRetargetCandidates,
      collapsedBubbleIds,
      list,
      pointerPositionInOverlay,
      uiScale,
    ],
  );

  const clearPendingForPointer = useCallback((pointerId: number) => {
    if (pendingRetargetRef.current?.pointerId === pointerId) {
      pendingRetargetRef.current = null;
    }
  }, []);

  const {
    liveDxDy,
    liveWidth,
    beginMove,
    beginResizeHit,
    captureRegionFromTarget,
    clearInProgressBoxDrag,
  } = useSpeechBubbleBoxInteraction({
    allowMove: true,
    allowResize: true,
    list,
    uiScale,
    selectedBubbleIds,
    selectedTaskIds,
    setSelectedBubbleIds,
    restoreTaskSelection,
    selectionGesture,
    canEditDocument,
    linkMode,
    effectiveEditingId: editingBubbleId,
    collapsedBubbleIds,
    onCommitSpeechBubbleMove: onCommitBubbleMove,
    onCommitSpeechBubbleWidth: onCommitBubbleWidth,
    onSpeechBubbleDraggingChange: onDraggingChange,
    listenMouseFallback: true,
    refreshLockOnFinish: true,
    getAdditionalDragEscapeSnapshot,
    onCancelAdditionalDragEscape: cancelRetargetDragEscape,
    onPointerMoveExtra: onRetargetPointerMoveExtra,
    onPointerUpExtra: (pointerId) => {
      clearPendingForPointer(pointerId);
      finishRetargetDrag(pointerId);
    },
    onPointerUpExtraMouse: () => {
      finishRetargetDrag();
    },
    onPointerCancelExtra: cancelRetargetWithoutCommit,
    mouseFallbackPointerId: () => dragRef.current?.pointerId ?? null,
  });

  clearInProgressBoxDragRef.current = clearInProgressBoxDrag;

  const paintLayoutMap = useMemo(() => {
    const adjusted = list.map((bubble) => ({
      ...bubble,
      dx: liveDxDy?.id === bubble.id ? liveDxDy.dx : bubble.dx,
      dy: liveDxDy?.id === bubble.id ? liveDxDy.dy : bubble.dy,
      width: liveWidth?.id === bubble.id ? liveWidth.width : bubble.width,
    }));
    return layoutVisibleSidebarBubblePaints(adjusted, bubbleLayoutEnv);
  }, [bubbleLayoutEnv, list, liveDxDy, liveWidth]);

  const paintLayouts = useMemo(
    () => [...paintLayoutMap.values()],
    [paintLayoutMap],
  );

  paintLayoutsRef.current = paintLayouts;
  paintLayoutMapRef.current = paintLayoutMap;

  const cancelInProgress = useCallback(() => {
    textEditCancelRef.current?.();
    clearInProgressBoxDragRef.current?.();
    if (dragRef.current != null) {
      dragRef.current = null;
      clearRetargetLiveState();
      onDraggingChange?.(false);
    }
  }, [clearRetargetLiveState, onDraggingChange]);

  useEffect(() => {
    if (discardInProgressRef == null) return;
    discardInProgressRef.current = cancelInProgress;
    return () => {
      discardInProgressRef.current = null;
    };
  }, [cancelInProgress, discardInProgressRef]);

  const setHoveredBubbleIdUnlessLocked = useCallback(
    (bubbleId: ScheduleId) => {
      if (
        isSpeechBubbleDragInteractionLocked() &&
        bubbleId !== speechBubbleDragInteractionLockBubbleId()
      ) {
        return;
      }
      setHoveredBubbleId(bubbleId);
      if (hoveredBubbleIdRef != null) {
        hoveredBubbleIdRef.current = bubbleId;
      }
    },
    [hoveredBubbleIdRef],
  );

  const clearHoveredBubbleIdOnLeave = useCallback(
    (bubbleId: ScheduleId) => {
      setHoveredBubbleId((current) => {
        if (current !== bubbleId) return current;
        if (
          hoveredBubbleIdRef != null &&
          hoveredBubbleIdRef.current === bubbleId
        ) {
          hoveredBubbleIdRef.current = null;
        }
        return null;
      });
    },
    [hoveredBubbleIdRef],
  );

  const remeasureBubble = useCallback((id: ScheduleId, height: number) => {
    const prev = heightByIdRef.current.get(id);
    if (prev === height) return;
    heightByIdRef.current.set(id, height);
    onBubbleHeightMeasured?.(id, height);
    bumpMeasure((value) => value + 1);
  }, [onBubbleHeightMeasured]);

  useEffect(() => {
    const barHighlight =
      retargetHighlight != null &&
      chartBarRetargetCandidates.some((item) => item.key === retargetHighlight.key)
        ? retargetHighlight
        : null;
    onSidebarChartBarRetargetChange?.({
      active: retargetActive,
      highlight: barHighlight,
    });
  }, [
    chartBarRetargetCandidates,
    onSidebarChartBarRetargetChange,
    retargetActive,
    retargetHighlight,
  ]);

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

  const clearBubbleSelection = useCallback(() => {
    selectBubble(null);
  }, [selectBubble]);
  useSpeechBubblePointer({
    hasBubbleSelection: selectedBubbleIds.length > 0,
    clearSelection: clearBubbleSelection,
  });

  useEffect(() => {
    if (selectedBubbleId == null) return;
    if (!list.some((bubble) => bubble.id === selectedBubbleId)) {
      selectBubble(null);
    }
  }, [list, selectBubble, selectedBubbleId]);

  useEffect(() => {
    if (editingBubbleId == null) return;
    if (findBubbleForEdit(editingBubbleId) == null) {
      textEdit.cancelEdit();
    }
  }, [editingBubbleId, findBubbleForEdit, textEdit]);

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

  const beginRetarget = (
    bubble: SpeechBubble,
    layout: SidebarBubblePaintLayout,
    collapsed: boolean,
    event: ReactPointerEvent<Element>,
    selectionAtPress: SpeechBubbleSelectionAtPress,
    wasSelectedAtDown: boolean,
  ) => {
    if (!canEditDocument || editingBubbleId != null || linkMode) return;
    if (event.button !== 0) return;
    event.preventDefault();
    window.getSelection()?.removeAllRanges();
    event.stopPropagation();
    const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
    const pointer = pointerPositionInOverlay(event.clientX, event.clientY);
    const bubbleNear = bubbleRetargetCandidatesNearExpandedBubbles(
      pointer,
      paintLayoutMap,
      collapsedBubbleIds,
      bubble.id,
      uiScale,
    );
    const initialSnap = resolveSidebarRetargetSnapHighlight(
      pointer,
      rowRetargetCandidates,
      bubbleNear,
      chartBarRetargetCandidates,
      bubble,
      list,
      uiScale,
    );
    dragRef.current = {
      kind: "retarget",
      bubbleId: bubble.id,
      pointerId: event.pointerId,
      boxLeft: displayBox.left,
      boxTop: displayBox.top,
      rowCandidates: rowRetargetCandidates,
      highlight: initialSnap,
      wasSelectedAtDown,
      selectionAtPress,
    };
    noteSpeechBubblePointerGesture(
      "drag-start",
      event,
      bubble.id,
      "tail",
    );
    setRetargetActive(true);
    setRetargetHighlight(initialSnap);
    setRetargetPreviewEnd(
      sidebarRetargetPreviewAnchorWithBars(
        pointer,
        rowRetargetCandidates,
        bubbleNear,
        chartBarRetargetCandidates,
        bubble,
        uiScale,
      ),
    );
    setRetargetBubbleCandidates(bubbleNear);
    onDraggingChange?.(true);
    if ("setPointerCapture" in event.currentTarget) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };
  beginRetargetRef.current = beginRetarget;

  const collapseBubbleFromToggle = (bubbleId: ScheduleId) => {
    onToggleSpeechBubbleCollapsed?.(bubbleId);
  };

  if (bubblesHidden || list.length === 0) return null;

  const soleSelectedBubble = soleSelectedBubbleId(selectedBubbleIds);
  const selectedLayout =
    soleSelectedBubble != null
      ? paintLayouts.find((layout) => layout.bubble.id === soleSelectedBubble) ??
        null
      : null;
  const selectedCollapsed =
    soleSelectedBubble != null &&
    collapsedBubbleIds.has(soleSelectedBubble);
  const showRetargetHandle =
    canEditDocument &&
    !linkMode &&
    editingBubbleId == null &&
    selectedLayout != null &&
    singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds);

  return (
    <div
      ref={overlayRef}
      className="sidebar-bubbles-overlay"
      onWheel={(event) => onWheel(event.nativeEvent)}
    >
      <SpeechBubbleTails
        paintLayouts={paintLayouts}
        collapsedBubbleIds={collapsedBubbleIds}
        keyPrefix="tail-"
        tailStrokeWidth={borderPx.tail}
      />
      {paintLayouts.map((layout) => {
        const bubble = layout.bubble;
        const collapsed = collapsedBubbleIds.has(bubble.id);
        const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
        const editing = editingBubbleId === bubble.id;
        const selected = selectedBubbleIds.includes(bubble.id);
        const chrome = speechBubbleChromeStyle(bubble);
        const textTypography = speechBubbleTextTypography(bubble, uiScale);
        const shellStyle = {
          ...(chrome.color != null ? { color: chrome.color } : {}),
          fontSize: textTypography.fontSize,
          fontWeight: textTypography.fontWeight,
          lineHeight: textTypography.lineHeight,
          ...(textTypography.textAlign != null
            ? { textAlign: textTypography.textAlign }
            : {}),
        };
        return (
          <SpeechBubbleBox
            key={bubble.id}
            bubbleId={bubble.id}
            bubbleText={bubble.text}
            collapsed={collapsed}
            selected={selected}
            boxLeft={displayBox.left}
            boxTop={displayBox.top}
            boxWidth={displayBox.width}
            boxHeight={displayBox.height}
            chromeStyle={chrome}
            marker={null}
            roundBoxOrigin={false}
            collapsedHasSidebarBubbleClass={true}
            emitAttachDataset={false}
            linkMode={linkMode}
            editingBubbleId={editingBubbleId}
            shellTypography={shellStyle}
            shellColor={chrome.color ?? undefined}
            onToggleCollapsed={collapseBubbleFromToggle}
            onSelect={selectBubble}
            onStartEdit={() => startEdit(bubble)}
            onBubbleContextMenu={onBubbleContextMenu}
            showCollapseToggle={!editing}
            expandedBorderTopWidthPx={borderPx.box}
            showResizeHits={canEditDocument && !linkMode}
            uiScale={uiScale}
            resizeHitBorderBoxPx={borderPx.box}
            onResizeHitPointerDown={(event) => beginResizeHit(bubble, event)}
            collapsedMarkerProps={{
              onPointerEnter: () => setHoveredBubbleIdUnlessLocked(bubble.id),
              onPointerLeave: () => clearHoveredBubbleIdOnLeave(bubble.id),
            }}
            expandedShellProps={{
              onPointerDown: (event) => {
                event.stopPropagation();
                const decision = speechBubblePointerDownDecision({
                  target: event.target,
                  button: event.button,
                  bubbleId: bubble.id,
                  editingBubbleId,
                  linkMode,
                  canEditDocument,
                  bubbleCollapsed: collapsed,
                  bubbleSelected: selected,
                  allowMove: true,
                  allowResize: true,
                  listener: "shell",
                });
                if (decision.kind === "capture") {
                  captureRegionFromTarget(event, bubble.id, decision.region);
                }
              },
              onPointerEnter: () => setHoveredBubbleIdUnlessLocked(bubble.id),
              onPointerLeave: () => clearHoveredBubbleIdOnLeave(bubble.id),
            }}
          >
            <SpeechBubbleText
              bubbleId={bubble.id}
              text={bubble.text}
              editing={editing}
              draftText={textEdit.draftText}
              shellStyle={shellStyle}
              textTypography={{
                fontSize: textTypography.fontSize,
                fontWeight: textTypography.fontWeight,
                lineHeight: textTypography.lineHeight,
                ...(textTypography.textAlign != null
                  ? { textAlign: textTypography.textAlign }
                  : {}),
              }}
              uiScale={uiScale}
              layoutWidth={layout.box.width}
              editTextareaRef={textEdit.editTextareaRef}
              onDraftTextChange={textEdit.setDraftText}
              onCommitEdit={textEdit.commitEdit}
              onEditKeyDown={textEdit.onEditKeyDown}
              onTextareaPointerDown={textEdit.bindTextareaPointerDown}
              onMeasure={(height) => remeasureBubble(bubble.id, height)}
              onBodyPointerDown={(event) => {
                const decision = speechBubblePointerDownDecision({
                  target: event.target,
                  button: event.button,
                  bubbleId: bubble.id,
                  editingBubbleId,
                  linkMode,
                  canEditDocument,
                  bubbleCollapsed: collapsed,
                  bubbleSelected: selected,
                  allowMove: true,
                  allowResize: true,
                  listener: "body",
                });
                if (decision.kind === "ignore") {
                  if (decision.stopPropagation) {
                    event.stopPropagation();
                  }
                  return;
                }
                if (decision.kind === "move") {
                  beginMove(bubble, event);
                  return;
                }
                if (decision.kind === "capture") {
                  captureRegionFromTarget(event, bubble.id, decision.region);
                }
              }}
            />
          </SpeechBubbleBox>
        );
      })}
      <ChartBubbleRetargetChrome
        overlayRef={overlayRef}
        paints={paintLayouts}
        allChartPaints={new Map()}
        staticCandidates={[]}
        rowRetargetCandidates={rowRetargetCandidates}
        bubbles={list}
        selectedBubbleId={selectedBubbleId}
        collapsedBubbleIds={collapsedBubbleIds}
        uiScale={uiScale}
        tailPreviewStrokeWidth={borderPx.tail}
        canEditDocument={canEditDocument}
        linkMode={linkMode}
        bubblesHidden={bubblesHidden}
        speechBubbleEditingId={editingBubbleId}
        onCommitRetarget={onCommitBubbleRetarget}
        onTailHitPointerDown={(layout, event) => {
          if (!canEditDocument || editingBubbleId != null || linkMode) return;
          const { bubble } = layout;
          const collapsed = collapsedBubbleIds.has(bubble.id);
          if (collapsed) return;
          if (event.button !== 0) return;
          const wasSelectedAtDown = selectedBubbleIds.includes(bubble.id);
          selectionGesture.captureOnPointerDown(
            event,
            bubble.id,
            "tail",
            wasSelectedAtDown,
          );
          if ("setPointerCapture" in event.currentTarget) {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (wasSelectedAtDown) {
            if (
              !singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds)
            ) {
              return;
            }
            beginRetarget(
              bubble,
              layout,
              collapsed,
              event,
              captureSpeechBubbleSelectionAtPress(
                selectedBubbleIds,
                selectedTaskIds,
              ),
              wasSelectedAtDown,
            );
            return;
          }
          pendingRetargetRef.current = {
            bubble,
            layout,
            collapsed,
            pointerId: event.pointerId,
            wasSelectedAtDown,
            selectionAtPress: captureSpeechBubbleSelectionAtPress(
              selectedBubbleIds,
              selectedTaskIds,
            ),
          };
        }}
        selectedBubbleIds={selectedBubbleIds}
        selectedTaskIds={selectedTaskIds}
        commandKey={commandKey}
        setSelectedBubbleIds={setSelectedBubbleIds}
        clearTaskSelection={clearTaskSelection}
        restoreTaskSelection={restoreTaskSelection}
        onSelectBubble={selectBubble}
        sidebarControlled={{
          showRetargetHandle,
          retargetActive,
          retargetHighlight,
          retargetPreviewEnd,
          rowCandidates: rowRetargetCandidates,
          bubbleCandidates: retargetBubbleCandidates,
          selectedLayout,
          selectedCollapsed,
          onBeginRetarget: (event) => {
            if (selectedLayout == null) return;
            beginRetarget(
              selectedLayout.bubble,
              selectedLayout,
              selectedCollapsed,
              event,
              captureSpeechBubbleSelectionAtPress(
                selectedBubbleIds,
                selectedTaskIds,
              ),
              true,
            );
          },
        }}
      />
    </div>
  );
}