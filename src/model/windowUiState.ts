import { invoke } from "@tauri-apps/api/core";
import type { ScheduleId } from "../core/schedule/types";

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

export async function readWindowUiStateViaTauri(): Promise<WindowUiStateRead> {
  return invoke<WindowUiStateRead>("read_window_ui_state");
}

export async function writeWindowUiStateViaTauri(
  state: WindowUiStateWrite,
): Promise<void> {
  await invoke("write_window_ui_state", { state });
}