// 責務: タスク棒の左右リサイズ取っ手ドラッグと確定・キャンセル・MCP 世代ガードを扱う。
import { useCallback, useRef, type RefObject } from "react";
import type Konva from "konva";
import { readKonvaAbsolutePosition } from "../../../shared/chart-space/components/lockKonvaDragAxis";
import { captureMcpInProgressGeneration } from "../../../model/mcpInProgressInvalidation";
import type { DragBarGeometry } from "../model/dragDates";
import { shouldApplyTimelineDragCommit } from "../model/timelineDragCommit";
import {
  leftResizeMaxHandleX,
  resizeFromLeftHandle,
  resizeWidthFromRightHandle,
  rightResizeMinHandleX,
} from "../model/timelineBarResize";
import { TASK_HANDLE_WIDTH } from "../../../model/chartHitTest";

const HANDLE_WIDTH = TASK_HANDLE_WIDTH;

export type UseTimelineBarResizeOptions = {
  taskId: string;
  barY: number;
  barX: number;
  pxPerDay: number;
  handleY: number;
  groupRef: RefObject<Konva.Group | null>;
  getBarWidth: () => number;
  setBarWidth: (width: number) => void;
  applyMcpCommitGuard: boolean;
  onResizeStart: (groupX: number) => void;
  onResizeEnd: (groupX: number, barWidth: number) => void;
  onDragGeometry: (geometry: DragBarGeometry | null) => void;
  registerDragCancel: (cancel: (() => void) | null) => void;
};

