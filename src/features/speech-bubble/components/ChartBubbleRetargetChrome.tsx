// 責務: 尾の付け替え当たりと候補を描き、ドラッグして離した位置で付け替えを確定する。

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { EXPLANATION_OVERLAY_CAPTURE_ATTR } from "../../../model/captureMainForMcp";
import {
  bubbleRetargetHitSize,
  bubbleRetargetTailHitStrokeWidth,
  sidebarBubbleDisplayBox,
  speechBubbleDxDyPreservingBoxScreenPosition,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  CHART_BUBBLE_RETARGET_CANDIDATE_SIZE_BASE,
  CHART_BUBBLE_RETARGET_HANDLE_SIZE_BASE,
  chartBubbleNearRetargetCandidates,
  chartRetargetAnchorPointForCandidate,
  chartRetargetCandidateStyle,
  chartRetargetCommitFromCandidate,
  chartRetargetHandleStyle,
  chartRetargetPreviewAnchor,
  chartRowRetargetCandidatesForDraggingBubble,
  isChartSpeechBubbleTarget,
  rootChartSpeechBubbleTarget,
  resolveChartRetargetSnapHighlight,
  type BubbleSnapAnchor,
  type SidebarRetargetSnapHighlight,
} from "../model/chartBubbleRetarget";
import { speechBubblesById } from "../model/bubbleGraph";
import {
  captureSpeechBubbleSelectionAtPress,
  restoreSpeechBubbleSelectionOnDragEscape,
  useSpeechBubbleDragEscape,
  type SpeechBubbleDragEscapeCancelSnapshot,
  type SpeechBubbleSelectionAtPress,
} from "../hooks/useSpeechBubbleDragEscape";
import { useSpeechBubbleDragInteractionLock } from "../hooks/useSpeechBubbleDragInteractionLock";
import { useSpeechBubbleSelectionGesture } from "../hooks/useSpeechBubbleSelectionGesture";
import { pointerEventLacksPrimaryButton } from "../model/speechBubbleGesture";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
} from "../model/speechBubbleSelection";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import { clientOffsetInRect } from "../../../shared/chart-space/model/chartClientMap";
import type { ChartStageRects } from "../../../shared/chart-space/model/chartDateScale";
import type { BubbleAttach, ScheduleId, SpeechBubble } from "../../../model/types";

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
  sidebarControlled: SidebarControlledBubbleRetarget | undefined,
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

function chartRetargetCandidateStyleWithRound(
  x: number,
  y: number,
  uiScale: number,
  round = true,
): { left: number; top: number; width: number; height: number } {
  const size = CHART_BUBBLE_RETARGET_CANDIDATE_SIZE_BASE * uiScale;
  const left = x - size / 2;
  const top = y - size / 2;
  return {
    left: round ? Math.round(left) : left,
    top: round ? Math.round(top) : top,
    width: size,
    height: size,
  };
}

function chartRetargetHandleStyleWithRound(
  anchorPoint: { x: number; y: number },
  uiScale: number,
  round = true,
): { left: number; top: number; width: number; height: number } {
  const size = CHART_BUBBLE_RETARGET_HANDLE_SIZE_BASE * uiScale;
  const left = anchorPoint.x - size / 2;
  const top = anchorPoint.y - size / 2;
  return {
    left: round ? Math.round(left) : left,
    top: round ? Math.round(top) : top,
    width: size,
    height: size,
  };
}

export type SidebarControlledBubbleRetarget = {
  showRetargetHandle: boolean;
  retargetActive: boolean;
  retargetHighlight: SidebarRetargetSnapHighlight | null;
  retargetPreviewEnd: { x: number; y: number } | null;
  rowCandidates: readonly BubbleSnapAnchor[];
  bubbleCandidates: readonly BubbleSnapAnchor[];
  selectedLayout: SidebarBubblePaintLayout | null;
  selectedCollapsed: boolean;
  onBeginRetarget: (event: ReactPointerEvent<Element>) => void;
};

