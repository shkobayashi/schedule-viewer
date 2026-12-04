import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  appendRecentSchedule,
  appendRecentWorkspace,
  isAbsoluteSchedulePath,
  type RecentFilesStore,
} from "./recentFiles";

const RECORD_RETRIES = 3;

const EMPTY_STORE: RecentFilesStore = { schedules: [], workspaces: [] };

async function traceRecentWorkspace(detail: string) {
  if (!isTauri()) return;
  const label = getCurrentWindow().label;
  await invoke("mcp_harness_gui_trace", {
    label,
    phase: "recent",
    detail,
  }).catch(() => {});
}

export async function readRecentFilesViaTauri(): Promise<RecentFilesStore> {
  if (!isTauri()) return EMPTY_STORE;
  return invoke<RecentFilesStore>("read_recent_files");
}

export async function clearRecentFilesViaTauri(): Promise<RecentFilesStore> {
  if (!isTauri()) return EMPTY_STORE;
  return invoke<RecentFilesStore>("clear_recent_files");
}

async function recordRecentStore(next: RecentFilesStore): Promise<RecentFilesStore> {
  if (!isTauri()) return EMPTY_STORE;
  let expected = await readRecentFilesViaTauri();
  for (let attempt = 0; attempt < RECORD_RETRIES; attempt += 1) {
    const result = await invoke<RecentFilesStore>("record_recent_files", {
      expected,
      next,
    });
    if (
      result.schedules.length === next.schedules.length &&
      result.workspaces.length === next.workspaces.length &&
      result.schedules.every((value, index) => value === next.schedules[index]) &&
      result.workspaces.every((value, index) => value === next.workspaces[index])
    ) {
      return result;
    }
    expected = result;
  }
  return expected;
}

export async function recordRecentScheduleViaTauri(
  path: string,
): Promise<RecentFilesStore> {
  const current = await readRecentFilesViaTauri();
  return recordRecentStore(appendRecentSchedule(current, path));
}

export async function recordRecentWorkspaceViaTauri(
  path: string,
): Promise<RecentFilesStore> {
  const tsStart = Date.now();
  await traceRecentWorkspace(
    `op=record_workspace phase=start ts_ms=${tsStart}`,
  );
  if (!isAbsoluteSchedulePath(path)) {
    await traceRecentWorkspace("phase=append_skipped reason=not_absolute");
    const current = await readRecentFilesViaTauri();
    return current;
  }
  try {
    const current = await readRecentFilesViaTauri();
    const result = await recordRecentStore(appendRecentWorkspace(current, path));
    await traceRecentWorkspace(
      `op=record_workspace phase=wrote workspaces=${result.workspaces.length} ts_ms=${Date.now()}`,
    );
    return result;
  } catch (error) {
    const head = error instanceof Error ? error.message : String(error);
    await traceRecentWorkspace(
      `phase=swallowed err=${head.slice(0, 120)} ts_ms=${Date.now()}`,
    );
    throw error;
  }
}