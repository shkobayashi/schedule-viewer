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
  chartRetargetCommitFromCandidate,
  resolveSidebarRetargetSnapHighlight,
  sidebarRetargetPreviewAnchorWithBars,
  type ChartBarRetargetCandidate,
  type SidebarRetargetSnapHighlight,
} from "../model/chartBubbleRetarget";
import {
  bubbleAttachPointInViewport,
  bubbleAttachPointOnBox,
  bubbleRetargetCandidatesNearExpandedBubbles,
  bubbleRowViewportPlacement,
  BUBBLE_RETARGET_ROW_ATTACH,
  layoutVisibleSidebarBubblePaints,
  pointerDeltaToUnscaled,
  rowIndexForBubbleTarget,
  sidebarBubbleDisplayBox,
  sidebarBubbleLayoutEnvForVisibleRows,
  speechBubbleDxDyPreservingBoxScreenPosition,
  visibleRowId,
  visibleRowRetargetCandidates,
  type BubbleRetargetCandidate,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  bubbleRetargetWouldCycle,
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import {
  speechBubbleBorderPx,
  type SpeechBubbleBorderWidthLevel,
} from "../model/speechBubbleBorderWidth";
import type { StickyLayout } from "../model/stickyRows";
import { useSpeechBubblePointer } from "../hooks/useSpeechBubblePointer";
import {
  isSelectableBubbleRegion,
  useSpeechBubbleSelectionGesture,
} from "../hooks/useSpeechBubbleSelectionGesture";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
} from "../model/speechBubbleSelection";
import {
  captureSpeechBubbleSelectionAtPress,
  restoreSpeechBubbleSelectionOnDragEscape,
  useSpeechBubbleDragEscape,
  type SpeechBubbleDragEscapeCancelSnapshot,
  type SpeechBubbleSelectionAtPress,
} from "../hooks/useSpeechBubbleDragEscape";
import {
  isSpeechBubbleDragInteractionLocked,
  refreshSpeechBubbleDragInteractionLock,
  speechBubbleDragInteractionLockBubbleId,
  useSpeechBubbleDragInteractionLock,
} from "../hooks/useSpeechBubbleDragInteractionLock";
import { useSpeechBubbleTextEdit } from "../hooks/useSpeechBubbleTextEdit";
import { speechBubblePointerDownDecision } from "../model/speechBubblePointerDown";
import {
  BUBBLE_MOVE_THRESHOLD_PX,
  hitTest,
  pointerEventLacksPrimaryButton,
  resizeBubbleWidth,
  type SpeechBubbleWidthEdge,
} from "../model/speechBubbleGesture";
import type { BubbleBorderWidth } from "../model/viewPreferences";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
  VisibleRow,
} from "../model/types";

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
  chartBarRetargetCandidates?: readonly ChartBarRetargetCandidate[];
  rowRetargetCandidates: ReturnType<typeof visibleRowRetargetCandidates>;
  onSidebarChartBarRetargetChange?: (state: {
    active: boolean;
    highlight: ChartBarRetargetCandidate | null;
  }) => void;
  bubbleBorderWidth?: BubbleBorderWidth;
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
      wasSelectedAtDown: boolean;
      selectionAtPress: SpeechBubbleSelectionAtPress;
    }
  | {
      kind: "width";
      bubbleId: ScheduleId;
      pointerId: number;
      widthEdge: SpeechBubbleWidthEdge;
      startX: number;
      startY: number;
      startWidth: number;
      startDx: number;
      startDy: number;
      nextWidth: number;
      nextDx: number;
      moved: boolean;
      wasSelectedAtDown: boolean;
      selectionAtPress: SpeechBubbleSelectionAtPress;
    }
  | {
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
  const dragRef = useRef<DragMode | null>(null);
  const [retargetHighlight, setRetargetHighlight] =
    useState<SidebarRetargetSnapHighlight | null>(null);
  const [retargetBubbleCandidates, setRetargetBubbleCandidates] = useState<
    BubbleRetargetCandidate[]
  >([]);
  const [retargetActive, setRetargetActive] = useState(false);
  const [retargetPreviewEnd, setRetargetPreviewEnd] = useState<{
    x: number;
    y: number;
  } | null>(null);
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

  const clearDragLiveState = useCallback(() => {
    setLiveDxDy(null);
    setLiveWidth(null);
    setRetargetHighlight(null);
    setRetargetBubbleCandidates([]);
    setRetargetActive(false);
    setRetargetPreviewEnd(null);
    onDraggingChange?.(false);
  }, [onDraggingChange]);

  const cancelActiveDragEscape = useCallback(
    (snapshot: SpeechBubbleDragEscapeCancelSnapshot) => {
      pendingRetargetRef.current = null;
      dragRef.current = null;
      flushSync(() => {
        clearDragLiveState();
        restoreSpeechBubbleSelectionOnDragEscape(
          snapshot.selectionAtPress,
          setSelectedBubbleIds,
          restoreTaskSelection,
        );
      });
    },
    [clearDragLiveState, restoreTaskSelection, setSelectedBubbleIds],
  );

  const getDragEscapeSnapshot = useCallback(() => {
    const drag = dragRef.current;
    if (drag?.kind === "retarget") {
      return {
        kind: "retarget" as const,
        bubbleId: drag.bubbleId,
        pointerId: drag.pointerId,
        retargetActive,
        selectionAtPress: drag.selectionAtPress,
      };
    }
    if (drag?.kind === "width") {
      return {
        kind: "width" as const,
        bubbleId: drag.bubbleId,
        pointerId: drag.pointerId,
        widthDragMoved: drag.moved,
        selectionAtPress: drag.selectionAtPress,
      };
    }
    if (drag?.kind === "move") {
      return {
        kind: "move" as const,
        bubbleId: drag.bubbleId,
        pointerId: drag.pointerId,
        distancePx: drag.moved ? BUBBLE_MOVE_THRESHOLD_PX : 0,
        selectionAtPress: drag.selectionAtPress,
      };
    }
    const pending = pendingRetargetRef.current;
    if (pending != null) {
      return { kind: "press" as const, pointerId: pending.pointerId };
    }
    return null;
  }, [retargetActive]);

  const cancelInProgress = useCallback(() => {
    textEditCancelRef.current?.();
    if (dragRef.current != null) {
      dragRef.current = null;
      setLiveDxDy(null);
      setLiveWidth(null);
      setRetargetHighlight(null);
      setRetargetBubbleCandidates([]);
      setRetargetActive(false);
      onDraggingChange?.(false);
    }
  }, [onDraggingChange]);

  const textEditCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (discardInProgressRef == null) return;
    discardInProgressRef.current = cancelInProgress;
    return () => {
      discardInProgressRef.current = null;
    };
  }, [cancelInProgress, discardInProgressRef]);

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

  const findBubbleForEdit = useCallback(
    (bubbleId: ScheduleId) =>
      paintLayouts.find((layout) => layout.bubble.id === bubbleId)?.bubble,
    [paintLayouts],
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

  useSpeechBubbleDragEscape({
    enabled: canEditDocument && !linkMode,
    editingBubbleId,
    getSnapshot: getDragEscapeSnapshot,
    onCancelDrag: cancelActiveDragEscape,
    clearSelectionPending: selectionGesture.clearPending,
  });

  const getDragLockSnapshot = useCallback(() => {
    const snapshot = getDragEscapeSnapshot();
    if (snapshot == null || snapshot.kind === "press") return null;
    if (snapshot.kind === "move") {
      return {
        kind: "move" as const,
        bubbleId: snapshot.bubbleId,
        distancePx: snapshot.distancePx,
      };
    }
    if (snapshot.kind === "width") {
      return {
        kind: "width" as const,
        bubbleId: snapshot.bubbleId,
        widthDragMoved: snapshot.widthDragMoved,
      };
    }
    return {
      kind: "retarget" as const,
      bubbleId: snapshot.bubbleId,
      retargetActive: snapshot.retargetActive,
    };
  }, [getDragEscapeSnapshot]);

  useSpeechBubbleDragInteractionLock({
    enabled: canEditDocument && !linkMode,
    getSnapshot: getDragLockSnapshot,
  });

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

  const pointerPositionInOverlay = useCallback(
    (clientX: number, clientY: number) => {
      const overlay = overlayRef.current;
      if (overlay == null) return { x: clientX, y: clientY };
      const rect = overlay.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    },
    [],
  );

  const remeasureBubble = useCallback((id: ScheduleId, height: number) => {
    const prev = heightByIdRef.current.get(id);
    if (prev === height) return;
    heightByIdRef.current.set(id, height);
    onBubbleHeightMeasured?.(id, height);
    bumpMeasure((value) => value + 1);
  }, [onBubbleHeightMeasured]);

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

  const cancelDragWithoutCommit = useCallback(
    (pointerId: number) => {
      if (pendingRetargetRef.current?.pointerId === pointerId) {
        pendingRetargetRef.current = null;
      }
      const drag = dragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      dragRef.current = null;
      flushSync(() => {
        clearDragLiveState();
      });
    },
    [clearDragLiveState],
  );

  const applyDragPointerMove = useCallback(
    (
      clientX: number,
      clientY: number,
      pointerId: number,
      shiftKey: boolean,
      ctrlKey: boolean,
      metaKey: boolean,
      buttons: number,
    ) => {
      try {
      if (pointerEventLacksPrimaryButton(buttons)) {
        cancelDragWithoutCommit(pointerId);
        selectionGesture.applyMoveSelection(
          clientX,
          clientY,
          pointerId,
          shiftKey,
          ctrlKey,
          metaKey,
        );
        return;
      }
      const selectedOnMove = selectionGesture.applyMoveSelection(
        clientX,
        clientY,
        pointerId,
        shiftKey,
        ctrlKey,
        metaKey,
      );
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
      if (drag.kind === "retarget") {
        const pointer = pointerPositionInOverlay(clientX, clientY);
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
        return;
      }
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
      if (drag.kind !== "width") return;
      if (!drag.wasSelectedAtDown) return;
      const deltaUnscaled = pointerDeltaToUnscaled(
        clientX - drag.startX,
        uiScale,
      );
      if (Math.abs(deltaUnscaled) >= 1 / uiScale) {
        drag.moved = true;
      }
      const { width, dx } = resizeBubbleWidth({
        widthEdge: drag.widthEdge,
        startWidth: drag.startWidth,
        startDx: drag.startDx,
        deltaXScreenPx: clientX - drag.startX,
        scale: uiScale,
      });
      drag.nextWidth = width;
      drag.nextDx = dx;
      setLiveWidth({ id: drag.bubbleId, width });
      if (drag.widthEdge === "left") {
        setLiveDxDy({
          id: drag.bubbleId,
          dx,
          dy: drag.startDy,
        });
      }
      } finally {
        refreshSpeechBubbleDragInteractionLock();
      }
    },
    [
      cancelDragWithoutCommit,
      collapsedBubbleIds,
      list,
      paintLayoutMap,
      chartBarRetargetCandidates,
      pointerPositionInOverlay,
      selectionGesture,
      uiScale,
    ],
  );

  useEffect(() => {
    const barHighlight =
      retargetHighlight != null &&
      "kind" in retargetHighlight &&
      retargetHighlight.kind === "bar"
        ? retargetHighlight
        : null;
    onSidebarChartBarRetargetChange?.({
      active: retargetActive,
      highlight: barHighlight,
    });
  }, [
    onSidebarChartBarRetargetChange,
    retargetActive,
    retargetHighlight,
  ]);

  const finishDrag = useCallback(
    (pointerId?: number) => {
      const drag = dragRef.current;
      if (drag == null) return;
      if (pointerId != null && drag.pointerId !== pointerId) return;
      dragRef.current = null;
      onDraggingChange?.(false);
      refreshSpeechBubbleDragInteractionLock();
      if (drag.kind === "retarget") {
        setRetargetHighlight(null);
        setRetargetBubbleCandidates([]);
        setRetargetActive(false);
        setRetargetPreviewEnd(null);
        const bubble = list.find((item) => item.id === drag.bubbleId);
        if (bubble == null) return;
        const snap = drag.highlight;
        if (snap == null) return;
        if ("kind" in snap && snap.kind === "bar") {
          const commit = chartRetargetCommitFromCandidate(snap);
          if (commit == null) return;
          const newAnchor = { x: snap.x, y: snap.y };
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
          return;
        }
        let target: SpeechBubble["target"];
        let attach: BubbleAttach;
        let newAnchor: { x: number; y: number };
        if ("rowId" in snap) {
          target = { kind: "row", id: snap.rowId };
          attach = BUBBLE_RETARGET_ROW_ATTACH;
          const rowIndex = rowIndexForBubbleTarget(rows, snap.rowId);
          if (rowIndex == null) return;
          const placement = bubbleRowViewportPlacement({
            rows,
            rowIndex,
            scrollY,
            viewportHeight,
            rowHeight,
            hiddenIndexes: sticky.hiddenIndexes,
            stickyDraws: sticky.draws,
          });
          if (placement == null) return;
          newAnchor = bubbleAttachPointInViewport({
            rowViewportTop: placement.rowViewportTop,
            rowHeight,
            sidebarWidth,
            scale: uiScale,
            attach,
          });
        } else {
          target = { kind: "bubble", id: snap.bubbleId };
          attach = { side: snap.side, ratio: 0.5 };
          if (bubbleRetargetWouldCycle(list, bubble.id, snap.bubbleId)) return;
          const parentLayout = paintLayoutMap.get(snap.bubbleId);
          if (parentLayout == null) return;
          newAnchor = bubbleAttachPointOnBox(parentLayout.box, attach);
        }
        const { dx, dy } = speechBubbleDxDyPreservingBoxScreenPosition({
          boxLeft: drag.boxLeft,
          boxTop: drag.boxTop,
          newAnchorPoint: newAnchor,
          scale: uiScale,
        });
        onCommitBubbleRetarget(bubble.id, target, attach, dx, dy);
        return;
      }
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
      if (drag.kind === "width") {
        const bubble = list.find((item) => item.id === drag.bubbleId);
        if (bubble != null && drag.wasSelectedAtDown && drag.moved) {
          if (drag.widthEdge === "left") {
            onCommitBubbleWidth(bubble.id, drag.nextWidth, drag.nextDx);
          } else {
            onCommitBubbleWidth(bubble.id, drag.nextWidth);
          }
        }
        setLiveWidth(null);
        if (drag.widthEdge === "left") {
          setLiveDxDy(null);
        }
      }
    },
    [
      list,
      onCommitBubbleMove,
      onCommitBubbleRetarget,
      onCommitBubbleWidth,
      onDraggingChange,
      paintLayoutMap,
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

  const applyDragPointerMoveRef = useRef(applyDragPointerMove);
  applyDragPointerMoveRef.current = applyDragPointerMove;
  const finishDragRef = useRef(finishDrag);
  finishDragRef.current = finishDrag;
  const cancelDragWithoutCommitRef = useRef(cancelDragWithoutCommit);
  cancelDragWithoutCommitRef.current = cancelDragWithoutCommit;

  useEffect(() => {
    const clearPendingForPointer = (pointerId: number) => {
      if (pendingRetargetRef.current?.pointerId === pointerId) {
        pendingRetargetRef.current = null;
      }
    };
    const finishForPointer = (pointerId: number) => {
      clearPendingForPointer(pointerId);
      finishDragRef.current(pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      applyDragPointerMoveRef.current(
        event.clientX,
        event.clientY,
        event.pointerId,
        event.shiftKey,
        event.ctrlKey,
        event.metaKey,
        event.buttons,
      );
    };
    const onMouseMove = (event: MouseEvent) => {
      const drag = dragRef.current;
      if (drag == null) return;
      applyDragPointerMoveRef.current(
        event.clientX,
        event.clientY,
        drag.pointerId,
        event.shiftKey,
        event.ctrlKey,
        event.metaKey,
        event.buttons,
      );
    };
    const onPointerUp = (event: PointerEvent) => {
      finishForPointer(event.pointerId);
    };
    const onMouseUp = () => {
      finishDragRef.current();
    };
    const onPointerCancel = (event: PointerEvent) => {
      cancelDragWithoutCommitRef.current(event.pointerId);
    };
    const onLostPointerCapture = (event: PointerEvent) => {
      cancelDragWithoutCommitRef.current(event.pointerId);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("lostpointercapture", onLostPointerCapture);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("lostpointercapture", onLostPointerCapture);
    };
  }, []);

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

  const captureRegionFromTarget = (
    event: ReactPointerEvent<HTMLElement>,
    bubbleId: ScheduleId,
    fallback: "edge" | "body" | "text",
  ) => {
    const hit = hitTest({ target: event.target });
    const region =
      hit.kind === "hit" &&
      hit.bubbleId === bubbleId &&
      isSelectableBubbleRegion(hit.region)
        ? hit.region
        : fallback;
    selectionGesture.captureOnPointerDown(
      event,
      bubbleId,
      region,
      selectedBubbleIds.includes(bubbleId),
    );
  };

  const beginMove = (
    bubble: SpeechBubble,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (collapsedBubbleIds.has(bubble.id)) return;
    if (!canEditDocument || editingBubbleId != null) return;
    if (event.button !== 0) return;
    event.stopPropagation();
    captureRegionFromTarget(event, bubble.id, "body");
    const wasSelectedAtDown = selectedBubbleIds.includes(bubble.id);
    const soleActionAllowed = singleBubbleActionAllowed(
      selectedBubbleIds,
      selectedTaskIds,
    );
    const shouldStartMove = !(wasSelectedAtDown && !soleActionAllowed);
    if ("setPointerCapture" in event.currentTarget) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!shouldStartMove) return;
    const selectionAtPress = captureSpeechBubbleSelectionAtPress(
      selectedBubbleIds,
      selectedTaskIds,
    );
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
      wasSelectedAtDown,
      selectionAtPress,
    };
    onDraggingChange?.(true);
  };

  const beginWidthResize = (
    bubble: SpeechBubble,
    event: ReactPointerEvent<HTMLElement>,
    widthEdge: SpeechBubbleWidthEdge,
  ) => {
    captureRegionFromTarget(event, bubble.id, "edge");
    if ("setPointerCapture" in event.currentTarget) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (
      !singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds)
    ) {
      return;
    }
    const startWidth =
      liveWidth?.id === bubble.id ? liveWidth.width : bubble.width;
    const startDx =
      liveDxDy?.id === bubble.id ? liveDxDy.dx : bubble.dx;
    const startDy =
      liveDxDy?.id === bubble.id ? liveDxDy.dy : bubble.dy;
    const selectionAtPress = captureSpeechBubbleSelectionAtPress(
      selectedBubbleIds,
      selectedTaskIds,
    );
    dragRef.current = {
      kind: "width",
      bubbleId: bubble.id,
      pointerId: event.pointerId,
      widthEdge,
      startX: event.clientX,
      startY: event.clientY,
      startWidth,
      startDx,
      startDy,
      nextWidth: startWidth,
      nextDx: startDx,
      moved: false,
      wasSelectedAtDown: true,
      selectionAtPress,
    };
    onDraggingChange?.(true);
  };

  const beginResizeHit = (
    bubble: SpeechBubble,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    const collapsed = collapsedBubbleIds.has(bubble.id);
    const decision = speechBubblePointerDownDecision({
      target: event.target,
      button: event.button,
      bubbleId: bubble.id,
      editingBubbleId,
      linkMode,
      canEditDocument,
      bubbleCollapsed: collapsed,
      bubbleSelected: selectedBubbleIds.includes(bubble.id),
      allowMove: true,
      allowResize: true,
      listener: "edge",
    });
    if (decision.kind === "ignore") {
      if (decision.stopPropagation) {
        event.stopPropagation();
      }
      return;
    }
    event.stopPropagation();
    if (decision.kind === "move") {
      beginMove(bubble, event);
      return;
    }
    if (decision.kind === "resize") {
      beginWidthResize(bubble, event, decision.widthEdge);
      return;
    }
    captureRegionFromTarget(event, bubble.id, decision.region);
  };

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
        const bodyFillStyle =
          chrome.backgroundColor != null
            ? { backgroundColor: chrome.backgroundColor }
            : undefined;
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
            hasCustomFill={chrome.backgroundColor != null}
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
              bodyFillStyle={bodyFillStyle}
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