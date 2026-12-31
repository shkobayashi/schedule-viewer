// 責務: HTML と SVG と Excel の書き出しを保存する。
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  buildScheduleHtml,
  buildScheduleSvg,
  scheduleExportFilename,
  type ScheduleExportFormat,
  type ScheduleExportInput,
} from "../model/exportHtml";
import {
  buildExcelExportPayload,
  type ScheduleExcelInput,
} from "../model/exportExcel";
import { scheduleXlsxFilename } from "../model/exportFilename";

function downloadExportInBrowser(
  contents: string,
  title: string,
  format: ScheduleExportFormat,
): void {
  const blob = new Blob([contents], {
    type: format === "svg" ? "image/svg+xml;charset=utf-8" : "text/html;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = scheduleExportFilename(title, format);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Tauri では保存ダイアログ、ブラウザではダウンロード。キャンセル時は null。 */
export async function exportSchedule(
  input: ScheduleExportInput,
  format: ScheduleExportFormat,
): Promise<string | null> {
  if (format === "xlsx") {
    throw new Error("Excel の書き出しは exportScheduleExcel を使います。");
  }
  const contents = format === "svg" ? buildScheduleSvg(input) : buildScheduleHtml(input);
  const suggestedName = scheduleExportFilename(input.title, format);
  if (isTauri()) {
    return invoke<string | null>("save_html_file", {
      contents,
      suggestedName,
      extension: format,
    });
  }
  downloadExportInBrowser(contents, input.title, format);
  return null;
}

/** ダイアログを開かず、指定パスへ書き出す（MCP の file_action 用）。 */
export async function exportScheduleToPath(
  input: ScheduleExportInput,
  format: ScheduleExportFormat,
  path: string,
): Promise<void> {
  if (format === "xlsx") {
    throw new Error("Excel の書き出しは exportScheduleExcelToPath を使います。");
  }
  if (!isTauri()) {
    throw new Error("この操作はデスクトップ版だけ使えます。");
  }
  const contents = format === "svg" ? buildScheduleSvg(input) : buildScheduleHtml(input);
  await invoke("write_schedule_export_at_path", {
    path,
    contents,
    extension: format,
  });
}

export async function exportScheduleExcel(
  input: ScheduleExcelInput,
): Promise<string | null> {
  const payload = buildExcelExportPayload(input);
  const suggestedName = scheduleXlsxFilename(input.title);
  if (!isTauri()) {
    throw new Error("Excel の書き出しはデスクトップ版だけです。");
  }
  return invoke<string | null>("save_excel_export", {
    payload,
    suggestedName,
  });
}

export async function exportScheduleExcelToPath(
  input: ScheduleExcelInput,
  path: string,
): Promise<void> {
  const payload = buildExcelExportPayload(input);
  if (!isTauri()) {
    throw new Error("Excel の書き出しはデスクトップ版だけです。");
  }
  await invoke("write_excel_export_at_path", { path, payload });
}
