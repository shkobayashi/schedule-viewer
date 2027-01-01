// 責務: 設定ファイル保存の Tauri 呼び出しを扱う。
import { invoke } from "@tauri-apps/api/core";

export type WorkspaceSaveCopyPayload = {
  path: string;
  contents: string;
};

export async function pickWorkspaceSavePathViaTauri(input: {
  suggestedName: string;
  directory: string | null;
}): Promise<string | null> {
  return invoke<string | null>("pick_workspace_save_path", {
    suggestedName: input.suggestedName,
    directory: input.directory,
  });
}

export async function saveWorkspaceAtPathViaTauri(input: {
  workspacePath: string;
  workspaceText: string;
  schedulePath: string;
  copies: WorkspaceSaveCopyPayload[];
  wasBound: boolean;
}): Promise<void> {
  await invoke("save_workspace_at_path", {
    workspacePath: input.workspacePath,
    workspaceText: input.workspaceText,
    schedulePath: input.schedulePath,
    copies: input.copies,
    wasBound: input.wasBound,
  });
}