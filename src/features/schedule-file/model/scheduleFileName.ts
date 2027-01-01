// 責務: スケジュールのパスからファイル名と親ディレクトリを取り、保存の提案名を作る。
import { scheduleJsonFilename as jsonFilenameFromTitle } from "../../export/model/exportFilename";

export function scheduleJsonFilename(path: string | null): string | null {
  if (!path) return null;
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

/** パス区切りを含まないファイル名だけ。末尾が空のときは path 全体を返さない。 */
export function safeScheduleJsonFilename(path: string | null): string {
  const name = scheduleJsonFilename(path);
  if (!name) return "schedule.json";
  if (name.includes("/") || name.includes("\\")) return "schedule.json";
  return name;
}

export function scheduleParentDirectory(path: string): string | null {
  const slash = path.lastIndexOf("/");
  const backslash = path.lastIndexOf("\\");
  const index = Math.max(slash, backslash);
  if (index <= 0) return null;
  return path.slice(0, index);
}

export function suggestedJsonFilename(title: string): string {
  return jsonFilenameFromTitle(title);
}
