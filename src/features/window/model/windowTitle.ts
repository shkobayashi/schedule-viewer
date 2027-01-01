// 責務: ウィンドウ見出しの文字列を組み立てる。
const APP_NAME = "schedule-viewer";

export function formatWindowTitle(displayName: string, dirty: boolean): string {
  const name = displayName.trim() || "サンプルデータ";
  const prefix = dirty ? "* " : "";
  return `${prefix}${name} - ${APP_NAME}`;
}
