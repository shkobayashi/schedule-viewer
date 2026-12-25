// 責務: チャート上の尾付け替えドラッグの状態、ポインター配線、吸着、確定、Esc、操作ロックを扱う。

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { clientOffsetInRect } from "../../../shared/chart-space/model/chartClientMap";
import type { ChartStageRects } from "../../../shared/chart-space/model/chartDateScale";
import {
  sidebarBubbleDisplayBox,
  speechBubbleDxDyPreservingBoxScreenPosition,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  chartBubbleNearRetargetCandidates,
  chartRetargetAnchorPointForCandidate,
  chartRetargetCommitFromCandidate,
  chartRetargetPreviewAnchor,
  chartRowRetargetCandidatesForDraggingBubble,
  resolveChartRetargetSnapHighlight,
  type BubbleSnapAnchor,
} from "../model/chartBubbleRetarget";
import { pointerEventLacksPrimaryButton } from "../model/speechBubbleGesture";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import type { BubbleAttach, ScheduleId, SpeechBubble } from "../../../model/types";
import {
  captureSpeechBubbleSelectionAtPress,
  restoreSpeechBubbleSelectionOnDragEscape,
  useSpeechBubbleDragEscape,
  type SpeechBubbleDragEscapeCancelSnapshot,
  type SpeechBubbleSelectionAtPress,
} from "./useSpeechBubbleDragEscape";
import { useSpeechBubbleDragInteractionLock } from "./useSpeechBubbleDragInteractionLock";
import { singleBubbleActionAllowed } from "../model/speechBubbleSelection";
import { useSpeechBubbleSelectionGesture } from "./useSpeechBubbleSelectionGesture";

function chartRetargetOverlayOriginRect(
  overlayClassName: string,
  stageRects: ChartStageRects | undefined,
): { left: number; top: number } {
  if (stageRects == null) {
    throw new Error("Chart bubble retarget requires stageRects");
  }
  if (overlayClassName === "chart-milestone-bubbles-overlay") {
    const band = stageRects.band;
    if (band == null) {
      throw new Error(
        "Chart milestone bubble retarget requires stageRects.band",
      );
    }
    if (band.left === undefined || band.top === undefined) {
      throw new Error(
        "Chart milestone bubble retarget requires stageRects.band left and top",
      );
    }
    return band;
  }
  if (
    overlayClassName === "chart-bar-bubbles-overlay" ||
    overlayClassName === "chart-link-bubbles-overlay"
  ) {
    const body = stageRects.body;
    if (body == null) {
      throw new Error("Chart bubble retarget requires stageRects.body");
    }
    if (body.left === undefined || body.top === undefined) {
      throw new Error(
        "Chart bubble retarget requires stageRects.body left and top",
      );
    }
    return body;
  }
  throw new Error(
    `Chart bubble retarget does not support overlay ${overlayClassName}`,
  );
}

function chartRetargetRowCandidateYOffset(
  sidebarControlled: unknown,
  overlayClassName: string | undefined,
  stageRects: ChartStageRects | undefined,
): number {
  if (sidebarControlled != null) return 0;
  if (overlayClassName !== "chart-milestone-bubbles-overlay") return 0;
  const band = stageRects?.band;
  const body = stageRects?.body;
  if (band == null || band.top === undefined) {
    throw new Error(
      "Chart milestone row retarget requires stageRects.band top",
    );
  }
  if (body == null || body.top === undefined) {
    throw new Error(
      "Chart milestone row retarget requires stageRects.body top",
    );
  }
  return body.top - band.top;
}

type RetargetDrag = {
  bubbleId: ScheduleId;
  pointerId: number;
  boxLeft: number;
  boxTop: number;
  highlight: BubbleSnapAnchor | null;
  wasSelectedAtDown: boolean;
  selectionAtPress: SpeechBubbleSelectionAtPress;
};

