// 責務: デスクトップ版のアプリ版番号を Tauri から読む。
import { getVersion } from "@tauri-apps/api/app";

export function getAppVersion(): Promise<string> {
  return getVersion();
}
