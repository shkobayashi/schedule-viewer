// 責務: 行の密度、吹き出しの枠、イナズマ線、左一覧の列の型と保存値の読み取りを扱う。
export type RowDensity = "comfortable" | "compact";

export type BubbleBorderWidth = "thin" | "standard" | "thick";

export type SidebarColumnId = "start" | "end" | "duration" | "progress" | "status";

export type SidebarColumnsPreference = Record<SidebarColumnId, boolean>;

export const ROW_DENSITY_LS_KEY = "schedule-viewer/row-density";
export const BUBBLE_BORDER_WIDTH_LS_KEY = "schedule-viewer/bubble-border-width";
export const SHOW_LIGHTNING_LS_KEY = "schedule-viewer/show-lightning";
export const SIDEBAR_COLUMNS_LS_KEY = "schedule-viewer/sidebar-columns";

export const SIDEBAR_COLUMN_LABELS: Record<SidebarColumnId, string> = {
  start: "開始",
  end: "終了",
  duration: "日数",
  progress: "進捗",
  status: "ステータス",
};

export const DEFAULT_SIDEBAR_COLUMNS: SidebarColumnsPreference = {
  start: false,
  end: false,
  duration: false,
  progress: false,
  status: false,
};

export function parseRowDensity(raw: string | null): RowDensity {
  if (raw === "compact") return "compact";
  return "comfortable";
}

export function parseBubbleBorderWidth(raw: string | null): BubbleBorderWidth {
  if (raw === "thin" || raw === "thick") return raw;
  return "standard";
}

export function parseShowLightning(raw: string | null): boolean {
  if (raw == null || raw === "") return true;
  return raw !== "0" && raw !== "false";
}

export function parseSidebarColumns(raw: string | null): SidebarColumnsPreference {
  if (raw == null || raw.trim() === "") return { ...DEFAULT_SIDEBAR_COLUMNS };
  try {
    const parsed = JSON.parse(raw) as Partial<SidebarColumnsPreference>;
    return {
      start: parsed.start === true,
      end: parsed.end === true,
      duration: parsed.duration === true,
      progress: parsed.progress === true,
      status: parsed.status === true,
    };
  } catch {
    return { ...DEFAULT_SIDEBAR_COLUMNS };
  }
}
