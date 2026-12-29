// 責務: タスク棒の左右リサイズ取っ手を描き、フックが渡すドラッグハンドラを配線する。
import { Rect } from "react-konva";
import type Konva from "konva";
import type { RefObject } from "react";
import { resizeExclusiveInside } from "../../../model/chartHitTest";
import {
  exclusiveResizeHit,
  swallowResizeClick,
  TASK_BAR_HANDLE_WIDTH,
} from "./timelineBarResizeHit";

const HANDLE_WIDTH = TASK_BAR_HANDLE_WIDTH;

export function TimelineBarResizeHandlePair({
  handleY,
  handleHeight,
  barHeight,
  barWidth,
  fill,
  cornerRadius,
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
}: {
  handleY: number;
  handleHeight: number;
  barHeight: number;
  barWidth: number;
  fill: string;
  cornerRadius?: number;
  leftHandleRef: RefObject<Konva.Rect | null>;
  rightHandleRef: RefObject<Konva.Rect | null>;
  onLeftDragStart: (this: Konva.Node) => void;
  leftDragBoundFunc: (this: Konva.Node, pos: Konva.Vector2d) => Konva.Vector2d;
  onLeftDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onLeftDragEnd: () => void;
  onRightDragStart: (this: Konva.Node) => void;
  rightDragBoundFunc: (this: Konva.Node, pos: Konva.Vector2d) => Konva.Vector2d;
  onRightDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onRightDragEnd: () => void;
}) {
  return (
    <>
      <Rect
        ref={leftHandleRef}
        x={-HANDLE_WIDTH / 2}
        y={handleY}
        width={HANDLE_WIDTH}
        height={handleHeight}
        name="resize-handle"
        fill={fill}
        {...(cornerRadius != null ? { cornerRadius } : {})}
        hitFunc={exclusiveResizeHit(
          barHeight,
          handleY,
          1,
          resizeExclusiveInside(barWidth),
        )}
        draggable
        onClick={swallowResizeClick}
        onTap={swallowResizeClick}
        onDblClick={swallowResizeClick}
        onDblTap={swallowResizeClick}
        onDragStart={onLeftDragStart}
        dragBoundFunc={leftDragBoundFunc}
        onDragMove={onLeftDragMove}
        onDragEnd={onLeftDragEnd}
      />
      <Rect
        ref={rightHandleRef}
        x={barWidth - HANDLE_WIDTH / 2}
        y={handleY}
        width={HANDLE_WIDTH}
        height={handleHeight}
        name="resize-handle"
        fill={fill}
        {...(cornerRadius != null ? { cornerRadius } : {})}
        hitFunc={exclusiveResizeHit(
          barHeight,
          handleY,
          -1,
          resizeExclusiveInside(barWidth),
        )}
        draggable
        onClick={swallowResizeClick}
        onTap={swallowResizeClick}
        onDblClick={swallowResizeClick}
        onDblTap={swallowResizeClick}
        onDragStart={onRightDragStart}
        dragBoundFunc={rightDragBoundFunc}
        onDragMove={onRightDragMove}
        onDragEnd={onRightDragEnd}
      />
    </>
  );
}