import { invoke, isTauri } from "@tauri-apps/api/core";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  ScheduleDocument,
  SpeechBubble,
  TaskConnection,
} from "../core/schedule/types";
import {
  formatValidationErrors,
  validateSchedule,
} from "../features/schedule-file/model/validateSchedule";
import { scheduleJsonFilename as jsonFilenameFromTitle } from "../features/export/model/exportFilename";
import { documentToJsonString, scheduleToJson } from "../core/schedule/serialize";
import type {
  OutlineRoot,
  ScheduleLevelDef,
} from "../core/schedule/types";
import type { ScheduleFieldDef } from "../core/schedule/types";

export type ScheduleFilePick = {
  path: string | null;
  /** ブラウザで開いたときの表示名（path が null のとき） */
  displayName?: string | null;
  contents: string;
};

export type ParseScheduleResult =
  | { ok: true; document: ScheduleDocument; canonicalJson: string }
  | { ok: false; message: string };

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

export function serializeScheduleDocument(
  title: string,
  categories: Category[],
  milestoneGroups: MilestoneGroup[],
  milestones: Milestone[],
  levels?: ScheduleLevelDef[] | null,
  outline?: OutlineRoot | null,
  fields?: ScheduleFieldDef[] | null,
  connections?: TaskConnection[] | null,
  bubbles?: SpeechBubble[] | null,
): string {
  return documentToJsonString(
    scheduleToJson(
      title,
      categories,
      milestoneGroups,
      milestones,
      levels,
      outline,
      fields,
      connections,
      bubbles,
    ),
  );
}

export function parseScheduleText(text: string): ParseScheduleResult {
  const normalized = text.replace(/^\uFEFF/, "");
  let data: unknown;
  try {
    data = JSON.parse(normalized);
  } catch {
    return { ok: false, message: "JSON の形式が正しくありません。" };
  }

  const result = validateSchedule(data);
  if (!result.ok) {
    return {
      ok: false,
      message: formatValidationErrors(result.errors),
    };
  }

  const canonicalJson = documentToJsonString(result.document);
  return { ok: true, document: result.document, canonicalJson };
}

export function scheduleParentDirectory(path: string): string | null {
  const slash = path.lastIndexOf("/");
  const backslash = path.lastIndexOf("\\");
  const index = Math.max(slash, backslash);
  if (index <= 0) return null;
  return path.slice(0, index);
}

export async function openScheduleViaTauri(
  initialDirectory?: string | null,
): Promise<ScheduleFilePick | null> {
  const result = await invoke<{ path: string; contents: string } | null>(
    "open_schedule_file",
    { initialDirectory: initialDirectory ?? null },
  );
  if (!result) return null;
  return { path: result.path, contents: result.contents };
}

export async function acceptOpenedScheduleViaTauri(
  path: string,
  contents: string,
  options?: { preserveWorkspaceBinding?: boolean },
): Promise<void> {
  await invoke("accept_opened_schedule", {
    path,
    contents,
    preserveWorkspaceBinding: options?.preserveWorkspaceBinding ?? false,
  });
}

export const DISK_HASH_MISMATCH = "DISK_HASH_MISMATCH";

export const SCHEDULE_FILE_NOT_FOUND = "SCHEDULE_FILE_NOT_FOUND";

export async function hashTextSha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function checkScheduleFileChangedViaTauri(): Promise<boolean> {
  return invoke<boolean>("check_schedule_file_changed");
}

export type PollScheduleFileUpdateResult = {
  contents: string;
};

export async function pollScheduleFileUpdateViaTauri(): Promise<PollScheduleFileUpdateResult | null> {
  return invoke<PollScheduleFileUpdateResult | null>(
    "poll_schedule_file_update",
  );
}

export async function acknowledgeScheduleFileContentsViaTauri(
  contents: string,
): Promise<void> {
  await invoke("acknowledge_schedule_file_contents", { contents });
}

export async function saveScheduleAtPathViaTauri(
  path: string,
  contents: string,
  skipDiskHashCheck: boolean,
): Promise<string> {
  return invoke<string>("save_schedule_at_path", {
    path,
    contents,
    skipDiskHashCheck,
  });
}

export async function saveScheduleViaTauri(
  saveAs: boolean,
  contents: string,
  suggestedName: string,
  expectedPath: string | null,
  skipDiskHashCheck: boolean,
): Promise<string | null> {
  return invoke<string | null>("save_schedule_file", {
    saveAs,
    contents,
    suggestedName,
    expectedPath,
    skipDiskHashCheck,
  });
}

export const MAX_SCHEDULE_BYTES = 10 * 1024 * 1024;

export function openScheduleViaBrowserInput(): Promise<ScheduleFilePick | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.display = "none";
    document.body.appendChild(input);
    const cleanup = () => {
      input.remove();
    };
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) {
        cleanup();
        resolve(null);
        return;
      }
      if (file.size > MAX_SCHEDULE_BYTES) {
        cleanup();
        reject(new Error("ファイルが大きすぎます（上限 10 MB）"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        cleanup();
        resolve({
          path: null,
          displayName: file.name,
          contents: String(reader.result ?? ""),
        });
      };
      reader.onerror = () => {
        cleanup();
        resolve(null);
      };
      reader.readAsText(file);
    });
    input.addEventListener("cancel", () => {
      cleanup();
      resolve(null);
    });
    input.click();
  });
}

export function downloadScheduleJson(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename.endsWith(".json") ? filename : `${filename}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function suggestedJsonFilename(title: string): string {
  return jsonFilenameFromTitle(title);
}

export type ScheduleRecoveryDraft = {
  path: string;
  baselineJson: string;
  documentJson: string;
};

export async function readScheduleRecoveryViaTauri(
  path?: string | null,
): Promise<string | null> {
  return invoke<string | null>("read_schedule_recovery", {
    path: path ?? null,
  });
}

export async function writeScheduleRecoveryViaTauri(
  draft: ScheduleRecoveryDraft,
): Promise<void> {
  await invoke("write_schedule_recovery", {
    contents: JSON.stringify(draft),
  });
}

export async function deleteScheduleRecoveryViaTauri(path: string): Promise<void> {
  await invoke("delete_schedule_recovery", { path });
}

export async function readScheduleFileAtPathViaTauri(
  path: string,
): Promise<string> {
  return invoke<string>("read_schedule_file_at_path", { path });
}

export type LastScheduleRead = {
  path: string;
  contents: string | null;
  error: string | null;
};

export async function readLastScheduleFileViaTauri(): Promise<LastScheduleRead | null> {
  return invoke<LastScheduleRead | null>("read_last_schedule_file");
}

/** MCP 用。React の path が未同期でも、Tauri 側の開いている path を返す。 */
export async function resolveScheduleComparisonPath(
  filePath: string | null,
): Promise<string | null> {
  if (filePath != null && filePath.length > 0) {
    return filePath;
  }
  if (!isTauri()) {
    return null;
  }
  const last = await readLastScheduleFileViaTauri();
  return last?.path ?? null;
}

export async function clearLastSchedulePathViaTauri(): Promise<void> {
  await invoke("clear_last_schedule_path");
}

export async function readOpenScheduleFileViaTauri(): Promise<string> {
  return invoke<string>("read_open_schedule_file");
}

export { isTauri };

