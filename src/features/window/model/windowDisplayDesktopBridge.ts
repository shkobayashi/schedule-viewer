// 責務: デスクトップ版の表示状態の控えを持つ。
import { isTauri } from "@tauri-apps/api/core";
import type { WindowDisplayState } from "./windowDisplayTypes";

let desktopCache: WindowDisplayState | null = null;
let desktopHydrated = false;
let persistListener: ((state: WindowDisplayState) => void) | null = null;

export function registerWindowDisplayPersistListener(
  listener: ((state: WindowDisplayState) => void) | null,
): void {
  persistListener = listener;
}

export function patchDesktopWindowDisplay(
  partial: Partial<WindowDisplayState>,
): void {
  if (!isTauri() || !desktopHydrated || !desktopCache) return;
  desktopCache = { ...desktopCache, ...partial };
  persistListener?.(desktopCache);
}

export function isDesktopWindowDisplayHydrated(): boolean {
  return isTauri() && desktopHydrated;
}

export function getDesktopWindowDisplayCache(): WindowDisplayState | null {
  return desktopCache;
}

export function setDesktopWindowDisplayCache(state: WindowDisplayState | null): void {
  desktopCache = state;
  desktopHydrated = state != null;
}

export function resetDesktopWindowDisplayCacheForTests(): void {
  desktopCache = null;
  desktopHydrated = false;
  persistListener = null;
}