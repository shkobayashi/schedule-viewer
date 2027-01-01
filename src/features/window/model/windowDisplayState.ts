// 責務: 表示状態と保存用の形を相互に変換する。
import {
  type WindowDisplayScale,
  type WindowDisplayState,
  type WindowExcelColumns,
  type WindowExcelFieldColumns,
  type WindowBubbleBorderWidth,
  type WindowRowDensity,
  type WindowSidebarColumns,
} from "./windowDisplayTypes";

export type WindowDisplayStateWire = {
  displayScale: string;
  rowDensity: string;
  bubbleBorderWidth: string;
  showLightning: boolean;
  sidebarColumns: WindowSidebarColumns;
  sidebarWidth: number;
  excelColumns: WindowExcelColumns;
  excelFieldColumns: WindowExcelFieldColumns;
};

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

export function parseSnapshotDisplayScale(raw: string | null): string {
  if (raw == null || raw === "") return "1";
  if (raw === "auto") return "auto";
  const allowed = ["0.5", "0.75", "1", "1.25", "1.5", "2"];
  return allowed.includes(raw) ? raw : "1";
}

export function parseSnapshotRowDensity(raw: string | null): string {
  return raw === "compact" ? "compact" : "comfortable";
}

export function parseSnapshotBubbleBorderWidth(raw: string | null): string {
  if (raw === "thin" || raw === "thick") return raw;
  return "standard";
}

export function parseSnapshotShowLightning(raw: string | null): boolean {
  if (raw == null || raw === "") return true;
  return raw !== "0" && raw !== "false";
}

export function parseSnapshotSidebarColumns(
  raw: string | null,
): WindowSidebarColumns {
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

export function parseSnapshotSidebarWidth(raw: string | null): number {
  if (raw == null || raw.trim() === "") return 260;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(140, Math.round(n)) : 260;
}
