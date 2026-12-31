// 責務: アプリ更新と Pre-release インストーラ保存の Tauri 呼び出しを扱う。
import { invoke } from "@tauri-apps/api/core";

export async function requestApplicationUpdateViaTauri(): Promise<void> {
  await invoke("request_application_update");
}

export async function beginApplicationUpdateInstallViaTauri(
  installLabel: string,
): Promise<void> {
  await invoke("begin_application_update_install", { installLabel });
}

export async function acceptApplicationUpdateViaTauri(): Promise<void> {
  await invoke("accept_application_update");
}

export async function completeApplicationUpdateRecoveryViaTauri(): Promise<void> {
  await invoke("complete_application_update_recovery");
}

export async function cancelApplicationUpdateViaTauri(): Promise<void> {
  await invoke("cancel_application_update");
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
  await invoke("sync_application_update_ui", { payload });
}

export async function showApplicationUpdateBackgroundNotificationViaTauri(
  body: string,
): Promise<void> {
  await invoke("show_application_update_background_notification", { body });
}

export async function fetchBetaReleaseTagsViaTauri(): Promise<string[]> {
  return invoke<string[]>("fetch_beta_release_tags");
}

export async function saveBetaInstallerViaTauri(
  version: string,
): Promise<string | null> {
  return invoke<string | null>("save_beta_installer", { version });
}
