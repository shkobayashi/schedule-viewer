// 責務: 左一覧の希望幅の読み書きを扱う。
import { isTauri } from "@tauri-apps/api/core";
import {
  getDesktopWindowDisplayCache,
  isDesktopWindowDisplayHydrated,
  patchDesktopWindowDisplay,
} from "../../window/model/windowDisplayDesktopBridge";
import {
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_LS_KEY,
  clampPreferredSidebarWidth,
  parseSidebarWidth,
} from "../model/sidebarWidth";

export function readSidebarWidth(): number {
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    return cache.sidebarWidth;
  }
  try {
    return parseSidebarWidth(localStorage.getItem(SIDEBAR_WIDTH_LS_KEY));
  } catch {
    return SIDEBAR_WIDTH_DEFAULT;
  }
}

export function writeSidebarWidth(width: number): void {
  const next = clampPreferredSidebarWidth(width);
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    patchDesktopWindowDisplay({ sidebarWidth: next });
    return;
  }
  try {
    if (next === SIDEBAR_WIDTH_DEFAULT) {
      localStorage.removeItem(SIDEBAR_WIDTH_LS_KEY);
    } else {
      localStorage.setItem(SIDEBAR_WIDTH_LS_KEY, String(next));
    }
  } catch {
    // ignore quota / private mode
  }
}
