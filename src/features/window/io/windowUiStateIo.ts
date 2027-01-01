// 責務: ウィンドウの見方の読み書きを Tauri で行う。
import { invoke } from "@tauri-apps/api/core";
import type {
  WindowUiStateRead,
  WindowUiStateWrite,
} from "../model/windowUiStateTypes";

export async function readWindowUiStateViaTauri(): Promise<WindowUiStateRead> {
  return invoke<WindowUiStateRead>("read_window_ui_state");
}

export async function writeWindowUiStateViaTauri(
  state: WindowUiStateWrite,
): Promise<void> {
  await invoke("write_window_ui_state", { state });
}