type ChartBubbleRetargetChromeProps = {
  overlayRef: RefObject<HTMLDivElement | null>;
  overlayClassName?: string;
  stageRects?: ChartStageRects;
  paints: readonly SidebarBubblePaintLayout[];
  allChartPaints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>;
  staticCandidates: readonly BubbleSnapAnchor[];
  rowRetargetCandidates: readonly BubbleSnapAnchor[];
  bubbles: readonly SpeechBubble[] | undefined;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  setSelectedBubbleIds?: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection?: () => void;
  restoreTaskSelection?: (ids: readonly ScheduleId[]) => void;
  commandKey?: boolean;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  uiScale: number;
  tailPreviewStrokeWidth?: number;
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
  sidebarControlled?: SidebarControlledBubbleRetarget;
  onTailHitPointerDown?: (
    layout: SidebarBubblePaintLayout,
    event: ReactPointerEvent<Element>,
  ) => void;
  onSelectBubble?: (bubbleId: ScheduleId | null) => void;
};

type RetargetDrag = {
  bubbleId: ScheduleId;
  pointerId: number;
  boxLeft: number;
  boxTop: number;
  highlight: BubbleSnapAnchor | null;
  wasSelectedAtDown: boolean;
  selectionAtPress: SpeechBubbleSelectionAtPress;
};

