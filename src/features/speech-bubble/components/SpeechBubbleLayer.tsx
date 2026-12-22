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
import {
  SpeechBubbleBox,
  SpeechBubbleText,
  type SpeechBubbleBoxMarker,
} from "./SpeechBubbleBox";
import { SpeechBubbleTails } from "./SpeechBubbleTails";
import type {
  BubbleSnapAnchor,
  ChartBubbleRetargetContext,
} from "../model/chartBubbleRetarget";
import {
  pointerDeltaToUnscaled,
  sidebarBubbleDisplayBox,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import { singleBubbleActionAllowed } from "../model/speechBubbleSelection";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import { useSpeechBubblePointer } from "../hooks/useSpeechBubblePointer";
import {
  isSelectableBubbleRegion,
  useSpeechBubbleSelectionGesture,
} from "../hooks/useSpeechBubbleSelectionGesture";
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
import type { BubbleBorderWidth } from "../../../model/viewPreferences";
import {
  speechBubbleBorderPx,
  type SpeechBubbleBorderWidthLevel,
} from "../model/speechBubbleBorderWidth";
import type { BubbleAttach, ScheduleId, SpeechBubble } from "../../../model/types";


type MoveDrag = {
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
};

type WidthDrag = {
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
};

type BoxDrag = MoveDrag | WidthDrag;

export type SpeechBubbleHost = {
  overlayClassName: string;
  marker: SpeechBubbleBoxMarker;
  roundBoxOrigin: boolean;
  collapsedHasSidebarBubbleClass: boolean;
  emitAttachDataset: boolean;
  allowMove: boolean;
  allowResize: boolean;
  allowTextEdit: boolean;
};

export type SpeechBubbleKindResolver = {
  select: (bubbles: readonly SpeechBubble[] | undefined) => SpeechBubble[];
  layout: (
    bubbles: readonly SpeechBubble[],
    measuredHeightFor: (bubble: SpeechBubble) => number,
  ) => SidebarBubblePaintLayout[];
};

type SpeechBubbleLayerProps = {
  host: SpeechBubbleHost;
  resolver: SpeechBubbleKindResolver;
  bubbles: readonly SpeechBubble[] | undefined;
  uiScale: number;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  setSelectedBubbleIds?: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection?: () => void;
  restoreTaskSelection?: (ids: readonly ScheduleId[]) => void;
  commandKey?: boolean;
  onSelectedBubbleIdChange: (bubbleId: ScheduleId | null) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  linkMode?: boolean;
  chartRetargetContext?: ChartBubbleRetargetContext | null;
  retargetStaticCandidates?: readonly BubbleSnapAnchor[];
  canEditDocument?: boolean;
  speechBubbleEditingId?: ScheduleId | null;
  onCommitSpeechBubbleRetarget?: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onCommitSpeechBubbleMove?: (
    bubbleId: ScheduleId,
    dx: number,
    dy: number,
    touchOrder: boolean,
  ) => void;
  onSpeechBubbleDraggingChange?: (dragging: boolean) => void;
  rowRetargetCandidates?: readonly BubbleSnapAnchor[];
  tailKeyPrefix: string;
  layerVisible?: boolean;
  onCommitSpeechBubbleText?: (bubbleId: ScheduleId, text: string) => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  hoveredBubbleIdRef?: MutableRefObject<ScheduleId | null>;
  bubbleBorderWidth?: BubbleBorderWidth;
  onCommitSpeechBubbleWidth?: (
    bubbleId: ScheduleId,
    width: number,
    dx?: number,
  ) => void;
};

export function SpeechBubbleLayer({
  host,
  resolver,
  bubbles,
  uiScale,
  selectedBubbleId,
  selectedBubbleIds: selectedBubbleIdsProp,
  selectedTaskIds = [],
  setSelectedBubbleIds: setSelectedBubbleIdsProp,
  clearTaskSelection = () => undefined,
  restoreTaskSelection = () => undefined,
  commandKey = false,
  onSelectedBubbleIdChange,
  onBubbleContextMenu,
  onToggleSpeechBubbleCollapsed,
  collapsedBubbleIds = new Set(),
  bubblesHidden = false,
  linkMode = false,
  chartRetargetContext = null,
  retargetStaticCandidates = [],
  canEditDocument = false,
  speechBubbleEditingId = null,
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
  tailKeyPrefix,
  layerVisible = true,
  onCommitSpeechBubbleText,
  requestEditBubbleId = null,
  onRequestEditBubbleConsumed,
  onEditingBubbleIdChange,
  hoveredBubbleIdRef,
  bubbleBorderWidth = "standard",
  onCommitSpeechBubbleWidth,
}: SpeechBubbleLayerProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const boxDragRef = useRef<BoxDrag | null>(null);
  const [, bumpMeasure] = useState(0);
  const [liveDxDy, setLiveDxDy] = useState<{
    id: ScheduleId;
    dx: number;
    dy: number;
  } | null>(null);
  const [liveWidth, setLiveWidth] = useState<{
    id: ScheduleId;
    width: number;
  } | null>(null);

  const measuredHeightFor = useCallback(
    (bubble: SpeechBubble) =>
      heightByIdRef.current.get(bubble.id) ??
      Math.max(24 * uiScale, 20 * uiScale),
    [uiScale],
  );

  const list = useMemo(() => resolver.select(bubbles), [bubbles, resolver]);

  const borderPx = useMemo(
    () =>
      speechBubbleBorderPx(
        bubbleBorderWidth as SpeechBubbleBorderWidthLevel,
        uiScale,
      ),
    [bubbleBorderWidth, uiScale],
  );

  const layoutList = useMemo(() => {
    if (liveDxDy == null && liveWidth == null) return list;
    return list.map((bubble) => {
      let next = bubble;
      if (liveDxDy?.id === bubble.id) {
        next = { ...next, dx: liveDxDy.dx, dy: liveDxDy.dy };
      }
      if (liveWidth?.id === bubble.id) {
        next = { ...next, width: liveWidth.width };
      }
      return next;
    });
  }, [list, liveDxDy, liveWidth]);

  const paintLayouts = useMemo(
    () => resolver.layout(layoutList, measuredHeightFor),
    [layoutList, measuredHeightFor, resolver],
  );

  const findBubbleForEdit = useCallback(
    (bubbleId: ScheduleId) =>
      paintLayouts.find((layout) => layout.bubble.id === bubbleId)?.bubble,
    [paintLayouts],
  );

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
      onSelectedBubbleIdChange(ids.length === 1 ? ids[0]! : null);
    },
    [onSelectedBubbleIdChange, setSelectedBubbleIdsProp],
  );
  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode,
    selectedBubbleIds,
    selectedTaskIds,
    commandKey,
    setSelectedBubbleIds,
    clearTaskSelection,
  });

  const textEdit = useSpeechBubbleTextEdit({
    canEditDocument: host.allowTextEdit && canEditDocument,
    documentBubbles: bubbles,
    findBubbleForEdit,
    onCommitBubbleText: onCommitSpeechBubbleText ?? (() => {}),
    selectBubble: (bubbleId) => onSelectedBubbleIdChange(bubbleId),
    selectedBubbleId,
    requestEditBubbleId: host.allowTextEdit ? requestEditBubbleId : null,
    onRequestEditBubbleConsumed: host.allowTextEdit
      ? onRequestEditBubbleConsumed
      : undefined,
    onEditingBubbleIdChange: host.allowTextEdit
      ? onEditingBubbleIdChange
      : undefined,
    selectedBubbleIds,
    selectedTaskIds,
    clearTaskSelection,
  });

  const localEditingId = host.allowTextEdit ? textEdit.editingBubbleId : null;
  const effectiveEditingId = speechBubbleEditingId ?? localEditingId;

  const selectBubble = useCallback(
    (bubbleId: ScheduleId | null) => {
      onSelectedBubbleIdChange(bubbleId);
    },
    [onSelectedBubbleIdChange],
  );

  const writeHoveredBubbleIdUnlessLocked = useCallback(
    (bubbleId: ScheduleId) => {
      if (hoveredBubbleIdRef == null) return;
      if (
        isSpeechBubbleDragInteractionLocked() &&
        bubbleId !== speechBubbleDragInteractionLockBubbleId()
      ) {
        return;
      }
      hoveredBubbleIdRef.current = bubbleId;
    },
    [hoveredBubbleIdRef],
  );

  const captureRegionFromTarget = useCallback(
    (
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
    },
    [selectedBubbleIds, selectionGesture],
  );

  const clearBubbleSelection = useCallback(() => {
    onSelectedBubbleIdChange(null);
  }, [onSelectedBubbleIdChange]);
  useSpeechBubblePointer({
    hasBubbleSelection: selectedBubbleIds.length > 0,
    clearSelection: clearBubbleSelection,
  });

  const cancelActiveDragEscape = useCallback(
    (snapshot: SpeechBubbleDragEscapeCancelSnapshot) => {
      noteSpeechBubblePointerGesture(
        "cancel",
        { pointerId: snapshot.pointerId },
        snapshot.bubbleId,
        null,
      );
      boxDragRef.current = null;
      flushSync(() => {
        setLiveDxDy(null);
        setLiveWidth(null);
        onSpeechBubbleDraggingChange?.(false);
        restoreSpeechBubbleSelectionOnDragEscape(
          snapshot.selectionAtPress,
          setSelectedBubbleIds,
          restoreTaskSelection,
        );
      });
    },
    [
      onSpeechBubbleDraggingChange,
      restoreTaskSelection,
      setSelectedBubbleIds,
    ],
  );

  const getDragEscapeSnapshot = useCallback(() => {
    const drag = boxDragRef.current;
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
    return null;
  }, []);

  useSpeechBubbleDragEscape({
    enabled: canEditDocument && !linkMode,
    editingBubbleId: effectiveEditingId,
    getSnapshot: getDragEscapeSnapshot,
    onCancelDrag: cancelActiveDragEscape,
    clearSelectionPending: selectionGesture.clearPending,
  });

  const getDragLockSnapshot = useCallback(() => {
    const snapshot = getDragEscapeSnapshot();
    if (snapshot == null) return null;
    if (snapshot.kind === "move") {
      return {
        kind: "move" as const,
        bubbleId: snapshot.bubbleId,
        distancePx: snapshot.distancePx,
      };
    }
    return {
      kind: "width" as const,
      bubbleId: snapshot.bubbleId,
      widthDragMoved: snapshot.widthDragMoved,
    };
  }, [getDragEscapeSnapshot]);

  useSpeechBubbleDragInteractionLock({
    enabled: canEditDocument && !linkMode,
    getSnapshot: getDragLockSnapshot,
  });

  const finishBoxDrag = useCallback(
    (pointerId?: number) => {
      const drag = boxDragRef.current;
      if (drag == null) return;
      if (pointerId != null && drag.pointerId !== pointerId) return;
      if (
        (drag.kind === "move" || drag.kind === "width") && drag.moved
      ) {
        noteSpeechBubblePointerGesture(
          "drag-end",
          { pointerId: drag.pointerId },
          drag.bubbleId,
          null,
        );
      }
      boxDragRef.current = null;
      onSpeechBubbleDraggingChange?.(false);
      if (drag.kind === "move") {
        if (!host.allowMove) {
          setLiveDxDy(null);
          return;
        }
        const bubble = list.find((item) => item.id === drag.bubbleId);
        if (bubble == null || onCommitSpeechBubbleMove == null) {
          setLiveDxDy(null);
          return;
        }
        const touchOrder =
          drag.moved || list[list.length - 1]?.id !== bubble.id;
        if (drag.moved) {
          onCommitSpeechBubbleMove(
            bubble.id,
            drag.nextDx,
            drag.nextDy,
            touchOrder,
          );
        } else if (touchOrder) {
          onCommitSpeechBubbleMove(bubble.id, bubble.dx, bubble.dy, true);
        }
        setLiveDxDy(null);
        return;
      }
      const bubble = list.find((item) => item.id === drag.bubbleId);
      if (
        bubble != null &&
        onCommitSpeechBubbleWidth != null &&
        drag.moved
      ) {
        if (drag.widthEdge === "left") {
          onCommitSpeechBubbleWidth(bubble.id, drag.nextWidth, drag.nextDx);
        } else {
          onCommitSpeechBubbleWidth(bubble.id, drag.nextWidth);
        }
      }
      setLiveWidth(null);
      if (drag.widthEdge === "left") {
        setLiveDxDy(null);
      }
    },
    [
      host.allowMove,
      list,
      onCommitSpeechBubbleMove,
      onCommitSpeechBubbleWidth,
      onSpeechBubbleDraggingChange,
    ],
  );

  const cancelBoxDragWithoutCommit = useCallback(
    (pointerId: number) => {
      const drag = boxDragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      boxDragRef.current = null;
      flushSync(() => {
        setLiveDxDy(null);
        setLiveWidth(null);
        onSpeechBubbleDraggingChange?.(false);
      });
    },
    [onSpeechBubbleDraggingChange],
  );

  const applyBoxPointer = useCallback(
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
        cancelBoxDragWithoutCommit(pointerId);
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
      selectionGesture.applyMoveSelection(
        clientX,
        clientY,
        pointerId,
        shiftKey,
        ctrlKey,
        metaKey,
      );
      const drag = boxDragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      if (drag.kind === "move") {
        if (!host.allowMove) return;
        const deltaX = clientX - drag.startX;
        const deltaY = clientY - drag.startY;
        if (
          !drag.moved &&
          Math.hypot(deltaX, deltaY) >= BUBBLE_MOVE_THRESHOLD_PX
        ) {
          drag.moved = true;
          noteSpeechBubblePointerGesture(
            "drag-start",
            {
              pointerId,
              clientX,
              clientY,
              shiftKey,
              ctrlKey,
              metaKey,
            },
            drag.bubbleId,
            null,
          );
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
      const deltaUnscaled = pointerDeltaToUnscaled(
        clientX - drag.startX,
        uiScale,
      );
      if (Math.abs(deltaUnscaled) >= 1 / uiScale) {
        if (!drag.moved) {
          noteSpeechBubblePointerGesture(
            "drag-start",
            {
              pointerId,
              clientX,
              clientY,
              shiftKey,
              ctrlKey,
              metaKey,
            },
            drag.bubbleId,
            null,
          );
        }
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
      cancelBoxDragWithoutCommit,
      host.allowMove,
      selectionGesture,
      uiScale,
    ],
  );

  const applyBoxPointerRef = useRef(applyBoxPointer);
  applyBoxPointerRef.current = applyBoxPointer;
  const finishBoxDragRef = useRef(finishBoxDrag);
  finishBoxDragRef.current = finishBoxDrag;
  const cancelBoxDragWithoutCommitRef = useRef(cancelBoxDragWithoutCommit);
  cancelBoxDragWithoutCommitRef.current = cancelBoxDragWithoutCommit;

  const beginMove = useCallback(
    (bubble: SpeechBubble, event: ReactPointerEvent<HTMLElement>) => {
      if (!host.allowMove) return;
      if (collapsedBubbleIds.has(bubble.id)) return;
      if (!canEditDocument || effectiveEditingId != null) return;
      if (onCommitSpeechBubbleMove == null) return;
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
      boxDragRef.current = {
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
      onSpeechBubbleDraggingChange?.(true);
    },
    [
      canEditDocument,
      collapsedBubbleIds,
      host.allowMove,
      liveDxDy,
      onCommitSpeechBubbleMove,
      onSpeechBubbleDraggingChange,
      captureRegionFromTarget,
      effectiveEditingId,
      selectedBubbleIds,
      selectedTaskIds,
    ],
  );

  const beginWidthResize = useCallback(
    (
      bubble: SpeechBubble,
      event: ReactPointerEvent<HTMLElement>,
      widthEdge: SpeechBubbleWidthEdge,
    ) => {
      if (!host.allowResize || onCommitSpeechBubbleWidth == null) return;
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
      boxDragRef.current = {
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
      onSpeechBubbleDraggingChange?.(true);
    },
    [
      captureRegionFromTarget,
      host.allowResize,
      liveDxDy,
      liveWidth,
      onCommitSpeechBubbleWidth,
      onSpeechBubbleDraggingChange,
      selectedBubbleIds,
      selectedTaskIds,
    ],
  );

  const beginResizeHit = useCallback(
    (bubble: SpeechBubble, event: ReactPointerEvent<HTMLElement>) => {
      const collapsed = collapsedBubbleIds.has(bubble.id);
      const decision = speechBubblePointerDownDecision({
        target: event.target,
        button: event.button,
        bubbleId: bubble.id,
        editingBubbleId: effectiveEditingId,
        linkMode,
        canEditDocument,
        bubbleCollapsed: collapsed,
        bubbleSelected: selectedBubbleIds.includes(bubble.id),
        allowMove: host.allowMove,
        allowResize: host.allowResize,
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
    },
    [
      beginMove,
      beginWidthResize,
      canEditDocument,
      collapsedBubbleIds,
      captureRegionFromTarget,
      effectiveEditingId,
      host.allowMove,
      host.allowResize,
      linkMode,
      selectedBubbleIds,
    ],
  );

  useEffect(() => {
    const finishForPointer = (pointerId: number) => {
      finishBoxDragRef.current(pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      applyBoxPointerRef.current(
        event.clientX,
        event.clientY,
        event.pointerId,
        event.shiftKey,
        event.ctrlKey,
        event.metaKey,
        event.buttons,
      );
    };
    const onPointerUp = (event: PointerEvent) => {
      finishForPointer(event.pointerId);
    };
    const onPointerCancel = (event: PointerEvent) => {
      cancelBoxDragWithoutCommitRef.current(event.pointerId);
    };
    const onLostPointerCapture = (event: PointerEvent) => {
      cancelBoxDragWithoutCommitRef.current(event.pointerId);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("lostpointercapture", onLostPointerCapture);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("lostpointercapture", onLostPointerCapture);
    };
  }, []);

  if (
    !layerVisible ||
    bubblesHidden ||
    paintLayouts.length === 0
  ) {
    return null;
  }

  return (
    <div
      ref={overlayRef}
      className={host.overlayClassName}
      aria-hidden={linkMode}
    >
      <SpeechBubbleTails
        paintLayouts={paintLayouts}
        collapsedBubbleIds={collapsedBubbleIds}
        keyPrefix={tailKeyPrefix}
        tailStrokeWidth={borderPx.tail}
      />
      {paintLayouts.map((layout) => {
        const bubble = layout.bubble;
        const collapsed = collapsedBubbleIds.has(bubble.id);
        const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
        const chrome = speechBubbleChromeStyle(bubble);
        const textTypography = speechBubbleTextTypography(bubble, uiScale);
        const editing =
          host.allowTextEdit && textEdit.editingBubbleId === bubble.id;
        const shellTypography = {
          fontSize: textTypography.fontSize,
          fontWeight: textTypography.fontWeight,
          lineHeight: textTypography.lineHeight,
          ...(textTypography.textAlign != null
            ? { textAlign: textTypography.textAlign }
            : {}),
        };
        const shellStyle = {
          ...(chrome.color != null ? { color: chrome.color } : {}),
          ...shellTypography,
        };
        return (
          <SpeechBubbleBox
            key={bubble.id}
            bubbleId={bubble.id}
            bubbleText={bubble.text}
            collapsed={collapsed}
            selected={selectedBubbleIds.includes(bubble.id)}
            boxLeft={displayBox.left}
            boxTop={displayBox.top}
            boxWidth={displayBox.width}
            boxHeight={displayBox.height}
            chromeStyle={chrome}
            marker={host.marker}
            roundBoxOrigin={host.roundBoxOrigin}
            collapsedHasSidebarBubbleClass={host.collapsedHasSidebarBubbleClass}
            emitAttachDataset={host.emitAttachDataset}
            attachSide={host.emitAttachDataset ? bubble.attach.side : undefined}
            attachRatio={
              host.emitAttachDataset ? bubble.attach.ratio : undefined
            }
            linkMode={linkMode}
            editingBubbleId={effectiveEditingId}
            shellTypography={shellTypography}
            shellColor={chrome.color ?? undefined}
            onToggleCollapsed={(id) => onToggleSpeechBubbleCollapsed?.(id)}
            onSelect={selectBubble}
            onStartEdit={
              host.allowTextEdit ? () => textEdit.startEdit(bubble) : undefined
            }
            onBubbleContextMenu={onBubbleContextMenu}
            showCollapseToggle={host.allowTextEdit ? !editing : true}
            collapsedMarkerProps={
              hoveredBubbleIdRef != null
                ? {
                    onPointerEnter: () =>
                      writeHoveredBubbleIdUnlessLocked(bubble.id),
                    onPointerLeave: () => {
                      if (hoveredBubbleIdRef.current === bubble.id) {
                        hoveredBubbleIdRef.current = null;
                      }
                    },
                  }
                : undefined
            }
            expandedShellProps={
              host.allowTextEdit
                ? {
                    onPointerDown: (event) => {
                      event.stopPropagation();
                      const decision = speechBubblePointerDownDecision({
                        target: event.target,
                        button: event.button,
                        bubbleId: bubble.id,
                        editingBubbleId: effectiveEditingId,
                        linkMode,
                        canEditDocument,
                        bubbleCollapsed: collapsed,
                        bubbleSelected: selectedBubbleIds.includes(bubble.id),
                        allowMove: host.allowMove,
                        allowResize: host.allowResize,
                        listener: "shell",
                      });
                      if (decision.kind === "capture") {
                        captureRegionFromTarget(event, bubble.id, decision.region);
                      }
                    },
                    onPointerEnter: () =>
                      writeHoveredBubbleIdUnlessLocked(bubble.id),
                    onPointerLeave: () => {
                      if (hoveredBubbleIdRef?.current === bubble.id) {
                        hoveredBubbleIdRef.current = null;
                      }
                    },
                  }
                : hoveredBubbleIdRef != null
                  ? {
                      onPointerEnter: () =>
                        writeHoveredBubbleIdUnlessLocked(bubble.id),
                      onPointerLeave: () => {
                        if (hoveredBubbleIdRef.current === bubble.id) {
                          hoveredBubbleIdRef.current = null;
                        }
                      },
                    }
                  : undefined
            }
            expandedBorderTopWidthPx={borderPx.box}
            showResizeHits={
              host.allowResize &&
              canEditDocument &&
              !linkMode &&
              !collapsed
            }
            uiScale={uiScale}
            resizeHitBorderBoxPx={borderPx.box}
            onResizeHitPointerDown={(event) => beginResizeHit(bubble, event)}
          >
            <SpeechBubbleText
              bubbleId={bubble.id}
              text={bubble.text}
              editing={editing}
              draftText={textEdit.draftText}
              shellStyle={shellStyle}
              textTypography={shellTypography}
              uiScale={uiScale}
              layoutWidth={layout.box.width}
              editTextareaRef={textEdit.editTextareaRef}
              onDraftTextChange={textEdit.setDraftText}
              onCommitEdit={textEdit.commitEdit}
              onEditKeyDown={textEdit.onEditKeyDown}
              onTextareaPointerDown={textEdit.bindTextareaPointerDown}
              onMeasure={(height) => {
                const prev = heightByIdRef.current.get(bubble.id);
                if (prev === height) return;
                heightByIdRef.current.set(bubble.id, height);
                bumpMeasure((value) => value + 1);
              }}
              onBodyPointerDown={(event) => {
                const decision = speechBubblePointerDownDecision({
                  target: event.target,
                  button: event.button,
                  bubbleId: bubble.id,
                  editingBubbleId: effectiveEditingId,
                  linkMode,
                  canEditDocument,
                  bubbleCollapsed: collapsed,
                  bubbleSelected: selectedBubbleIds.includes(bubble.id),
                  allowMove: host.allowMove,
                  allowResize: host.allowResize,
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
                  if (linkMode) return;
                  event.stopPropagation();
                  captureRegionFromTarget(event, bubble.id, decision.region);
                }
              }}
            />
          </SpeechBubbleBox>
        );
      })}
      {chartRetargetContext != null && onCommitSpeechBubbleRetarget != null ? (
        <ChartBubbleRetargetChrome
          overlayRef={overlayRef}
          paints={paintLayouts}
          allChartPaints={chartRetargetContext.allChartPaints}
          staticCandidates={retargetStaticCandidates}
          rowRetargetCandidates={rowRetargetCandidates}
          bubbles={bubbles}
          selectedBubbleId={selectedBubbleId}
          collapsedBubbleIds={collapsedBubbleIds}
          uiScale={uiScale}
          tailPreviewStrokeWidth={borderPx.tail}
          canEditDocument={canEditDocument}
          linkMode={linkMode}
          bubblesHidden={bubblesHidden}
          speechBubbleEditingId={speechBubbleEditingId}
          onCommitRetarget={onCommitSpeechBubbleRetarget}
          onDraggingChange={onSpeechBubbleDraggingChange}
          selectedBubbleIds={selectedBubbleIds}
          selectedTaskIds={selectedTaskIds}
          setSelectedBubbleIds={setSelectedBubbleIds}
          clearTaskSelection={clearTaskSelection}
          restoreTaskSelection={restoreTaskSelection}
          commandKey={commandKey}
          onSelectBubble={selectBubble}
        />
      ) : null}
    </div>
  );
}