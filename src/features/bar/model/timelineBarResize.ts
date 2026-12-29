// 責務: タスク棒リサイズ取っ手の寸法とドラッグ位置から新しい左端・幅を求める純粋な式。
import { TASK_HANDLE_WIDTH } from "../../../model/chartHitTest";

export function timelineBarHandleHeight(barHeight: number): number {
  return Math.max(10, Math.round(barHeight * 0.7));
}

export function timelineBarHandleY(
  barHeight: number,
  handleHeight: number,
): number {
  return barHeight / 2 - handleHeight / 2;
}

export function resizeWidthFromRightHandle(
  handleX: number,
  pxPerDay: number,
): number {
  return Math.max(pxPerDay, handleX + TASK_HANDLE_WIDTH / 2);
}

export function resizeFromLeftHandle(
  groupX: number,
  barWidth: number,
  handleX: number,
  pxPerDay: number,
): { newLeft: number; newW: number } {
  const rightEdge = groupX + barWidth;
  const newLeft = groupX + handleX + TASK_HANDLE_WIDTH / 2;
  const newW = Math.max(pxPerDay, rightEdge - newLeft);
  return { newLeft, newW };
}

export function leftResizeMaxHandleX(
  parentAbsX: number,
  barWidth: number,
  pxPerDay: number,
): number {
  return parentAbsX + barWidth - pxPerDay - TASK_HANDLE_WIDTH / 2;
}

export function rightResizeMinHandleX(
  parentAbsX: number,
  pxPerDay: number,
): number {
  return parentAbsX + pxPerDay - TASK_HANDLE_WIDTH / 2;
}