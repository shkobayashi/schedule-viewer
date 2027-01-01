// 責務: ウィンドウごとの表示状態の型と既定値を持つ。
export type WindowDisplayScale = "auto" | 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

export type WindowRowDensity = "comfortable" | "compact";

export type WindowBubbleBorderWidth = "thin" | "standard" | "thick";

export type WindowSidebarColumns = {
  start: boolean;
  end: boolean;
  duration: boolean;
  progress: boolean;
  status: boolean;
};

export type WindowExcelColumnId =
  | "assignee"
  | "start"
  | "end"
  | "status"
  | "predecessors"
  | "progress"
  | "todos"
  | "note";

export type WindowExcelColumns = Record<WindowExcelColumnId, boolean>;

export type WindowExcelFieldColumns = Record<string, boolean>;

export type WindowDisplayState = {
  displayScale: WindowDisplayScale;
  rowDensity: WindowRowDensity;
  bubbleBorderWidth: WindowBubbleBorderWidth;
  showLightning: boolean;
  sidebarColumns: WindowSidebarColumns;
  sidebarWidth: number;
  excelColumns: WindowExcelColumns;
  excelFieldColumns: WindowExcelFieldColumns;
};

export const DEFAULT_WINDOW_EXCEL_COLUMNS: WindowExcelColumns = {
  assignee: false,
  start: true,
  end: true,
  status: false,
  predecessors: false,
  progress: false,
  todos: false,
  note: true,
};

export const DEFAULT_WINDOW_DISPLAY_STATE: WindowDisplayState = {
  displayScale: 1,
  rowDensity: "comfortable",
  bubbleBorderWidth: "standard",
  showLightning: true,
  sidebarColumns: {
    start: false,
    end: false,
    duration: false,
    progress: false,
    status: false,
  },
  sidebarWidth: 260,
  excelColumns: { ...DEFAULT_WINDOW_EXCEL_COLUMNS },
  excelFieldColumns: {},
};