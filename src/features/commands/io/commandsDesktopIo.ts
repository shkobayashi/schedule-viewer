// 責務: デスクトップ実行かどうかと、現在のウィンドウを閉じる操作を扱う。

import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export function isCommandsDesktopRuntime(): boolean {
  return isTauri();
}

export async function closeCommandsCurrentWindow(): Promise<void> {
  await getCurrentWindow().close();
}
