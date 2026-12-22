// 責務: 左一覧の付け替えドラッグの開始、吸着、確定、取り消しを扱う。

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { flushSync } from "react-dom";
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
  sidebarBubbleDisplayBox,
  speechBubbleDxDyPreservingBoxScreenPosition,
  visibleRowRetargetCandidates,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  restoreSpeechBubbleSelectionOnDragEscape,
  type SpeechBubbleDragEscapeCancelSnapshot,
  type SpeechBubbleDragEscapeSnapshot,
  type SpeechBubbleSelectionAtPress,
} from "./useSpeechBubbleDragEscape";
import { refreshSpeechBubbleDragInteractionLock } from "./useSpeechBubbleDragInteractionLock";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import type { BubbleAttach, ScheduleId, SpeechBubble } from "../../../model/types";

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

export function useSidebarBubbleRetarget(options: {
  overlayRef: MutableRefObject<HTMLDivElement | null>;
  paintLayoutMapRef: MutableRefObject<Map<ScheduleId, SidebarBubblePaintLayout>>;
  list: readonly SpeechBubble[];
  uiScale: number;
  canEditDocument: boolean;
  linkMode: boolean;
  editingBubbleId: ScheduleId | null;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  rowRetargetCandidates: ReturnType<typeof visibleRowRetargetCandidates>;
  chartBarRetargetCandidates: readonly BubbleSnapAnchor[];
  selectedBubbleIds: readonly ScheduleId[];
  selectedTaskIds: readonly ScheduleId[];
  setSelectedBubbleIds: (bubbleIds: ScheduleId[]) => void;
  restoreTaskSelection: (ids: readonly ScheduleId[]) => void;
  onCommitBubbleRetarget: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onDraggingChange?: (dragging: boolean) => void;
  onSidebarChartBarRetargetChange?: (state: {
    active: boolean;
    highlight: BubbleSnapAnchor | null;
  }) => void;
}) {
  const {
    overlayRef,
    paintLayoutMapRef,
    list,
    uiScale,
    canEditDocument,
    linkMode,
    editingBubbleId,
    collapsedBubbleIds,
    rowRetargetCandidates,
    chartBarRetargetCandidates,
    setSelectedBubbleIds,
    restoreTaskSelection,
    onCommitBubbleRetarget,
    onDraggingChange,
    onSidebarChartBarRetargetChange,
  } = options;
  void options.selectedBubbleIds;
  void options.selectedTaskIds;

  const dragRef = useRef<RetargetDrag | null>(null);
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
  const pendingRetargetRef = useRef<{
    bubble: SpeechBubble;
    layout: SidebarBubblePaintLayout;
    collapsed: boolean;
    pointerId: number;
    wasSelectedAtDown: boolean;
    selectionAtPress: SpeechBubbleSelectionAtPress;
  } | null>(null);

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
    [overlayRef],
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
      paintLayoutMapRef,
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
      paintLayoutMapRef,
      pointerPositionInOverlay,
      uiScale,
    ],
  );

  const clearPendingForPointer = useCallback((pointerId: number) => {
    if (pendingRetargetRef.current?.pointerId === pointerId) {
      pendingRetargetRef.current = null;
    }
  }, []);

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
    const paintLayoutMap = paintLayoutMapRef.current;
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

  return {
    dragRef,
    pendingRetargetRef,
    retargetActive,
    retargetHighlight,
    retargetPreviewEnd,
    retargetBubbleCandidates,
    beginRetarget,
    clearRetargetLiveState,
    getAdditionalDragEscapeSnapshot,
    cancelRetargetDragEscape,
    onRetargetPointerMoveExtra,
    finishRetargetDrag,
    cancelRetargetWithoutCommit,
    clearPendingForPointer,
  };
}