export function useTimelineBarResize({
  taskId,
  barY,
  barX,
  pxPerDay,
  handleY,
  groupRef,
  getBarWidth,
  setBarWidth,
  applyMcpCommitGuard,
  onResizeStart,
  onResizeEnd,
  onDragGeometry,
  registerDragCancel,
}: UseTimelineBarResizeOptions) {
  const leftHandleRef = useRef<Konva.Rect>(null);
  const rightHandleRef = useRef<Konva.Rect>(null);
  const leftMaxXRef = useRef<number | null>(null);
  const resizeAbortedRef = useRef(false);
  const origResizeRef = useRef<{ groupX: number; barWidth: number } | null>(
    null,
  );
  const draggingHandleRef = useRef<Konva.Rect | null>(null);
  const dragCommitEpochRef = useRef(captureMcpInProgressGeneration());

  const getLiveBarWidth = useCallback((): number => {
    return getBarWidth();
  }, [getBarWidth]);

  const cancelResize = useCallback(() => {
    resizeAbortedRef.current = true;
    const orig = origResizeRef.current;
    const g = groupRef.current;
    if (orig && g) {
      g.x(orig.groupX);
      setBarWidth(orig.barWidth);
      leftHandleRef.current?.x(-HANDLE_WIDTH / 2);
      rightHandleRef.current?.x(orig.barWidth - HANDLE_WIDTH / 2);
    }
    draggingHandleRef.current?.stopDrag();
    draggingHandleRef.current = null;
    origResizeRef.current = null;
    registerDragCancel(null);
    onDragGeometry(null);
  }, [groupRef, onDragGeometry, registerDragCancel, setBarWidth]);

  const onLeftDragStart = useCallback(function (this: Konva.Node) {
    const parent = readKonvaAbsolutePosition(this.getParent()!);
    const barWidth = getBarWidth();
    leftMaxXRef.current = leftResizeMaxHandleX(parent.x, barWidth, pxPerDay);
    const g = groupRef.current;
    if (!g) return;
    resizeAbortedRef.current = false;
    origResizeRef.current = { groupX: g.x(), barWidth };
    draggingHandleRef.current = this as Konva.Rect;
    if (applyMcpCommitGuard) {
      dragCommitEpochRef.current = captureMcpInProgressGeneration();
    }
    registerDragCancel(() => cancelResize());
    onDragGeometry({
      taskId,
      kind: "start",
      barLeft: g.x(),
      barWidth,
      barTop: barY,
      originX: g.x(),
    });
  }, [
    applyMcpCommitGuard,
    barY,
    cancelResize,
    getBarWidth,
    groupRef,
    onDragGeometry,
    pxPerDay,
    registerDragCancel,
    taskId,
  ]);

  const leftDragBoundFunc = useCallback(function (this: Konva.Node, pos: Konva.Vector2d) {
    const parent = readKonvaAbsolutePosition(this.getParent()!);
    if (leftMaxXRef.current == null) {
      const barWidth = getBarWidth();
      leftMaxXRef.current = leftResizeMaxHandleX(
        parent.x,
        barWidth,
        pxPerDay,
      );
    }
    return {
      x: Math.min(pos.x, leftMaxXRef.current),
      y: parent.y + handleY,
    };
  }, [getBarWidth, handleY, pxPerDay]);

  const onLeftDragMove = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      const g = groupRef.current;
      if (!g) return;
      const barWidth = getBarWidth();
      const { newLeft, newW } = resizeFromLeftHandle(
        g.x(),
        barWidth,
        e.target.x(),
        pxPerDay,
      );
      g.x(newLeft);
      e.target.x(-HANDLE_WIDTH / 2);
      setBarWidth(newW);
      rightHandleRef.current?.x(newW - HANDLE_WIDTH / 2);
      onDragGeometry({
        taskId,
        kind: "start",
        barLeft: newLeft,
        barWidth: newW,
        barTop: barY,
        originX: newLeft,
      });
      e.target.getLayer()?.batchDraw();
    },
    [barY, getBarWidth, groupRef, onDragGeometry, pxPerDay, setBarWidth, taskId],
  );

  const onLeftDragEnd = useCallback(() => {
    const g = groupRef.current;
    leftMaxXRef.current = null;
    registerDragCancel(null);
    onDragGeometry(null);
    if (resizeAbortedRef.current) {
      resizeAbortedRef.current = false;
      return;
    }
    if (!g) return;
    if (
      applyMcpCommitGuard &&
      !shouldApplyTimelineDragCommit(true, dragCommitEpochRef.current)
    ) {
      cancelResize();
      return;
    }
    onResizeStart(g.x());
  }, [
    applyMcpCommitGuard,
    cancelResize,
    groupRef,
    onDragGeometry,
    onResizeStart,
    registerDragCancel,
  ]);

  const onRightDragStart = useCallback(function (this: Konva.Node) {
    const g = groupRef.current;
    if (!g) return;
    resizeAbortedRef.current = false;
    const barWidth = getBarWidth();
    origResizeRef.current = { groupX: g.x(), barWidth };
    draggingHandleRef.current = this as Konva.Rect;
    if (applyMcpCommitGuard) {
      dragCommitEpochRef.current = captureMcpInProgressGeneration();
    }
    registerDragCancel(() => cancelResize());
    onDragGeometry({
      taskId,
      kind: "end",
      barLeft: g.x(),
      barWidth,
      barTop: barY,
      originX: g.x(),
    });
  }, [
    applyMcpCommitGuard,
    barY,
    cancelResize,
    getBarWidth,
    groupRef,
    onDragGeometry,
    registerDragCancel,
    taskId,
  ]);

  const rightDragBoundFunc = useCallback(function (this: Konva.Node, pos: Konva.Vector2d) {
    const parent = readKonvaAbsolutePosition(this.getParent()!);
    return {
      x: Math.max(pos.x, rightResizeMinHandleX(parent.x, pxPerDay)),
      y: parent.y + handleY,
    };
  }, [handleY, pxPerDay]);

  const onRightDragMove = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      const newW = resizeWidthFromRightHandle(e.target.x(), pxPerDay);
      setBarWidth(newW);
      const barLeft = groupRef.current?.x() ?? barX;
      onDragGeometry({
        taskId,
        kind: "end",
        barLeft,
        barWidth: newW,
        barTop: barY,
        originX: barLeft,
      });
      e.target.getLayer()?.batchDraw();
    },
    [barX, barY, groupRef, onDragGeometry, pxPerDay, setBarWidth, taskId],
  );

  const onRightDragEnd = useCallback(() => {
    const g = groupRef.current;
    registerDragCancel(null);
    onDragGeometry(null);
    if (resizeAbortedRef.current) {
      resizeAbortedRef.current = false;
      return;
    }
    if (!g) return;
    if (
      applyMcpCommitGuard &&
      !shouldApplyTimelineDragCommit(true, dragCommitEpochRef.current)
    ) {
      cancelResize();
      return;
    }
    onResizeEnd(g.x(), getBarWidth());
  }, [
    applyMcpCommitGuard,
    cancelResize,
    getBarWidth,
    groupRef,
    onDragGeometry,
    onResizeEnd,
    registerDragCancel,
  ]);

  return {
    leftHandleRef,
    rightHandleRef,
    cancelResize,
    getLiveBarWidth,
    onLeftDragStart,
    leftDragBoundFunc,
    onLeftDragMove,
    onLeftDragEnd,
    onRightDragStart,
    rightDragBoundFunc,
    onRightDragMove,
    onRightDragEnd,
  };
}