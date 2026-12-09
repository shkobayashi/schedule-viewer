import { invokeHarnessDiag } from "./mcpHarnessDiag";

export type WindowStartupRead = {
  path: string | null;
  workspacePath: string | null;
  sample: boolean;
  transientMain: boolean;
  contents: string | null;
  error: string | null;
  draftText: string | null;
};

export type PendingScheduleWindowOpen = {
  label: string;
  path: string;
  contents: string;
  workspacePath?: string | null;
};

export type OpenWindowsSnapshot = {
  focusedLabel: string;
  windows: {
    label: string;
    path: string | null;
    workspacePath?: string | null;
    sample: boolean;
  }[];
  focusOrder: string[];
};

export type SchedulePeerNotice = {
  targetLabel: string;
  fileName: string;
  status: "applied" | "pending" | "cleared";
};

export type RecoveryPersistAction = "write" | "delete" | "skip";

export async function readWindowStartupViaTauri(): Promise<WindowStartupRead> {
  return invokeHarnessDiag<WindowStartupRead>("read_window_startup");
}

export async function readOpenWindowsSnapshotViaTauri(): Promise<OpenWindowsSnapshot> {
  return invokeHarnessDiag<OpenWindowsSnapshot>("read_open_windows_snapshot");
}

export async function readDroppedScheduleFileViaTauri(
  path: string,
): Promise<string> {
  return invokeHarnessDiag<string>("read_dropped_schedule_file", { path });
}

export async function ackExternalScheduleDropViaTauri(): Promise<void> {
  await invokeHarnessDiag("ack_external_schedule_drop");
}

export async function forwardScheduleExternalDropViaTauri(
  targetLabel: string,
  paths: string[],
): Promise<void> {
  await invokeHarnessDiag("forward_schedule_external_drop", { targetLabel, paths });
}

export async function takePendingScheduleWindowOpenViaTauri(): Promise<PendingScheduleWindowOpen | null> {
  return invokeHarnessDiag<PendingScheduleWindowOpen | null>(
    "take_pending_schedule_window_open",
  );
}

export async function ackPendingScheduleWindowOpenViaTauri(): Promise<void> {
  await invokeHarnessDiag("ack_pending_schedule_window_open");
}

export const PENDING_STARTUP_STAGE_WORKSPACE_FAILED =
  "pending-workspace-failed" as const;

export async function recordPendingWorkspaceStartupStageViaTauri(
  stage: typeof PENDING_STARTUP_STAGE_WORKSPACE_FAILED,
): Promise<void> {
  await invokeHarnessDiag("record_pending_workspace_startup_stage", { stage });
}

export async function createScheduleWindowViaTauri(
  path: string,
  contents: string,
  workspacePath?: string | null,
): Promise<string> {
  return invokeHarnessDiag<string>("create_schedule_window", {
    path,
    contents,
    workspacePath: workspacePath ?? null,
  });
}

export async function emitWorkspaceReloadViaTauri(
  targetLabel: string,
  workspacePath: string,
): Promise<void> {
  await invokeHarnessDiag("emit_workspace_reload", { targetLabel, workspacePath });
}

export async function registerWindowFocusViaTauri(): Promise<void> {
  await invokeHarnessDiag("register_window_focus");
}

export async function unregisterWindowSessionViaTauri(): Promise<void> {
  await invokeHarnessDiag("unregister_window_session");
}