export function ChartBubbleRetargetChrome({
  overlayRef: _overlayRef,
  overlayClassName,
  stageRects,
  paints,
  allChartPaints,
  staticCandidates,
  rowRetargetCandidates,
  bubbles,
  selectedBubbleId,
  selectedBubbleIds: selectedBubbleIdsProp,
  selectedTaskIds = [],
  setSelectedBubbleIds: setSelectedBubbleIdsProp,
  clearTaskSelection = () => undefined,
  restoreTaskSelection = () => undefined,
  commandKey = false,
  collapsedBubbleIds,
  uiScale,
  tailPreviewStrokeWidth = 1.5,
  canEditDocument,
  linkMode,
  bubblesHidden,
  speechBubbleEditingId,
  onCommitRetarget,
  onDraggingChange,
  sidebarControlled,
  onTailHitPointerDown,
  onSelectBubble,
}: ChartBubbleRetargetChromeProps) {
  void _overlayRef;
  const dragRef = useRef<RetargetDrag | null>(null);
  const pendingChartRetargetRef = useRef<{
    layout: SidebarBubblePaintLayout;
    collapsed: boolean;
    pointerId: number;
    selectionAtPress: SpeechBubbleSelectionAtPress;
    wasSelectedAtDown: boolean;
  } | null>(null);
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
      onSelectBubble?.(ids.length === 1 ? ids[0]! : null);
    },
    [onSelectBubble, setSelectedBubbleIdsProp],
  );
  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode,
    selectedBubbleIds,
    selectedTaskIds,
    commandKey,
    setSelectedBubbleIds,
    clearTaskSelection,
  });
  const soleSelectedId = soleSelectedBubbleId(selectedBubbleIds);

  const beginRetargetRef = useRef<
    (
      layout: SidebarBubblePaintLayout,
      collapsed: boolean,
      event: ReactPointerEvent<Element>,
      selectionAtPress: SpeechBubbleSelectionAtPress,
      wasSelectedAtDown: boolean,
    ) => void
  >(() => undefined);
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
  }, [
    onDraggingChange,
    setBubbleNearShown,
    setRetargetActive,
    setRetargetHighlight,
    setRetargetPreviewEnd,
    setRowShown,
    setStaticShown,
  ]);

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

  const paintList = paints;
  const list = useMemo(() => bubbles ?? [], [bubbles]);

  const selectedLayout =
    soleSelectedId != null
      ? paintList.find((layout) => layout.bubble.id === soleSelectedId) ?? null
      : null;
  const selectedBubble =
    soleSelectedId != null
      ? list.find((item) => item.id === soleSelectedId) ?? null
      : null;
  const selectedCollapsed =
    soleSelectedId != null && collapsedBubbleIds.has(soleSelectedId);

  const selectedIsChartRoot = (() => {
    if (selectedBubble == null) return false;
    const root = rootChartSpeechBubbleTarget(
      selectedBubble,
      speechBubblesById(list),
    );
    return root != null && isChartSpeechBubbleTarget(root);
  })();

  const showRetargetHandle =
    canEditDocument &&
    !linkMode &&
    !bubblesHidden &&
    speechBubbleEditingId == null &&
    selectedLayout != null &&
    selectedIsChartRoot &&
    singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds);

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
      setBubbleNearShown,
      setRetargetHighlight,
      setRetargetPreviewEnd,
      setRowShown,
      setStaticShown,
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
      setBubbleNearShown,
      setRetargetActive,
      setRetargetHighlight,
      setRetargetPreviewEnd,
      setRowShown,
      setStaticShown,
      uiScale,
    ],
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

  const beginRetarget = (
    layout: SidebarBubblePaintLayout,
    collapsed: boolean,
    event: ReactPointerEvent<Element>,
    selectionAtPress: SpeechBubbleSelectionAtPress,
    wasSelectedAtDown: boolean,
  ) => {
    if (event.button !== 0) return;
    if (!canEditDocument || linkMode || bubblesHidden || speechBubbleEditingId != null) {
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
  };
  beginRetargetRef.current = beginRetarget;

  const renderShowRetargetHandle =
    sidebarControlled?.showRetargetHandle ?? showRetargetHandle;
  const renderRetargetActive =
    sidebarControlled?.retargetActive ?? retargetActive;
  const renderRetargetHighlight =
    sidebarControlled?.retargetHighlight ?? retargetHighlight;
  const renderRetargetPreviewEnd =
    sidebarControlled?.retargetPreviewEnd ?? retargetPreviewEnd;
  const renderSelectedLayout =
    sidebarControlled?.selectedLayout ?? selectedLayout;
  const renderSelectedCollapsed =
    sidebarControlled?.selectedCollapsed ?? selectedCollapsed;
  const onRetargetPointerDown =
    sidebarControlled?.onBeginRetarget ?? null;

  const renderRowCandidateYOffset =
    sidebarControlled == null && renderRetargetActive ? rowCandidateYOffset() : 0;

  const handleStyle =
    renderSelectedLayout != null
      ? sidebarControlled != null
        ? chartRetargetHandleStyleWithRound(
            renderSelectedLayout.anchorPoint,
            uiScale,
            false,
          )
        : chartRetargetHandleStyle(renderSelectedLayout.anchorPoint, uiScale)
      : null;

  const beginRetargetFromPointer = (event: ReactPointerEvent<Element>) => {
    if (event.button === 0 && renderSelectedLayout != null) {
      noteSpeechBubblePointerGesture(
        "press",
        event,
        renderSelectedLayout.bubble.id,
        "tail",
      );
    }
    if (onRetargetPointerDown != null) {
      onRetargetPointerDown(event);
      return;
    }
    if (renderSelectedLayout == null) return;
    beginRetarget(
      renderSelectedLayout,
      renderSelectedCollapsed,
      event,
      captureSpeechBubbleSelectionAtPress(selectedBubbleIds, selectedTaskIds),
      selectedBubbleIds.includes(renderSelectedLayout.bubble.id),
    );
  };

  const tailHitStrokeWidthForBubble = (bubbleId: ScheduleId) =>
    selectedBubbleIds.includes(bubbleId) &&
    (renderShowRetargetHandle || renderRetargetActive)
      ? bubbleRetargetTailHitStrokeWidth(uiScale)
      : tailPreviewStrokeWidth;

  const showExpandedTailHits = !bubblesHidden && !linkMode;

  const onTailLinePointerDown = (
    layout: SidebarBubblePaintLayout,
    event: ReactPointerEvent<Element>,
  ) => {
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
      beginRetargetFromPointer(event);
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
  };

  return (
    <>
      {showExpandedTailHits ? (
        <svg className="sidebar-bubble-retarget-interaction" aria-hidden>
          {paintList.map((layout) => {
            if (collapsedBubbleIds.has(layout.bubble.id)) return null;
            return (
              <line
                key={`tail-hit-${layout.bubble.id}`}
                className="sidebar-bubble-tail-hit"
                data-bubble-id={layout.bubble.id}
                x1={layout.anchorPoint.x}
                y1={layout.anchorPoint.y}
                x2={layout.tailEnd.x}
                y2={layout.tailEnd.y}
                strokeWidth={tailHitStrokeWidthForBubble(layout.bubble.id)}
                vectorEffect="non-scaling-stroke"
                style={{ pointerEvents: "stroke", userSelect: "none" }}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                onPointerDown={(event) => onTailLinePointerDown(layout, event)}
              />
            );
          })}
        </svg>
      ) : null}
      {sidebarControlled != null && renderRetargetActive
        ? sidebarControlled.rowCandidates.map((anchor) => {
            const active =
              renderRetargetHighlight != null &&
              renderRetargetHighlight.key === anchor.key;
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={chartRetargetCandidateStyleWithRound(
                  anchor.x,
                  anchor.y,
                  uiScale,
                  false,
                )}
              />
            );
          })
        : null}
      {sidebarControlled != null && renderRetargetActive
        ? sidebarControlled.bubbleCandidates.map((anchor) => (
            <div
              key={anchor.key}
              className={`sidebar-bubble-retarget-candidate${
                renderRetargetHighlight != null &&
                renderRetargetHighlight.key === anchor.key
                  ? " active"
                  : ""
              }`}
              {...anchor.dataset}
              {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
              style={chartRetargetCandidateStyleWithRound(
                anchor.x,
                anchor.y,
                uiScale,
                false,
              )}
            />
          ))
        : null}
      {sidebarControlled == null && renderRetargetActive
        ? rowShown.map((anchor) => {
            const active =
              retargetHighlight != null && retargetHighlight.key === anchor.key;
            const pos = chartRetargetCandidateStyle(
              anchor.x,
              anchor.y + renderRowCandidateYOffset,
              uiScale,
            );
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={pos}
              />
            );
          })
        : null}
      {sidebarControlled == null && renderRetargetActive
        ? staticShown.map((anchor) => {
            const active =
              retargetHighlight != null && retargetHighlight.key === anchor.key;
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={chartRetargetCandidateStyle(
                  anchor.x,
                  anchor.y,
                  uiScale,
                )}
              />
            );
          })
        : null}
      {sidebarControlled == null && renderRetargetActive
        ? bubbleNearShown.map((anchor) => {
            const active =
              retargetHighlight != null && retargetHighlight.key === anchor.key;
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={chartRetargetCandidateStyle(
                  anchor.x,
                  anchor.y,
                  uiScale,
                )}
              />
            );
          })
        : null}
      {renderShowRetargetHandle &&
      renderSelectedLayout != null &&
      handleStyle != null ? (
        <>
          <svg className="sidebar-bubble-retarget-interaction" aria-hidden>
            {renderRetargetActive &&
            renderRetargetPreviewEnd != null &&
            !renderSelectedCollapsed ? (
              <line
                className="sidebar-bubble-tail-preview"
                x1={renderRetargetPreviewEnd.x}
                y1={renderRetargetPreviewEnd.y}
                x2={renderSelectedLayout.tailEnd.x}
                y2={renderSelectedLayout.tailEnd.y}
                strokeWidth={tailPreviewStrokeWidth}
                style={{ strokeWidth: `${tailPreviewStrokeWidth}px` }}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
              />
            ) : null}
          </svg>
          <div
            className="sidebar-bubble-retarget-hit"
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
            style={{
              left:
                renderSelectedLayout.anchorPoint.x -
                bubbleRetargetHitSize(uiScale) / 2,
              top:
                renderSelectedLayout.anchorPoint.y -
                bubbleRetargetHitSize(uiScale) / 2,
              width: bubbleRetargetHitSize(uiScale),
              height: bubbleRetargetHitSize(uiScale),
            }}
            onPointerDown={beginRetargetFromPointer}
          />
          <div
            className="sidebar-bubble-retarget-handle"
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
            style={handleStyle}
            onPointerDown={beginRetargetFromPointer}
          />
        </>
      ) : null}
      {renderRetargetActive &&
      renderSelectedLayout != null &&
      renderRetargetPreviewEnd != null &&
      !renderSelectedCollapsed &&
      !renderShowRetargetHandle ? (
        <svg className="sidebar-bubble-retarget-interaction" aria-hidden>
          <line
            className="sidebar-bubble-tail-preview"
            x1={renderRetargetPreviewEnd.x}
            y1={renderRetargetPreviewEnd.y}
            x2={renderSelectedLayout.tailEnd.x}
            y2={renderSelectedLayout.tailEnd.y}
            strokeWidth={tailPreviewStrokeWidth}
            style={{ strokeWidth: `${tailPreviewStrokeWidth}px` }}
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
          />
        </svg>
      ) : null}
    </>
  );
}