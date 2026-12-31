// 責務: 箱の移動、幅変更、押下時の選択記録、ウィンドウの pointer を扱う。

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { pointerDeltaToUnscaled } from "../model/bubbleLayout";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import { speechBubblePointerDownDecision } from "../model/speechBubblePointerDown";
import { singleBubbleActionAllowed } from "../model/speechBubbleSelection";
import {
  BUBBLE_MOVE_THRESHOLD_PX,
  hitTest,
  pointerEventLacksPrimaryButton,
  resizeBubbleWidth,
  type SpeechBubbleWidthEdge,
} from "../model/speechBubbleGesture";
import {
  captureSpeechBubbleSelectionAtPress,
  restoreSpeechBubbleSelectionOnDragEscape,
  useSpeechBubbleDragEscape,
  type SpeechBubbleDragEscapeCancelSnapshot,
  type SpeechBubbleDragEscapeSnapshot,
  type SpeechBubbleSelectionAtPress,
} from "./useSpeechBubbleDragEscape";
import type { SpeechBubbleDragLockSnapshot } from "../model/speechBubbleGesture";
import {
  refreshSpeechBubbleDragInteractionLock,
  useSpeechBubbleDragInteractionLock,
} from "./useSpeechBubbleDragInteractionLock";
import {
  isSelectableBubbleRegion,
  useSpeechBubbleSelectionGesture,
} from "./useSpeechBubbleSelectionGesture";
import type {
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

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

type SelectionGesture = ReturnType<typeof useSpeechBubbleSelectionGesture>;

export function useSpeechBubbleBoxInteraction(options: {
  allowMove: boolean;
  allowResize: boolean;
  list: readonly SpeechBubble[];
  uiScale: number;
  selectedBubbleIds: readonly ScheduleId[];
  selectedTaskIds: readonly ScheduleId[];
  setSelectedBubbleIds: (bubbleIds: ScheduleId[]) => void;
  restoreTaskSelection: (ids: readonly ScheduleId[]) => void;
  selectionGesture: SelectionGesture;
  canEditDocument: boolean;
  linkMode: boolean;
  effectiveEditingId: ScheduleId | null;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  onCommitSpeechBubbleMove?: (
    bubbleId: ScheduleId,
    dx: number,
    dy: number,
    touchOrder: boolean,
  ) => void;
  onCommitSpeechBubbleWidth?: (
    bubbleId: ScheduleId,
    width: number,
    dx?: number,
  ) => void;
  onSpeechBubbleDraggingChange?: (dragging: boolean) => void;
  listenMouseFallback?: boolean;
  refreshLockOnFinish?: boolean;
  refreshLockOnPointerMove?: boolean;
  getAdditionalDragEscapeSnapshot?: () => SpeechBubbleDragEscapeSnapshot;
  onCancelAdditionalDragEscape?: (
    snapshot: SpeechBubbleDragEscapeCancelSnapshot,
  ) => void;
  getAdditionalDragLockSnapshot?: () => SpeechBubbleDragLockSnapshot | null;
  onPointerMoveExtra?: (
    clientX: number,
    clientY: number,
    pointerId: number,
    shiftKey: boolean,
    ctrlKey: boolean,
    metaKey: boolean,
    buttons: number,
    selectedOnMove: boolean,
  ) => void;
  onPointerUpExtra?: (pointerId: number) => void;
  onPointerUpExtraMouse?: () => void;
  onPointerCancelExtra?: (pointerId: number) => void;
  /** box ドラッグ以外で mousemove フォールバックを続けるときの pointerId */
  mouseFallbackPointerId?: () => number | null;
}) {
  const {
    allowMove,
    allowResize,
    list,
    uiScale,
    selectedBubbleIds,
    selectedTaskIds,
    setSelectedBubbleIds,
    restoreTaskSelection,
    selectionGesture,
    canEditDocument,
    linkMode,
    effectiveEditingId,
    collapsedBubbleIds,
    onCommitSpeechBubbleMove,
    onCommitSpeechBubbleWidth,
    onSpeechBubbleDraggingChange,
    listenMouseFallback = false,
    refreshLockOnFinish = false,
    refreshLockOnPointerMove = true,
    getAdditionalDragEscapeSnapshot,
    onCancelAdditionalDragEscape,
    getAdditionalDragLockSnapshot,
    onPointerMoveExtra,
    onPointerUpExtra,
    onPointerUpExtraMouse,
    onPointerCancelExtra,
    mouseFallbackPointerId,
  } = options;

  const getAdditionalDragEscapeSnapshotRef = useRef(
    getAdditionalDragEscapeSnapshot,
  );
  getAdditionalDragEscapeSnapshotRef.current = getAdditionalDragEscapeSnapshot;
  const onCancelAdditionalDragEscapeRef = useRef(onCancelAdditionalDragEscape);
  onCancelAdditionalDragEscapeRef.current = onCancelAdditionalDragEscape;
  const getAdditionalDragLockSnapshotRef = useRef(getAdditionalDragLockSnapshot);
  getAdditionalDragLockSnapshotRef.current = getAdditionalDragLockSnapshot;
  const onPointerMoveExtraRef = useRef(onPointerMoveExtra);
  onPointerMoveExtraRef.current = onPointerMoveExtra;
  const onPointerUpExtraRef = useRef(onPointerUpExtra);
  onPointerUpExtraRef.current = onPointerUpExtra;
  const onPointerUpExtraMouseRef = useRef(onPointerUpExtraMouse);
  onPointerUpExtraMouseRef.current = onPointerUpExtraMouse;
  const onPointerCancelExtraRef = useRef(onPointerCancelExtra);
  onPointerCancelExtraRef.current = onPointerCancelExtra;
  const mouseFallbackPointerIdRef = useRef(mouseFallbackPointerId);
  mouseFallbackPointerIdRef.current = mouseFallbackPointerId;

  const boxDragRef = useRef<BoxDrag | null>(null);
  const [liveDxDy, setLiveDxDy] = useState<{
    id: ScheduleId;
    dx: number;
    dy: number;
  } | null>(null);
  const [liveWidth, setLiveWidth] = useState<{
    id: ScheduleId;
    width: number;
  } | null>(null);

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

  const cancelActiveDragEscape = useCallback(
    (snapshot: SpeechBubbleDragEscapeCancelSnapshot) => {
      if (snapshot.kind === "retarget") {
        onCancelAdditionalDragEscapeRef.current?.(snapshot);
        return;
      }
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

  const getDragEscapeSnapshot = useCallback((): SpeechBubbleDragEscapeSnapshot => {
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
    return getAdditionalDragEscapeSnapshotRef.current?.() ?? null;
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
    if (snapshot.kind === "retarget") {
      return {
        kind: "retarget" as const,
        bubbleId: snapshot.bubbleId,
        retargetActive: snapshot.retargetActive,
      };
    }
    return getAdditionalDragLockSnapshotRef.current?.() ?? null;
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
      if (refreshLockOnFinish) {
        refreshSpeechBubbleDragInteractionLock();
      }
      if (drag.kind === "move") {
        if (!allowMove) {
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
      allowMove,
      list,
      onCommitSpeechBubbleMove,
      onCommitSpeechBubbleWidth,
      onSpeechBubbleDraggingChange,
      refreshLockOnFinish,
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
        onPointerCancelExtraRef.current?.(pointerId);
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
      onPointerMoveExtraRef.current?.(
        clientX,
        clientY,
        pointerId,
        shiftKey,
        ctrlKey,
        metaKey,
        buttons,
        selectedOnMove,
      );
      const drag = boxDragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      if (drag.kind === "move") {
        if (!allowMove) return;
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
        if (refreshLockOnPointerMove) {
          refreshSpeechBubbleDragInteractionLock();
        }
      }
    },
    [
      allowMove,
      cancelBoxDragWithoutCommit,
      refreshLockOnPointerMove,
      selectionGesture,
      uiScale,
    ],
  );

  const clearInProgressBoxDrag = useCallback(() => {
    boxDragRef.current = null;
    setLiveDxDy(null);
    setLiveWidth(null);
    onSpeechBubbleDraggingChange?.(false);
  }, [onSpeechBubbleDraggingChange]);

  const applyBoxPointerRef = useRef(applyBoxPointer);
  applyBoxPointerRef.current = applyBoxPointer;
  const finishBoxDragRef = useRef(finishBoxDrag);
  finishBoxDragRef.current = finishBoxDrag;
  const cancelBoxDragWithoutCommitRef = useRef(cancelBoxDragWithoutCommit);
  cancelBoxDragWithoutCommitRef.current = cancelBoxDragWithoutCommit;

  const beginMove = useCallback(
    (bubble: SpeechBubble, event: ReactPointerEvent<HTMLElement>) => {
      if (!allowMove) return;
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
      allowMove,
      canEditDocument,
      collapsedBubbleIds,
      captureRegionFromTarget,
      effectiveEditingId,
      liveDxDy,
      onCommitSpeechBubbleMove,
      onSpeechBubbleDraggingChange,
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
      if (!allowResize || onCommitSpeechBubbleWidth == null) return;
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
      allowResize,
      captureRegionFromTarget,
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
        allowMove,
        allowResize,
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
      allowMove,
      allowResize,
      beginMove,
      beginWidthResize,
      canEditDocument,
      collapsedBubbleIds,
      captureRegionFromTarget,
      effectiveEditingId,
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
      onPointerUpExtraRef.current?.(event.pointerId);
      finishForPointer(event.pointerId);
    };
    const onMouseMove = (event: MouseEvent) => {
      if (!listenMouseFallback) return;
      const drag = boxDragRef.current;
      const fallbackPointerId = mouseFallbackPointerIdRef.current?.() ?? null;
      if (drag == null && fallbackPointerId == null) return;
      applyBoxPointerRef.current(
        event.clientX,
        event.clientY,
        drag?.pointerId ?? fallbackPointerId!,
        event.shiftKey,
        event.ctrlKey,
        event.metaKey,
        event.buttons,
      );
    };
    const onMouseUp = () => {
      if (!listenMouseFallback) return;
      onPointerUpExtraMouseRef.current?.();
      finishBoxDragRef.current();
    };
    const onPointerCancel = (event: PointerEvent) => {
      onPointerCancelExtraRef.current?.(event.pointerId);
      cancelBoxDragWithoutCommitRef.current(event.pointerId);
    };
    const onLostPointerCapture = (event: PointerEvent) => {
      onPointerCancelExtraRef.current?.(event.pointerId);
      cancelBoxDragWithoutCommitRef.current(event.pointerId);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("lostpointercapture", onLostPointerCapture);
    if (listenMouseFallback) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    }
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("lostpointercapture", onLostPointerCapture);
      if (listenMouseFallback) {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      }
    };
  }, [listenMouseFallback]);

  return {
    liveDxDy,
    liveWidth,
    beginMove,
    beginResizeHit,
    captureRegionFromTarget,
    clearInProgressBoxDrag,
  };
}