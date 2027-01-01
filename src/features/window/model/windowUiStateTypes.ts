// 責務: ウィンドウの見方の読み書きの型を持つ。
import type { ScheduleId } from "../../../core/schedule/types";

export type WindowUiStateRead = {
  pxPerDay: number | null;
  scrollX: number | null;
  scrollY: number | null;
  selectedTaskIds: ScheduleId[];
  lineageTaskId: ScheduleId | null;
};

export type WindowUiStateWrite = {
  pxPerDay: number;
  scrollX: number;
  scrollY: number;
  selectedTaskIds: ScheduleId[];
  lineageTaskId: ScheduleId | null;
};
