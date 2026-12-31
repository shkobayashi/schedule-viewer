// 責務: 選択中タスクに載るリサイズ取っ手オーバーレイを描き、ドラッグで期間を変える。
import { useCallback, useRef } from "react";
import { Group, Rect } from "react-konva";
import type Konva from "konva";
import type { DragBarGeometry } from "../model/dragDates";
import type { ChartPalette } from "../../../shared/design/palette";
import type { Task } from "../../../core/schedule/types";
import { taskBarRectInBody } from "../model/taskBarLayout";
import {
  timelineBarHandleHeight,
  timelineBarHandleY,
} from "../model/timelineBarResize";
import { useTimelineBarResize } from "../hooks/useTimelineBarResize";
import { TimelineBarResizeHandlePair } from "./TimelineBarResizeHandlePair";

export function TimelineResizeHandles({
  task,
  y,
  rowHeight,
  barHeight,
  pxPerDay,
  dateToX,
  onResizeStart,
  onResizeEnd,
  onDragGeometry,
  registerDragCancel,
  chart,
  onTaskContextMenu,
}: {
  task: Task;
  y: number;
  rowHeight: number;
  barHeight: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  onResizeStart: (groupX: number) => void;
  onResizeEnd: (groupX: number, barWidth: number) => void;
  onDragGeometry: (geometry: DragBarGeometry | null) => void;
  registerDragCancel: (cancel: (() => void) | null) => void;
  chart: ChartPalette;
  onTaskContextMenu?: (clientX: number, clientY: number) => void;
}) {
  const barRect = taskBarRectInBody({
    task,
    viewportRowTop: y,
    rowHeight,
    barHeight,
    pxPerDay,
    dateToX,
  });
  const groupX = barRect.x;
  const w = barRect.width;
  const barY = barRect.y;
  const handleHeight = timelineBarHandleHeight(barHeight);
  const handleY = timelineBarHandleY(barHeight, handleHeight);
  const groupRef = useRef<Konva.Group>(null);
  const bgRef = useRef<Konva.Rect>(null);
  const fillRef = useRef<Konva.Rect | null>(null);

  const syncFillWidth = useCallback(
    (barWidth: number) => {
      if (task.progress > 0 && fillRef.current) {
        fillRef.current.width(barWidth * (task.progress / 100));
      }
    },
    [task.progress],
  );

  const getBarWidth = useCallback(
    () => bgRef.current?.width() ?? w,
    [w],
  );

  const setBarWidth = useCallback(
    (width: number) => {
      const bg = bgRef.current;
      if (!bg) return;
      bg.width(width);
      syncFillWidth(width);
    },
    [syncFillWidth],
  );

  const {
    leftHandleRef,
    rightHandleRef,
    onLeftDragStart,
    leftDragBoundFunc,
    onLeftDragMove,
    onLeftDragEnd,
    onRightDragStart,
    rightDragBoundFunc,
    onRightDragMove,
    onRightDragEnd,
  } = useTimelineBarResize({
    taskId: task.id,
    barY,
    barX: groupX,
    pxPerDay,
    handleY,
    groupRef,
    getBarWidth,
    setBarWidth,
    applyMcpCommitGuard: false,
    onResizeStart,
    onResizeEnd,
    onDragGeometry,
    registerDragCancel,
  });

  return (
    <Group
      ref={groupRef}
      x={groupX}
      y={barY}
      onContextMenu={(e) => {
        e.cancelBubble = true;
        e.evt.preventDefault();
        if (onTaskContextMenu == null) return;
        const pos = groupRef.current?.getRelativePointerPosition();
        if (pos == null) return;
        onTaskContextMenu(e.evt.clientX, e.evt.clientY);
      }}
    >
      <Rect ref={bgRef} width={w} height={barHeight} visible={false} />
      {task.progress > 0 ? (
        <Rect
          ref={(node) => {
            fillRef.current = node;
          }}
          width={w * (task.progress / 100)}
          height={barHeight}
          visible={false}
        />
      ) : null}
      <TimelineBarResizeHandlePair
        handleY={handleY}
        handleHeight={handleHeight}
        barHeight={barHeight}
        barWidth={w}
        fill={chart.resizeHandle}
        cornerRadius={2}
        leftHandleRef={leftHandleRef}
        rightHandleRef={rightHandleRef}
        onLeftDragStart={onLeftDragStart}
        leftDragBoundFunc={leftDragBoundFunc}
        onLeftDragMove={onLeftDragMove}
        onLeftDragEnd={onLeftDragEnd}
        onRightDragStart={onRightDragStart}
        rightDragBoundFunc={rightDragBoundFunc}
        onRightDragMove={onRightDragMove}
        onRightDragEnd={onRightDragEnd}
      />
    </Group>
  );
}