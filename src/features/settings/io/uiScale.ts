// 責務: 表示サイズの読み書きを扱う。
import { isTauri } from "@tauri-apps/api/core";
import {
  getDesktopWindowDisplayCache,
  isDesktopWindowDisplayHydrated,
  patchDesktopWindowDisplay,
} from "../../window/model/windowDisplayDesktopBridge";
import type { WindowDisplayScale } from "../../window/model/windowDisplayTypes";
import {
  DISPLAY_SCALE_LS_KEY,
  parseDisplayScalePreference,
  resolveUiScale,
  type DisplayScalePreference,
} from "../model/uiScale";

export function readDisplayScalePreference(): DisplayScalePreference {
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    return cache.displayScale;
  }
  try {
    return parseDisplayScalePreference(
      localStorage.getItem(DISPLAY_SCALE_LS_KEY),
    );
  } catch {
    return 1;
  }
}

export function writeDisplayScalePreference(
  preference: DisplayScalePreference,
): void {
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    patchDesktopWindowDisplay({
      displayScale: preference as WindowDisplayScale,
    });
    return;
  }
  try {
    localStorage.setItem(
      DISPLAY_SCALE_LS_KEY,
      preference === "auto" ? "auto" : String(preference),
    );
  } catch {
    // ignore quota / private mode
  }
}

export function readUiScale(): number {
  if (typeof window === "undefined") return 1;
  return resolveUiScale(
    window.innerWidth,
    window.innerHeight,
    readDisplayScalePreference(),
  );
}
