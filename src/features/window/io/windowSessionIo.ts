// 責務: ウィンドウの起動、閉じる、終了、ドロップ、前面の Tauri 呼び出しを扱う。
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  PENDING_STARTUP_STAGE_WORKSPACE_FAILED,
  type OpenWindowsSnapshot,
  type PendingScheduleWindowOpen,
  type RecoveryPersistAction,
  type SchedulePeerNotice,
  type StartupSettledResult,
  type WindowStartupRead,
} from "../model/windowSessionTypes";

export function isTauriRuntime(): boolean {
  return isTauri();
}

export function currentWindowLabel(): string {
  return getCurrentWindow().label;
}

export function listenCurrentWindowFocusChanged(
  handler: (focused: boolean) => void,
): Promise<() => void> {
  return getCurrentWindow().onFocusChanged(({ payload: focused }) => {
    handler(focused);
  });
}

export function listenTauriEvent<T>(
  event: string,
  handler: (event: { payload: T }) => void,
): Promise<() => void> {
  return listen<T>(event, handler);
}

export async function readWindowStartupViaTauri(): Promise<WindowStartupRead> {
  return invoke<WindowStartupRead>("read_window_startup");
}

export async function readOpenWindowsSnapshotViaTauri(): Promise<OpenWindowsSnapshot> {
  return invoke<OpenWindowsSnapshot>("read_open_windows_snapshot");
}

export async function readDroppedScheduleFileViaTauri(
  path: string,
): Promise<string> {
  return invoke<string>("read_dropped_schedule_file", { path });
}

export async function ackExternalScheduleDropViaTauri(): Promise<void> {
  await invoke("ack_external_schedule_drop");
}

export async function forwardScheduleExternalDropViaTauri(
  targetLabel: string,
  paths: string[],
): Promise<void> {
  await invoke("forward_schedule_external_drop", { targetLabel, paths });
}

export async function takePendingScheduleWindowOpenViaTauri(): Promise<PendingScheduleWindowOpen | null> {
  return invoke<PendingScheduleWindowOpen | null>(
    "take_pending_schedule_window_open",
  );
}

export async function ackPendingScheduleWindowOpenViaTauri(): Promise<void> {
  await invoke("ack_pending_schedule_window_open");
}

export async function recordPendingWorkspaceStartupStageViaTauri(
  stage: typeof PENDING_STARTUP_STAGE_WORKSPACE_FAILED,
): Promise<void> {
  await invoke("record_pending_workspace_startup_stage", { stage });
}

export async function createScheduleWindowViaTauri(
  path: string,
  contents: string,
  workspacePath?: string | null,
): Promise<string> {
  return invoke<string>("create_schedule_window", {
    path,
    contents,
    workspacePath: workspacePath ?? null,
  });
}

export async function emitWorkspaceReloadViaTauri(
  targetLabel: string,
  workspacePath: string,
): Promise<void> {
  await invoke("emit_workspace_reload", { targetLabel, workspacePath });
}

export async function registerWindowFocusViaTauri(): Promise<void> {
  await invoke("register_window_focus");
}

export async function unregisterWindowSessionViaTauri(): Promise<void> {
  await invoke("unregister_window_session");
}

export async function emitSchedulePeerNoticeViaTauri(
  targetLabel: string,
  fileName: string,
  status: SchedulePeerNotice["status"],
): Promise<void> {
  await invoke("emit_schedule_peer_notice", {
    targetLabel,
    fileName,
    status,
  });
}

export async function showSchedulePeerNotificationViaTauri(
  title: string,
  body: string,
  targetLabel: string,
): Promise<void> {
  await invoke("show_schedule_peer_notification", {
    title,
    body,
    targetLabel,
  });
}

export async function focusScheduleWindowViaTauri(label: string): Promise<void> {
  await invoke("focus_schedule_window", { label });
}

export async function listOpenWindowLabelsViaTauri(): Promise<string[]> {
  return invoke<string[]>("list_open_window_labels");
}

export async function requestApplicationQuitViaTauri(): Promise<void> {
  await invoke("request_application_quit");
}

export async function acceptApplicationQuitViaTauri(): Promise<void> {
  await invoke("accept_application_quit");
}

export async function cancelApplicationQuitViaTauri(): Promise<void> {
  await invoke("cancel_application_quit");
}

export async function reportStartupSettledViaTauri(
  autoUpdateAtStartup: boolean,
): Promise<StartupSettledResult> {
  return invoke<StartupSettledResult>("report_startup_settled", {
    autoUpdateAtStartup,
  });
}

export async function reportExternalScheduleDropReadyViaTauri(): Promise<void> {
  await invoke("report_external_schedule_drop_ready");
}

export async function completeApplicationExitRecoveryFlushViaTauri(): Promise<void> {
  await invoke("complete_application_exit_recovery_flush");
}

export async function readFocusedWindowLabelViaTauri(): Promise<string> {
  return invoke<string>("read_focused_window_label");
}

export async function isAnyScheduleWindowFocusedViaTauri(): Promise<boolean> {
  return invoke<boolean>("is_any_schedule_window_focused");
}

export async function recoveryLiveActionViaTauri(
  dirty: boolean,
): Promise<RecoveryPersistAction> {
  return invoke<RecoveryPersistAction>("recovery_live_action", { dirty });
}

export async function recoveryCloseActionViaTauri(
  dirty: boolean,
): Promise<RecoveryPersistAction> {
  return invoke<RecoveryPersistAction>("recovery_close_action", { dirty });
}

export async function windowCloseQuitEquivalentViaTauri(): Promise<boolean> {
  return invoke<boolean>("window_close_quit_equivalent");
}

export async function releaseScheduleRecoveryViaTauri(path: string): Promise<void> {
  await invoke("release_schedule_recovery", { path });
}