export async function emitSchedulePeerNoticeViaTauri(
  targetLabel: string,
  fileName: string,
  status: SchedulePeerNotice["status"],
): Promise<void> {
  await invokeHarnessDiag("emit_schedule_peer_notice", {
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
  await invokeHarnessDiag("show_schedule_peer_notification", {
    title,
    body,
    targetLabel,
  });
}

export async function focusScheduleWindowViaTauri(label: string): Promise<void> {
  await invokeHarnessDiag("focus_schedule_window", { label });
}

export async function listOpenWindowLabelsViaTauri(): Promise<string[]> {
  return invokeHarnessDiag<string[]>("list_open_window_labels");
}

export async function requestApplicationQuitViaTauri(): Promise<void> {
  await invokeHarnessDiag("request_application_quit");
}

export async function acceptApplicationQuitViaTauri(): Promise<void> {
  await invokeHarnessDiag("accept_application_quit");
}

export async function cancelApplicationQuitViaTauri(): Promise<void> {
  await invokeHarnessDiag("cancel_application_quit");
}

export type StartupSettledResult = {
  allSettled: boolean;
};

export async function reportStartupSettledViaTauri(
  autoUpdateAtStartup: boolean,
): Promise<StartupSettledResult> {
  return invokeHarnessDiag<StartupSettledResult>("report_startup_settled", {
    autoUpdateAtStartup,
  });
}

export async function reportExternalScheduleDropReadyViaTauri(): Promise<void> {
  await invokeHarnessDiag("report_external_schedule_drop_ready");
}

export async function requestApplicationUpdateViaTauri(): Promise<void> {
  await invokeHarnessDiag("request_application_update");
}

export async function beginApplicationUpdateInstallViaTauri(
  installLabel: string,
): Promise<void> {
  await invokeHarnessDiag("begin_application_update_install", { installLabel });
}

export async function acceptApplicationUpdateViaTauri(): Promise<void> {
  await invokeHarnessDiag("accept_application_update");
}

export async function completeApplicationUpdateRecoveryViaTauri(): Promise<void> {
  await invokeHarnessDiag("complete_application_update_recovery");
}

export async function completeApplicationExitRecoveryFlushViaTauri(): Promise<void> {
  await invoke("complete_application_exit_recovery_flush");
}

export async function cancelApplicationUpdateViaTauri(): Promise<void> {
  await invokeHarnessDiag("cancel_application_update");
}

export type ApplicationUpdateUiBroadcast = {
  phase: string;
  version?: string;
  message?: string;
  infoEphemeral?: boolean;
  checkLabel?: string;
};

export async function syncApplicationUpdateUiViaTauri(
  payload: ApplicationUpdateUiBroadcast,
): Promise<void> {
  await invokeHarnessDiag("sync_application_update_ui", { payload });
}

export async function readFocusedWindowLabelViaTauri(): Promise<string> {
  return invokeHarnessDiag<string>("read_focused_window_label");
}

export async function isAnyScheduleWindowFocusedViaTauri(): Promise<boolean> {
  return invokeHarnessDiag<boolean>("is_any_schedule_window_focused");
}

export async function showApplicationUpdateBackgroundNotificationViaTauri(
  body: string,
): Promise<void> {
  await invokeHarnessDiag("show_application_update_background_notification", { body });
}

export async function fetchBetaReleaseTagsViaTauri(): Promise<string[]> {
  return invokeHarnessDiag<string[]>("fetch_beta_release_tags");
}

export async function saveBetaInstallerViaTauri(
  version: string,
): Promise<string | null> {
  return invokeHarnessDiag<string | null>("save_beta_installer", { version });
}

export async function recoveryLiveActionViaTauri(
  dirty: boolean,
): Promise<RecoveryPersistAction> {
  return invokeHarnessDiag<RecoveryPersistAction>("recovery_live_action", { dirty });
}

export async function recoveryCloseActionViaTauri(
  dirty: boolean,
): Promise<RecoveryPersistAction> {
  return invokeHarnessDiag<RecoveryPersistAction>("recovery_close_action", { dirty });
}

export async function windowCloseQuitEquivalentViaTauri(): Promise<boolean> {
  return invokeHarnessDiag<boolean>("window_close_quit_equivalent");
}

export async function releaseScheduleRecoveryViaTauri(path: string): Promise<void> {
  await invokeHarnessDiag("release_schedule_recovery", { path });
}
