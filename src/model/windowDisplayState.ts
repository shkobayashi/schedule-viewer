import { invoke } from "@tauri-apps/api/core";
import {
  DEFAULT_WINDOW_DISPLAY_STATE,
  DEFAULT_WINDOW_EXCEL_COLUMNS,
  type WindowDisplayScale,
  type WindowDisplayState,
  type WindowExcelColumns,
  type WindowExcelFieldColumns,
  type WindowBubbleBorderWidth,
  type WindowRowDensity,
  type WindowSidebarColumns,
} from "./windowDisplayTypes";

export type { WindowDisplayState } from "./windowDisplayTypes";
export { DEFAULT_WINDOW_DISPLAY_STATE } from "./windowDisplayTypes";

type WindowDisplayStateWire = {
  displayScale: string;
  rowDensity: string;
  bubbleBorderWidth: string;
  showLightning: boolean;
  sidebarColumns: WindowSidebarColumns;
  sidebarWidth: number;
  excelColumns: WindowExcelColumns;
  excelFieldColumns: WindowExcelFieldColumns;
};

export {
  getDesktopWindowDisplayCache,
  isDesktopWindowDisplayHydrated,
  patchDesktopWindowDisplay,
  registerWindowDisplayPersistListener,
  resetDesktopWindowDisplayCacheForTests,
  setDesktopWindowDisplayCache,
} from "./windowDisplayDesktopBridge";

function displayScaleToWire(scale: WindowDisplayScale): string {
  return scale === "auto" ? "auto" : String(scale);
}

export function wireToWindowDisplayState(
  wire: WindowDisplayStateWire,
): WindowDisplayState {
  const scaleWire = parseSnapshotDisplayScale(wire.displayScale);
  const displayScale: WindowDisplayScale =
    scaleWire === "auto" ? "auto" : (Number(scaleWire) as WindowDisplayScale);
  const rowDensity: WindowRowDensity =
    wire.rowDensity === "compact" ? "compact" : "comfortable";
  const bubbleBorderWidth: WindowBubbleBorderWidth =
    wire.bubbleBorderWidth === "thin" || wire.bubbleBorderWidth === "thick"
      ? wire.bubbleBorderWidth
      : "standard";
  return {
    displayScale,
    rowDensity,
    bubbleBorderWidth,
    showLightning: wire.showLightning,
    sidebarColumns: wire.sidebarColumns,
    sidebarWidth: wire.sidebarWidth,
    excelColumns: wire.excelColumns,
    excelFieldColumns: wire.excelFieldColumns,
  };
}

export function windowDisplayStateToWire(
  state: WindowDisplayState,
): WindowDisplayStateWire {
  return {
    displayScale: displayScaleToWire(state.displayScale),
    rowDensity: state.rowDensity,
    bubbleBorderWidth: state.bubbleBorderWidth,
    showLightning: state.showLightning,
    sidebarColumns: state.sidebarColumns,
    sidebarWidth: state.sidebarWidth,
    excelColumns: state.excelColumns,
    excelFieldColumns: state.excelFieldColumns,
  };
}

function parseSnapshotDisplayScale(raw: string | null): string {
  if (raw == null || raw === "") return "1";
  if (raw === "auto") return "auto";
  const allowed = ["0.5", "0.75", "1", "1.25", "1.5", "2"];
  return allowed.includes(raw) ? raw : "1";
}

function parseSnapshotRowDensity(raw: string | null): string {
  return raw === "compact" ? "compact" : "comfortable";
}

function parseSnapshotBubbleBorderWidth(raw: string | null): string {
  if (raw === "thin" || raw === "thick") return raw;
  return "standard";
}

function parseSnapshotShowLightning(raw: string | null): boolean {
  if (raw == null || raw === "") return true;
  return raw !== "0" && raw !== "false";
}

function parseSnapshotSidebarColumns(raw: string | null): WindowSidebarColumns {
  const empty: WindowSidebarColumns = {
    start: false,
    end: false,
    duration: false,
    progress: false,
    status: false,
  };
  if (raw == null || raw.trim() === "") return empty;
  try {
    const parsed = JSON.parse(raw) as Partial<WindowSidebarColumns>;
    return {
      start: parsed.start === true,
      end: parsed.end === true,
      duration: parsed.duration === true,
      progress: parsed.progress === true,
      status: parsed.status === true,
    };
  } catch {
    return empty;
  }
}

function parseSnapshotSidebarWidth(raw: string | null): number {
  if (raw == null || raw.trim() === "") return 260;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(140, Math.round(n)) : 260;
}

export function readWindowDisplaySnapshotFromLocalStorage(): WindowDisplayStateWire {
  const excelColumns: WindowExcelColumns = { ...DEFAULT_WINDOW_EXCEL_COLUMNS };
  let excelFieldColumns: WindowExcelFieldColumns = {};
  try {
    const displayScale = parseSnapshotDisplayScale(
      localStorage.getItem("schedule-viewer/display-scale"),
    );
    const rowDensity = parseSnapshotRowDensity(
      localStorage.getItem("schedule-viewer/row-density"),
    );
    const bubbleBorderWidth = parseSnapshotBubbleBorderWidth(
      localStorage.getItem("schedule-viewer/bubble-border-width"),
    );
    const showLightning = parseSnapshotShowLightning(
      localStorage.getItem("schedule-viewer/show-lightning"),
    );
    const sidebarColumns = parseSnapshotSidebarColumns(
      localStorage.getItem("schedule-viewer/sidebar-columns"),
    );
    const sidebarWidth = parseSnapshotSidebarWidth(
      localStorage.getItem("schedule-viewer/sidebar-width"),
    );
    const rawExcel = localStorage.getItem("schedule-viewer/excel-export-columns");
    if (rawExcel) {
      const parsed = JSON.parse(rawExcel) as Partial<WindowExcelColumns>;
      for (const id of Object.keys(excelColumns) as (keyof WindowExcelColumns)[]) {
        if (typeof parsed[id] === "boolean") {
          excelColumns[id] = parsed[id]!;
        }
      }
    }
    const rawFields = localStorage.getItem(
      "schedule-viewer/excel-export-field-columns",
    );
    if (rawFields) {
      excelFieldColumns = JSON.parse(rawFields) as WindowExcelFieldColumns;
    }
    return {
      displayScale,
      rowDensity,
      bubbleBorderWidth,
      showLightning,
      sidebarColumns,
      sidebarWidth,
      excelColumns,
      excelFieldColumns,
    };
  } catch {
    return windowDisplayStateToWire(DEFAULT_WINDOW_DISPLAY_STATE);
  }
}

export async function migrateWindowDisplayViaTauri(
  snapshot: WindowDisplayStateWire,
): Promise<void> {
  await invoke("migrate_window_display", { snapshot });
}

export async function readWindowDisplayStateViaTauri(): Promise<WindowDisplayState> {
  const wire = await invoke<WindowDisplayStateWire>("read_window_display_state");
  return wireToWindowDisplayState(wire);
}

export async function writeWindowDisplayStateViaTauri(
  state: WindowDisplayState,
): Promise<void> {
  await invoke("write_window_display_state", {
    state: windowDisplayStateToWire(state),
  });
}