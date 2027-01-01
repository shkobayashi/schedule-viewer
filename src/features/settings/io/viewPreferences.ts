// 責務: 行の密度、吹き出しの枠、イナズマ線、左一覧の列の読み書きを扱う。
import { isTauri } from "@tauri-apps/api/core";
import {
  getDesktopWindowDisplayCache,
  isDesktopWindowDisplayHydrated,
  patchDesktopWindowDisplay,
} from "../../window/model/windowDisplayDesktopBridge";
import {
  BUBBLE_BORDER_WIDTH_LS_KEY,
  DEFAULT_SIDEBAR_COLUMNS,
  ROW_DENSITY_LS_KEY,
  SHOW_LIGHTNING_LS_KEY,
  SIDEBAR_COLUMNS_LS_KEY,
  parseBubbleBorderWidth,
  parseRowDensity,
  parseShowLightning,
  parseSidebarColumns,
  type BubbleBorderWidth,
  type RowDensity,
  type SidebarColumnsPreference,
} from "../model/viewPreferences";

export function readRowDensity(): RowDensity {
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    return cache.rowDensity;
  }
  try {
    return parseRowDensity(localStorage.getItem(ROW_DENSITY_LS_KEY));
  } catch {
    return "comfortable";
  }
}

export function writeRowDensity(value: RowDensity): void {
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    patchDesktopWindowDisplay({ rowDensity: value });
    return;
  }
  try {
    localStorage.setItem(ROW_DENSITY_LS_KEY, value);
  } catch {
    // ignore
  }
}

export function readBubbleBorderWidth(): BubbleBorderWidth {
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    return cache.bubbleBorderWidth;
  }
  try {
    return parseBubbleBorderWidth(localStorage.getItem(BUBBLE_BORDER_WIDTH_LS_KEY));
  } catch {
    return "standard";
  }
}

export function writeBubbleBorderWidth(value: BubbleBorderWidth): void {
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    patchDesktopWindowDisplay({ bubbleBorderWidth: value });
    return;
  }
  try {
    localStorage.setItem(BUBBLE_BORDER_WIDTH_LS_KEY, value);
  } catch {
    // ignore
  }
}

export function readShowLightning(): boolean {
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    return cache.showLightning;
  }
  try {
    return parseShowLightning(localStorage.getItem(SHOW_LIGHTNING_LS_KEY));
  } catch {
    return true;
  }
}

export function writeShowLightning(value: boolean): void {
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    patchDesktopWindowDisplay({ showLightning: value });
    return;
  }
  try {
    localStorage.setItem(SHOW_LIGHTNING_LS_KEY, value ? "1" : "0");
  } catch {
    // ignore
  }
}

export function readSidebarColumns(): SidebarColumnsPreference {
  const cache = getDesktopWindowDisplayCache();
  if (isTauri() && isDesktopWindowDisplayHydrated() && cache) {
    return cache.sidebarColumns;
  }
  try {
    return parseSidebarColumns(localStorage.getItem(SIDEBAR_COLUMNS_LS_KEY));
  } catch {
    return { ...DEFAULT_SIDEBAR_COLUMNS };
  }
}

export function writeSidebarColumns(value: SidebarColumnsPreference): void {
  if (isTauri() && isDesktopWindowDisplayHydrated()) {
    patchDesktopWindowDisplay({ sidebarColumns: value });
    return;
  }
  try {
    localStorage.setItem(SIDEBAR_COLUMNS_LS_KEY, JSON.stringify(value));
  } catch {
    // ignore
  }
}
