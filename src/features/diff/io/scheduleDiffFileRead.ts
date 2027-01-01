// 責務: 差分比較ができる実行環境の判定と、開いているファイルの読み取りを扱う。
import { isTauri } from "@tauri-apps/api/core";

export function canCompareScheduleDiffOnDisk(): boolean {
  return isTauri() || import.meta.env.MODE === "manual-screenshot";
}

export async function readOpenScheduleFileForDiff(
  readOpenFile: () => Promise<string>,
): Promise<string> {
  const contents =
    import.meta.env.MODE === "manual-screenshot"
      ? ((await import("../../../../scripts/manual-screenshot/tauri-invoke")).manualScreenshotInvoke(
          "read_open_schedule_file",
        ) as Promise<string>)
      : readOpenFile();
  return contents;
}
