// 責務: 表示状態の Tauri 呼び出しとブラウザ保存の読み取りを扱う。
import { invoke } from "@tauri-apps/api/core";
import {
  DEFAULT_WINDOW_DISPLAY_STATE,
  DEFAULT_WINDOW_EXCEL_COLUMNS,
  type WindowExcelColumns,
  type WindowExcelFieldColumns,
  type WindowDisplayState,
} from "../model/windowDisplayTypes";
import {
  parseSnapshotBubbleBorderWidth,
  parseSnapshotDisplayScale,
  parseSnapshotRowDensity,
  parseSnapshotShowLightning,
  parseSnapshotSidebarColumns,
  parseSnapshotSidebarWidth,
  windowDisplayStateToWire,
  wireToWindowDisplayState,
  type WindowDisplayStateWire,
} from "../model/windowDisplayState";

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
