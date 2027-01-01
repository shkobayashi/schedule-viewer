// 責務: デスクトップの Tauri 実行かどうかを返す。
import { isTauri } from "@tauri-apps/api/core";

export function readIsTauri(): boolean {
  return isTauri();
}
