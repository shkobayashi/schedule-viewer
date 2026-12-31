// 責務: タスク棒本体のポインタ移動ドラッグと確定・キャンセル・MCP 世代ガードを扱う。
import { useCallback, useEffect, useRef, type RefObject } from "react";
import type Konva from "konva";
import { TASK_DRAG_THRESHOLD_PX } from "../../../model/chartHitTest";
import { captureMcpInProgressGeneration } from "../../../model/mcpInProgressInvalidation";
import { chartDaysToPx } from "../../../shared/chart-space/model/chartDateScale";
import { dragMoveDeltaDays, type DragBarGeometry } from "../model/dragDates";
import { shouldApplyTimelineDragCommit } from "../model/timelineDragCommit";
import type { ScheduleId } from "../../../core/schedule/types";

export type UseTimelineTaskBarMoveOptions = {
  taskId: ScheduleId;
  barY: number;
  barWidth: number;
  pxPerDay: number;
  groupRef: RefObject<Konva.Group | null>;
  selected: boolean;
  selectedTaskIds: ReadonlySet<ScheduleId>;
  selectedBubbleIds: readonly ScheduleId[];
  onSelect: (e: Konva.KonvaEventObject<MouseEvent>) => void;
  onDragMoved: () => void;
  onMoveTask: (deltaDays: number, taskIds: readonly ScheduleId[]) => void;
  onDragGeometry: (geometry: DragBarGeometry | null) => void;
  registerDragCancel: (cancel: (() => void) | null) => void;
};

export function useTimelineTaskBarMove({
  taskId,
  barY,
  barWidth,
  pxPerDay,
  groupRef,
  selected,
  selectedTaskIds,
  selectedBubbleIds,
  onSelect,
  onDragMoved,
  onMoveTask,
  onDragGeometry,
  registerDragCancel,
}: UseTimelineTaskBarMoveOptions) {
  const origXRef = useRef(0);
  const movePendingRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    captureTarget: Element;
  } | null>(null);
  const moveDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    originBarX: number;
    captureTarget: Element;
    detach: () => void;
  } | null>(null);
  const moveTargetIdsRef = useRef<readonly ScheduleId[]>([taskId]);
  const blockOpenEditRef = useRef(false);
  const dragCommitEpochRef = useRef(captureMcpInProgressGeneration());

  const finishPointerMove = useCallback(
    (commit: boolean) => {
      const drag = moveDragRef.current;
      const node = groupRef.current;
      let shouldCommit = commit;
      if (drag) {
        drag.detach();
        if (drag.captureTarget.hasPointerCapture(drag.pointerId)) {
          drag.captureTarget.releasePointerCapture(drag.pointerId);
        }
        moveDragRef.current = null;
      }
      registerDragCancel(null);
      if (!node) {
        onDragGeometry(null);
        return;
      }
      if (shouldCommit) {
        shouldCommit = shouldApplyTimelineDragCommit(
          true,
          dragCommitEpochRef.current,
        );
      }
      if (shouldCommit) {
        const delta = dragMoveDeltaDays(origXRef.current, node.x(), pxPerDay);
        node.position({
          x: origXRef.current + chartDaysToPx(delta, pxPerDay),
          y: barY,
        });
        if (delta !== 0) onMoveTask(delta, moveTargetIdsRef.current);
      } else {
        node.position({ x: origXRef.current, y: barY });
      }
      onDragGeometry(null);
      node.getLayer()?.batchDraw();
    },
    [barY, groupRef, onDragGeometry, onMoveTask, pxPerDay, registerDragCancel],
  );

  const cancelMove = useCallback(() => {
    finishPointerMove(false);
  }, [finishPointerMove]);

  useEffect(() => {
    return () => registerDragCancel(null);
  }, [registerDragCancel]);

  const beginPointerMove = useCallback(
    (
      pointerId: number,
      startClientX: number,
      captureTarget: Element,
    ) => {
      const node = groupRef.current;
      if (!node || moveDragRef.current) return;
      if (
        selectedBubbleIds.length > 0 &&
        selectedTaskIds.has(taskId)
      ) {
        return;
      }
      moveTargetIdsRef.current =
        selectedTaskIds.has(taskId) && selectedTaskIds.size > 1
          ? [...selectedTaskIds]
          : [taskId];
      origXRef.current = node.x();
      dragCommitEpochRef.current = captureMcpInProgressGeneration();
      try {
        captureTarget.setPointerCapture(pointerId);
      } catch {
        // キャプチャできないときは window の監視だけで続ける。
      }
      registerDragCancel(() => cancelMove());
      const reportGeometry = (barLeft: number) => {
        onDragGeometry({
          taskId,
          kind: "move",
          barLeft,
          barWidth,
          barTop: barY,
          originX: origXRef.current,
        });
      };
      reportGeometry(origXRef.current);
      const onMove = (evt: PointerEvent) => {
        const drag = moveDragRef.current;
        if (!drag || evt.pointerId !== drag.pointerId) return;
        const dx = evt.clientX - drag.startClientX;
        const nextX = drag.originBarX + dx;
        node.x(nextX);
        reportGeometry(nextX);
        node.getLayer()?.batchDraw();
      };
      const onUp = (evt: PointerEvent) => {
        if (evt.pointerId !== pointerId) return;
        finishPointerMove(true);
      };
      const onCancel = (evt: PointerEvent) => {
        if (evt.pointerId !== pointerId) return;
        finishPointerMove(false);
      };
      const detach = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
      };
      moveDragRef.current = {
        pointerId,
        startClientX,
        originBarX: origXRef.current,
        captureTarget,
        detach,
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [
      barWidth,
      barY,
      cancelMove,
      finishPointerMove,
      groupRef,
      onDragGeometry,
      registerDragCancel,
      selectedBubbleIds,
      selectedTaskIds,
      taskId,
    ],
  );

  const onBodyPointerDown = useCallback(
    (e: Konva.KonvaEventObject<PointerEvent>) => {
      if (e.evt.button !== 0) return;
      e.cancelBubble = true;
      blockOpenEditRef.current =
        selected && selectedTaskIds.size > 1;
      const captureTarget = e.target.getStage()?.content;
      if (!captureTarget) return;
      movePendingRef.current = {
        pointerId: e.evt.pointerId,
        startX: e.evt.clientX,
        startY: e.evt.clientY,
        captureTarget,
      };
      const onMove = (evt: PointerEvent) => {
        const pending = movePendingRef.current;
        if (!pending || evt.pointerId !== pending.pointerId) return;
        const dx = evt.clientX - pending.startX;
        const dy = evt.clientY - pending.startY;
        if (Math.hypot(dx, dy) < TASK_DRAG_THRESHOLD_PX) return;
        const { pointerId, startX, captureTarget: target } = pending;
        movePendingRef.current = null;
        if (!selected) {
          onSelect({
            evt: {
              shiftKey: false,
              metaKey: false,
              ctrlKey: false,
            },
          } as Konva.KonvaEventObject<MouseEvent>);
        }
        onDragMoved();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        beginPointerMove(pointerId, startX, target);
      };
      const onUp = (evt: PointerEvent) => {
        const pending = movePendingRef.current;
        if (!pending || evt.pointerId !== pending.pointerId) return;
        movePendingRef.current = null;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [
      beginPointerMove,
      onDragMoved,
      onSelect,
      selected,
      selectedTaskIds,
    ],
  );

  return {
    onBodyPointerDown,
    blockOpenEditRef,
  };
}