export function useChartBubbleRetargetDrag(options: {
  overlayClassName?: string;
  stageRects?: ChartStageRects;
  sidebarControlled?: unknown;
  allChartPaints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>;
  staticCandidates: readonly BubbleSnapAnchor[];
  rowRetargetCandidates: readonly BubbleSnapAnchor[];
  list: readonly SpeechBubble[];
  selectedBubbleIds: readonly ScheduleId[];
  selectedTaskIds: readonly ScheduleId[];
  setSelectedBubbleIds: (ids: ScheduleId[]) => void;
  clearTaskSelection: () => void;
  restoreTaskSelection: (ids: readonly ScheduleId[]) => void;
  commandKey: boolean;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  uiScale: number;
  canEditDocument: boolean;
  linkMode: boolean;
  bubblesHidden: boolean;
  speechBubbleEditingId: ScheduleId | null;
  onCommitRetarget: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onDraggingChange?: (dragging: boolean) => void;
  onTailHitPointerDown?: (
    layout: SidebarBubblePaintLayout,
    event: ReactPointerEvent<Element>,
  ) => void;
  renderShowRetargetHandle: boolean;
}) {
  const {
    overlayClassName,
    stageRects,
    sidebarControlled,
    allChartPaints,
    staticCandidates,
    rowRetargetCandidates,
    list,
    selectedBubbleIds,
    selectedTaskIds,
    setSelectedBubbleIds,
    clearTaskSelection,
    restoreTaskSelection,
    commandKey,
    collapsedBubbleIds,
    uiScale,
    canEditDocument,
    linkMode,
    bubblesHidden,
    speechBubbleEditingId,
    onCommitRetarget,
    onDraggingChange,
    onTailHitPointerDown,
    renderShowRetargetHandle,
  } = options;

  const dragRef = useRef<RetargetDrag | null>(null);
  const pendingChartRetargetRef = useRef<{
    layout: SidebarBubblePaintLayout;
    collapsed: boolean;
    pointerId: number;
    selectionAtPress: SpeechBubbleSelectionAtPress;
    wasSelectedAtDown: boolean;
  } | null>(null);

  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode,
    selectedBubbleIds,
    selectedTaskIds,
    commandKey,
    setSelectedBubbleIds,
    clearTaskSelection,
  });

  const [retargetActive, setRetargetActive] = useState(false);
  const [retargetHighlight, setRetargetHighlight] =
    useState<BubbleSnapAnchor | null>(null);
  const [staticShown, setStaticShown] = useState<readonly BubbleSnapAnchor[]>(
    [],
  );
  const [rowShown, setRowShown] = useState<readonly BubbleSnapAnchor[]>([]);
  const [bubbleNearShown, setBubbleNearShown] = useState<
    readonly BubbleSnapAnchor[]
  >([]);
  const [retargetPreviewEnd, setRetargetPreviewEnd] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const clearRetargetDragLiveState = useCallback(() => {
    setRetargetActive(false);
    setRetargetHighlight(null);
    setRetargetPreviewEnd(null);
    setStaticShown([]);
    setRowShown([]);
    setBubbleNearShown([]);
    onDraggingChange?.(false);
  }, [onDraggingChange]);

  const cancelActiveDragEscape = useCallback(
    (snapshot: SpeechBubbleDragEscapeCancelSnapshot) => {
      noteSpeechBubblePointerGesture(
        "cancel",
        { pointerId: snapshot.pointerId },
        snapshot.bubbleId,
        null,
      );
      pendingChartRetargetRef.current = null;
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
    [clearRetargetDragLiveState, restoreTaskSelection, setSelectedBubbleIds],
  );

  const getDragEscapeSnapshot = useCallback(() => {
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
    const pending = pendingChartRetargetRef.current;
    if (pending != null) {
      return { kind: "press" as const, pointerId: pending.pointerId };
    }
    return null;
  }, [retargetActive]);

  useSpeechBubbleDragEscape({
    enabled:
      canEditDocument && !linkMode && sidebarControlled == null,
    editingBubbleId: speechBubbleEditingId,
    getSnapshot: getDragEscapeSnapshot,
    onCancelDrag: cancelActiveDragEscape,
    clearSelectionPending: selectionGesture.clearPending,
  });

  const getDragLockSnapshot = useCallback(() => {
    if (sidebarControlled != null) return null;
    const snapshot = getDragEscapeSnapshot();
    if (snapshot == null || snapshot.kind !== "retarget") return null;
    return {
      kind: "retarget" as const,
      bubbleId: snapshot.bubbleId,
      retargetActive: snapshot.retargetActive,
    };
  }, [getDragEscapeSnapshot, sidebarControlled]);

  useSpeechBubbleDragInteractionLock({
    enabled: canEditDocument && !linkMode && sidebarControlled == null,
    getSnapshot: getDragLockSnapshot,
  });

  const pointerInOverlay = useCallback(
    (clientX: number, clientY: number) => {
      if (sidebarControlled != null) {
        throw new Error(
          "Chart bubble retarget pointer mapping is not used for sidebar-controlled chrome",
        );
      }
      const origin = chartRetargetOverlayOriginRect(
        overlayClassName ?? "",
        stageRects,
      );
      return clientOffsetInRect(clientX, clientY, origin);
    },
    [overlayClassName, sidebarControlled, stageRects],
  );

  const rowCandidateYOffset = useCallback(() => {
    return chartRetargetRowCandidateYOffset(
      sidebarControlled,
      overlayClassName,
      stageRects,
    );
  }, [overlayClassName, sidebarControlled, stageRects]);

  const applyDragMove = useCallback(
    (clientX: number, clientY: number, pointerId: number) => {
      const drag = dragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      const draggingBubble = list.find((item) => item.id === drag.bubbleId);
      if (draggingBubble == null) return;
      const pointer = pointerInOverlay(clientX, clientY);
      const bubbleNear = chartBubbleNearRetargetCandidates(
        pointer,
        allChartPaints,
        collapsedBubbleIds,
        drag.bubbleId,
        uiScale,
      );
      const rowCandidates = chartRowRetargetCandidatesForDraggingBubble(
        draggingBubble,
        list,
        rowRetargetCandidates,
      );
      const rowYOffset = rowCandidateYOffset();
      const snap = resolveChartRetargetSnapHighlight(
        pointer,
        staticCandidates,
        bubbleNear,
        rowCandidates,
        draggingBubble,
        list,
        uiScale,
        rowYOffset,
      );
      drag.highlight = snap;
      setRetargetHighlight(snap);
      setRetargetPreviewEnd(
        chartRetargetPreviewAnchor(
          pointer,
          staticCandidates,
          bubbleNear,
          rowCandidates,
          draggingBubble,
          uiScale,
          rowYOffset,
        ),
      );
      setStaticShown(staticCandidates);
      setRowShown(rowCandidates);
      setBubbleNearShown(bubbleNear);
    },
    [
      allChartPaints,
      collapsedBubbleIds,
      list,
      pointerInOverlay,
      rowCandidateYOffset,
      rowRetargetCandidates,
      staticCandidates,
      uiScale,
    ],
  );

  const cancelRetargetDragWithoutCommit = useCallback(
    (pointerId: number) => {
      if (pendingChartRetargetRef.current?.pointerId === pointerId) {
        pendingChartRetargetRef.current = null;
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

  const beginRetargetRef = useRef<
    (
      layout: SidebarBubblePaintLayout,
      collapsed: boolean,
      event: ReactPointerEvent<Element>,
      selectionAtPress: SpeechBubbleSelectionAtPress,
      wasSelectedAtDown: boolean,
    ) => void
  >(() => undefined);

  const beginRetarget = useCallback(
    (
      layout: SidebarBubblePaintLayout,
      collapsed: boolean,
      event: ReactPointerEvent<Element>,
      selectionAtPress: SpeechBubbleSelectionAtPress,
      wasSelectedAtDown: boolean,
    ) => {
      if (event.button !== 0) return;
      if (
        !canEditDocument ||
        linkMode ||
        bubblesHidden ||
        speechBubbleEditingId != null
      ) {
        return;
      }
      event.preventDefault();
      window.getSelection()?.removeAllRanges();
      event.stopPropagation();
      const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
      const pointer = pointerInOverlay(event.clientX, event.clientY);
      const draggingBubble = layout.bubble;
      const bubbleNear = chartBubbleNearRetargetCandidates(
        pointer,
        allChartPaints,
        collapsedBubbleIds,
        draggingBubble.id,
        uiScale,
      );
      const rowCandidates = chartRowRetargetCandidatesForDraggingBubble(
        draggingBubble,
        list,
        rowRetargetCandidates,
      );
      const rowYOffset = rowCandidateYOffset();
      const initialSnap = resolveChartRetargetSnapHighlight(
        pointer,
        staticCandidates,
        bubbleNear,
        rowCandidates,
        draggingBubble,
        list,
        uiScale,
        rowYOffset,
      );
      dragRef.current = {
        bubbleId: draggingBubble.id,
        pointerId: event.pointerId,
        boxLeft: displayBox.left,
        boxTop: displayBox.top,
        highlight: initialSnap,
        wasSelectedAtDown,
        selectionAtPress,
      };
      noteSpeechBubblePointerGesture(
        "drag-start",
        event,
        draggingBubble.id,
        "tail",
      );
      setRetargetActive(true);
      setRetargetHighlight(initialSnap);
      setRetargetPreviewEnd(
        chartRetargetPreviewAnchor(
          pointer,
          staticCandidates,
          bubbleNear,
          rowCandidates,
          draggingBubble,
          uiScale,
          rowYOffset,
        ),
      );
      setStaticShown(staticCandidates);
      setRowShown(rowCandidates);
      setBubbleNearShown(bubbleNear);
      onDraggingChange?.(true);
      if ("setPointerCapture" in event.currentTarget) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    },
    [
      allChartPaints,
      bubblesHidden,
      canEditDocument,
      collapsedBubbleIds,
      linkMode,
      list,
      onDraggingChange,
      pointerInOverlay,
      rowCandidateYOffset,
      rowRetargetCandidates,
      speechBubbleEditingId,
      staticCandidates,
      uiScale,
    ],
  );
  beginRetargetRef.current = beginRetarget;

  const finishDrag = useCallback(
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
      setRetargetActive(false);
      setRetargetHighlight(null);
      setRetargetPreviewEnd(null);
      setStaticShown([]);
      setRowShown([]);
      setBubbleNearShown([]);
      const bubble = list.find((item) => item.id === drag.bubbleId);
      if (bubble == null) return;
      const snap = drag.highlight;
      if (snap == null) return;
      const commit = chartRetargetCommitFromCandidate(snap);
      if (commit == null) return;
      const newAnchor = chartRetargetAnchorPointForCandidate(
        snap,
        allChartPaints,
        rowCandidateYOffset(),
      );
      if (newAnchor == null) return;
      const { dx, dy } = speechBubbleDxDyPreservingBoxScreenPosition({
        boxLeft: drag.boxLeft,
        boxTop: drag.boxTop,
        newAnchorPoint: newAnchor,
        scale: uiScale,
      });
      onCommitRetarget(bubble.id, commit.target, commit.attach, dx, dy);
    },
    [
      allChartPaints,
      list,
      onCommitRetarget,
      onDraggingChange,
      rowCandidateYOffset,
      uiScale,
    ],
  );

  const applyChartPointerMove = useCallback(
    (
      clientX: number,
      clientY: number,
      pointerId: number,
      shiftKey: boolean,
      ctrlKey: boolean,
      metaKey: boolean,
      buttons: number,
    ) => {
      if (pointerEventLacksPrimaryButton(buttons)) {
        cancelRetargetDragWithoutCommit(pointerId);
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
      const pending = pendingChartRetargetRef.current;
      if (
        selectedOnMove &&
        pending != null &&
        pending.pointerId === pointerId &&
        dragRef.current == null
      ) {
        pendingChartRetargetRef.current = null;
        const captureTarget = document.querySelector(
          `.sidebar-bubble-tail-hit[data-bubble-id="${pending.layout.bubble.id}"]`,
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
          pending.layout,
          pending.collapsed,
          pseudoEvent,
          pending.selectionAtPress,
          pending.wasSelectedAtDown,
        );
      }
      applyDragMove(clientX, clientY, pointerId);
    },
    [applyDragMove, cancelRetargetDragWithoutCommit, selectionGesture],
  );

  const applyChartPointerMoveRef = useRef(applyChartPointerMove);
  applyChartPointerMoveRef.current = applyChartPointerMove;
  const finishDragRef = useRef(finishDrag);
  finishDragRef.current = finishDrag;
  const cancelRetargetDragWithoutCommitRef = useRef(cancelRetargetDragWithoutCommit);
  cancelRetargetDragWithoutCommitRef.current = cancelRetargetDragWithoutCommit;

  useEffect(() => {
    if (sidebarControlled != null) return;
    const clearPendingForPointer = (pointerId: number) => {
      if (pendingChartRetargetRef.current?.pointerId === pointerId) {
        pendingChartRetargetRef.current = null;
      }
    };
    const finishForPointer = (pointerId: number) => {
      clearPendingForPointer(pointerId);
      finishDragRef.current(pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      applyChartPointerMoveRef.current(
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
      cancelRetargetDragWithoutCommitRef.current(event.pointerId);
    };
    const onLostPointerCapture = (event: PointerEvent) => {
      cancelRetargetDragWithoutCommitRef.current(event.pointerId);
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
  }, [sidebarControlled]);

  const beginRetargetFromPointer = useCallback(
    (
      renderSelectedLayout: SidebarBubblePaintLayout,
      renderSelectedCollapsed: boolean,
      event: ReactPointerEvent<Element>,
    ) => {
      if (event.button === 0) {
        noteSpeechBubblePointerGesture(
          "press",
          event,
          renderSelectedLayout.bubble.id,
          "tail",
        );
      }
      beginRetarget(
        renderSelectedLayout,
        renderSelectedCollapsed,
        event,
        captureSpeechBubbleSelectionAtPress(selectedBubbleIds, selectedTaskIds),
        selectedBubbleIds.includes(renderSelectedLayout.bubble.id),
      );
    },
    [beginRetarget, selectedBubbleIds, selectedTaskIds],
  );

  const onTailLinePointerDown = useCallback(
    (layout: SidebarBubblePaintLayout, event: ReactPointerEvent<Element>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      window.getSelection()?.removeAllRanges();
      event.stopPropagation();
      const bubbleId = layout.bubble.id;
      const wasSelectedAtDown = selectedBubbleIds.includes(bubbleId);
      if (
        wasSelectedAtDown &&
        renderShowRetargetHandle &&
        !collapsedBubbleIds.has(bubbleId) &&
        singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds)
      ) {
        beginRetargetFromPointer(
          layout,
          collapsedBubbleIds.has(bubbleId),
          event,
        );
        return;
      }
      if (onTailHitPointerDown != null) {
        onTailHitPointerDown(layout, event);
        return;
      }
      selectionGesture.captureOnPointerDown(
        event,
        bubbleId,
        "tail",
        wasSelectedAtDown,
      );
      if (wasSelectedAtDown) {
        if ("setPointerCapture" in event.currentTarget) {
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        return;
      }
      pendingChartRetargetRef.current = {
        layout,
        collapsed: collapsedBubbleIds.has(layout.bubble.id),
        pointerId: event.pointerId,
        selectionAtPress: captureSpeechBubbleSelectionAtPress(
          selectedBubbleIds,
          selectedTaskIds,
        ),
        wasSelectedAtDown: false,
      };
      if ("setPointerCapture" in event.currentTarget) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    },
    [
      beginRetargetFromPointer,
      collapsedBubbleIds,
      onTailHitPointerDown,
      renderShowRetargetHandle,
      selectedBubbleIds,
      selectedTaskIds,
      selectionGesture,
    ],
  );

  const renderRowCandidateYOffset = useMemo(
    () => (sidebarControlled == null && retargetActive ? rowCandidateYOffset() : 0),
    [retargetActive, rowCandidateYOffset, sidebarControlled],
  );

  return {
    retargetActive,
    retargetHighlight,
    staticShown,
    rowShown,
    bubbleNearShown,
    retargetPreviewEnd,
    renderRowCandidateYOffset,
    beginRetargetFromPointer,
    onTailLinePointerDown,
  };
}