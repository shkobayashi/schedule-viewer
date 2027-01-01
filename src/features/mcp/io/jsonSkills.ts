// 責務: JSON 作成スキルを Tauri で置くか外す。
import { invoke, isTauri } from "@tauri-apps/api/core";

import type {
  JsonSkillHomeDirs,
  JsonSkillToolSelection,
} from "../model/jsonSkillToolSelection";

export type JsonSkillScope = "user" | "project";

export type InstallJsonSkillsParams = JsonSkillToolSelection & {
  scope: JsonSkillScope;
  projectFolder: string | null;
  replace: boolean;
};

export type InstallJsonSkillsResult = {
  installedPaths: string[];
  existingPaths: string[];
  claudeUserShadows: string[];
};

export type UninstallJsonSkillsParams = JsonSkillToolSelection & {
  scope: JsonSkillScope;
  projectFolder: string | null;
};

export type UninstallJsonSkillsResult = {
  removedPaths: string[];
  missingPaths: string[];
};

export async function fetchJsonSkillHomeDirs(): Promise<JsonSkillHomeDirs> {
  if (!isTauri()) {
    return { cursor: false, claude: false, copilot: false };
  }
  return invoke<JsonSkillHomeDirs>("json_skill_home_dirs");
}

export async function pickJsonSkillFolder(): Promise<string | null> {
  if (!isTauri()) {
    return null;
  }
  return invoke<string | null>("pick_json_skill_folder");
}

export async function installJsonSkills(
  params: InstallJsonSkillsParams,
): Promise<InstallJsonSkillsResult> {
  if (!isTauri()) {
    throw new Error("JSON作成スキルはデスクトップ版でのみ置けます。");
  }
  return invoke<InstallJsonSkillsResult>("install_json_skills", { params });
}

export async function uninstallJsonSkills(
  params: UninstallJsonSkillsParams,
): Promise<UninstallJsonSkillsResult> {
  if (!isTauri()) {
    throw new Error("JSON作成スキルはデスクトップ版でのみ外せます。");
  }
  return invoke<UninstallJsonSkillsResult>("uninstall_json_skills", { params });
}
