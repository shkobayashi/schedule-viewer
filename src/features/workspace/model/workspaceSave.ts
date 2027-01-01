// 責務: 設定ファイル保存の可否と計画を返す。
import { stripUtf8Bom } from "../../catalogs/model/stripUtf8Bom";
import { scheduleJsonFilename } from "../../schedule-file/model/scheduleFileName";
import {
  classifyOpenedJson,
  type OpenedJsonKind,
} from "./workspaceJson";
import { fieldExtensionExportFileName } from "./workspaceFieldExtensionExport";
import { relativePathBetweenFiles } from "./workspacePath";
import type { WorkspaceDocument } from "../../../core/catalog/workspaceTypes";
import {
  formatWorkspaceValidationErrors,
  validateWorkspace,
} from "../../../core/catalog/validateWorkspace";

export const WORKSPACE_SAVE_MAX_BYTES = 64 * 1024;
export const WORKSPACE_SAVE_ERROR_TITLE = "設定ファイルを保存できません";
export const WORKSPACE_SAVE_SUCCESS_TOAST =
  "設定ファイルを保存しました。このウィンドウはこの設定ファイルで開いています。";
export const WORKSPACE_SAVE_MCP_SUCCESS = "設定ファイルを保存しました。";

export const WORKSPACE_SAVE_PARTIAL_NOTE_UNBOUND =
  "途中まで書いたファイルはそのまま残っています。このウィンドウは設定ファイルでは開いていません。";
export const WORKSPACE_SAVE_PARTIAL_NOTE_BOUND =
  "途中まで書いたファイルはそのまま残っています。このウィンドウの設定ファイルは変えていません。";

export const WORKSPACE_SAVE_BIND_FAILED_PREFIX =
  "設定ファイルは保存しましたが、このウィンドウでは開けませんでした。";

const MSG_SAMPLE_OR_NO_PATH =
  "スケジュールがまだファイルに保存されていないため、設定ファイルを保存できません。先にスケジュールを保存してください。";
const MSG_DIRTY =
  "未保存の変更があります。先にスケジュールを保存してから、設定ファイルを保存してください。";
const MSG_CATALOG_DRAFT =
  "一覧の編集を終えてから、設定ファイルを保存してください。";
const MSG_SCHEDULE_TARGET =
  "選んだファイルはスケジュールのファイルなので、上書きしません。";
const MSG_UNSUPPORTED_TARGET =
  "選んだファイルは設定ファイルではないので、上書きしません。";
const MSG_SIBLING_DIFF = (filename: string) =>
  `${filename} が同じ場所に別の内容で既にあるため、何も保存していません。`;
const MSG_NAME_COLLISION =
  "この名前は、隣に書き出す一覧のファイル名と同じです。別の名前にしてください。";
const MSG_UNREADABLE = (role: string) =>
  `${role}を読めないため、設定ファイルは保存していません。`;

const DRIVE_ROLES = {
  schedule: "スケジュール",
  members: "メンバーのファイル",
  statuses: "ステータスのファイル",
  calendar: "稼働日のファイル",
  colors: "色の一覧のファイル",
  fieldExtension: "拡張項目のファイル",
  editableFieldExtension: "編集用の拡張のファイル",
} as const;

export function workspaceSaveDriveMismatchMessage(
  role: keyof typeof DRIVE_ROLES,
): string {
  if (role === "schedule") {
    return "スケジュールと設定ファイルが別のドライブにあるため、相対パスで書けません。";
  }
  return `${DRIVE_ROLES[role]}と設定ファイルが別のドライブにあるため、相対パスで書けません。`;
}

export const WORKSPACE_SAVE_MCP_PATH_REQUIRED = "saveWorkspace の path が要ります。";
export const WORKSPACE_SAVE_MCP_PATH_ABSOLUTE =
  "saveWorkspace の path には絶対パスを指定してください。";

const SIBLING_MEMBERS = "members.json";
const SIBLING_STATUSES = "statuses.json";
const SIBLING_CALENDAR = "calendar.json";
const SIBLING_COLORS = "colors.json";

export type WorkspaceSaveCatalogSlot =
  | { kind: "omit" }
  | { kind: "file"; absolutePath: string }
  | { kind: "appData"; contents: string; siblingFileName: string }
  | { kind: "unreadable"; role: keyof typeof DRIVE_ROLES };

export type AssessWorkspaceSaveReadyInput = {
  filePath: string | null;
  isDirty: boolean;
  statusTag: string | undefined;
  catalogDraftOpen: boolean;
};

export type AssessWorkspaceSaveReadyResult =
  | { ok: true }
  | { ok: false; message: string };

export function assessWorkspaceSaveReady(
  input: AssessWorkspaceSaveReadyInput,
): AssessWorkspaceSaveReadyResult {
  if (input.statusTag === "sample" || input.filePath == null) {
    return { ok: false, message: MSG_SAMPLE_OR_NO_PATH };
  }
  if (input.isDirty) {
    return { ok: false, message: MSG_DIRTY };
  }
  if (input.catalogDraftOpen) {
    return { ok: false, message: MSG_CATALOG_DRAFT };
  }
  return { ok: true };
}

export type WorkspaceSaveCopy = {
  absolutePath: string;
  contents: string;
};

export type PlanWorkspaceSaveInput = {
  workspaceAbsolutePath: string;
  scheduleAbsolutePath: string;
  members: WorkspaceSaveCatalogSlot;
  statuses: WorkspaceSaveCatalogSlot;
  calendar: WorkspaceSaveCatalogSlot;
  colors: WorkspaceSaveCatalogSlot;
  fieldExtensions: WorkspaceSaveCatalogSlot[];
  editableFieldExtension: WorkspaceSaveCatalogSlot;
  readFileText: (absolutePath: string) => Promise<string | null>;
};

export type PlanWorkspaceSaveSuccess = {
  ok: true;
  workspaceAbsolutePath: string;
  workspaceText: string;
  copies: WorkspaceSaveCopy[];
  scheduleAbsolutePath: string;
};

export type PlanWorkspaceSaveFailure = {
  ok: false;
  message: string;
};

export type PlanWorkspaceSaveResult =
  | PlanWorkspaceSaveSuccess
  | PlanWorkspaceSaveFailure;

function pathsEqual(a: string, b: string): boolean {
  const norm = (p: string) => p.replace(/\\/g, "/");
  const windowsStyle = (p: string) =>
    /^[A-Za-z]:/.test(p) || p.includes("\\");
  if (windowsStyle(a) || windowsStyle(b)) {
    return norm(a).toLowerCase() === norm(b).toLowerCase();
  }
  return norm(a) === norm(b);
}

function isJsonFilePath(path: string): boolean {
  const name = scheduleJsonFilename(path);
  if (!name) return false;
  const dot = name.lastIndexOf(".");
  if (dot < 0) return false;
  return name.slice(dot + 1).toLowerCase() === "json";
}

function orderedWorkspaceDocument(doc: WorkspaceDocument): Record<string, unknown> {
  const out: Record<string, unknown> = {
    schemaVersion: doc.schemaVersion,
    schedule: doc.schedule,
  };
  if (doc.members != null) out.members = doc.members;
  if (doc.statuses != null) out.statuses = doc.statuses;
  if (doc.calendar != null) out.calendar = doc.calendar;
  if (doc.colors != null) out.colors = doc.colors;
  if (doc.fieldExtensions != null) out.fieldExtensions = doc.fieldExtensions;
  if (doc.editableFieldExtension != null) {
    out.editableFieldExtension = doc.editableFieldExtension;
  }
  return out;
}

function workspaceTooLarge(text: string): string | null {
  if (text.length > WORKSPACE_SAVE_MAX_BYTES) {
    return "設定ファイルが大きすぎます（上限 64 KB）";
  }
  return null;
}

async function classifyExistingTarget(
  path: string,
  readFileText: (absolutePath: string) => Promise<string | null>,
): Promise<OpenedJsonKind | "missing" | "read_error"> {
  let text: string | null;
  try {
    text = await readFileText(path);
  } catch {
    return "read_error";
  }
  if (text == null) return "missing";
  try {
    const data = JSON.parse(stripUtf8Bom(text));
    return classifyOpenedJson(data);
  } catch {
    return "unsupported";
  }
}

type ResolvedSlot =
  | { kind: "omit" }
  | {
      kind: "relative";
      relativePath: string;
      copy?: WorkspaceSaveCopy;
    };

async function resolveCatalogSlot(
  workspacePath: string,
  slot: WorkspaceSaveCatalogSlot,
  driveRole: keyof typeof DRIVE_ROLES,
): Promise<{ ok: true; resolved: ResolvedSlot } | { ok: false; message: string }> {
  if (slot.kind === "omit") {
    return { ok: true, resolved: { kind: "omit" } };
  }
  if (slot.kind === "unreadable") {
    return { ok: false, message: MSG_UNREADABLE(DRIVE_ROLES[slot.role]) };
  }
  if (slot.kind === "file") {
    const relative = relativePathBetweenFiles(workspacePath, slot.absolutePath);
    if (!relative) {
      return { ok: false, message: workspaceSaveDriveMismatchMessage(driveRole) };
    }
    return { ok: true, resolved: { kind: "relative", relativePath: relative } };
  }
  const absoluteSibling = siblingAbsolutePath(workspacePath, slot.siblingFileName);
  return {
    ok: true,
    resolved: {
      kind: "relative",
      relativePath: slot.siblingFileName,
      copy: { absolutePath: absoluteSibling, contents: slot.contents },
    },
  };
}

function siblingAbsolutePath(workspacePath: string, fileName: string): string {
  const parent = workspacePath.replace(/[/\\][^/\\]+$/, "");
  const sep = workspacePath.includes("\\") ? "\\" : "/";
  return `${parent}${sep}${fileName}`;
}

export async function planWorkspaceSave(
  input: PlanWorkspaceSaveInput,
): Promise<PlanWorkspaceSaveResult> {
  const workspacePath = input.workspaceAbsolutePath;
  if (!isJsonFilePath(workspacePath)) {
    return { ok: false, message: "JSON ファイル以外には保存できません" };
  }
  if (pathsEqual(workspacePath, input.scheduleAbsolutePath)) {
    return { ok: false, message: MSG_SCHEDULE_TARGET };
  }
  const existingKind = await classifyExistingTarget(
    workspacePath,
    input.readFileText,
  );
  if (existingKind === "read_error") {
    return { ok: false, message: MSG_UNSUPPORTED_TARGET };
  }
  if (existingKind === "schedule") {
    return { ok: false, message: MSG_SCHEDULE_TARGET };
  }
  if (existingKind === "unsupported") {
    return { ok: false, message: MSG_UNSUPPORTED_TARGET };
  }

  const scheduleRel = relativePathBetweenFiles(
    workspacePath,
    input.scheduleAbsolutePath,
  );
  if (!scheduleRel) {
    return { ok: false, message: workspaceSaveDriveMismatchMessage("schedule") };
  }

  const members = await resolveCatalogSlot(
    workspacePath,
    input.members,
    "members",
  );
  if (!members.ok) return members;
  const statuses = await resolveCatalogSlot(
    workspacePath,
    input.statuses,
    "statuses",
  );
  if (!statuses.ok) return statuses;
  const calendar = await resolveCatalogSlot(
    workspacePath,
    input.calendar,
    "calendar",
  );
  if (!calendar.ok) return calendar;
  const colors = await resolveCatalogSlot(
    workspacePath,
    input.colors,
    "colors",
  );
  if (!colors.ok) return colors;

  const fieldRelPaths: string[] = [];
  const copies: WorkspaceSaveCopy[] = [];
  const fieldCopies: WorkspaceSaveCopy[] = [];
  for (const slot of input.fieldExtensions) {
    if (slot.kind === "omit") continue;
    if (slot.kind === "unreadable") {
      return { ok: false, message: MSG_UNREADABLE(DRIVE_ROLES.fieldExtension) };
    }
    const resolved = await resolveCatalogSlot(
      workspacePath,
      slot,
      "fieldExtension",
    );
    if (!resolved.ok) return resolved;
    if (resolved.resolved.kind === "relative") {
      fieldRelPaths.push(resolved.resolved.relativePath);
      if (resolved.resolved.copy) {
        fieldCopies.push(resolved.resolved.copy);
      }
    }
  }

  let editableRel: string | undefined;
  if (input.editableFieldExtension.kind === "unreadable") {
    return {
      ok: false,
      message: MSG_UNREADABLE(DRIVE_ROLES.editableFieldExtension),
    };
  }
  if (input.editableFieldExtension.kind === "file") {
    const relative = relativePathBetweenFiles(
      workspacePath,
      input.editableFieldExtension.absolutePath,
    );
    if (!relative) {
      return {
        ok: false,
        message: workspaceSaveDriveMismatchMessage("editableFieldExtension"),
      };
    }
    editableRel = relative;
  }

  const collectCopy = (resolved: ResolvedSlot) => {
    if (resolved.kind === "relative" && resolved.copy) {
      copies.push(resolved.copy);
    }
  };
  collectCopy(members.resolved);
  collectCopy(statuses.resolved);
  collectCopy(calendar.resolved);
  collectCopy(colors.resolved);
  copies.push(...fieldCopies);

  const workspaceBaseName =
    scheduleJsonFilename(workspacePath)?.toLowerCase() ?? "";
  const siblingNames = new Set<string>();
  for (const copy of copies) {
    const name =
      scheduleJsonFilename(copy.absolutePath)?.toLowerCase() ?? "";
    if (name) siblingNames.add(name);
  }

  if (workspaceBaseName && siblingNames.has(workspaceBaseName)) {
    return { ok: false, message: MSG_NAME_COLLISION };
  }

  for (const copy of copies) {
    if (pathsEqual(copy.absolutePath, input.scheduleAbsolutePath)) {
      return { ok: false, message: MSG_SCHEDULE_TARGET };
    }
  }

  const copiesToCheck = [...copies];
  for (const copy of copiesToCheck) {
    const fileName =
      scheduleJsonFilename(copy.absolutePath) ?? copy.absolutePath;
    let existing: string | null;
    try {
      existing = await input.readFileText(copy.absolutePath);
    } catch {
      return { ok: false, message: MSG_SIBLING_DIFF(fileName) };
    }
    if (existing != null && existing !== copy.contents) {
      return { ok: false, message: MSG_SIBLING_DIFF(fileName) };
    }
    if (existing != null && existing === copy.contents) {
      const index = copies.findIndex((c) =>
        pathsEqual(c.absolutePath, copy.absolutePath),
      );
      if (index >= 0) copies.splice(index, 1);
    }
  }

  const document: WorkspaceDocument = {
    schemaVersion: 1,
    schedule: scheduleRel,
    ...(members.resolved.kind === "relative" && input.members.kind !== "omit"
      ? { members: members.resolved.relativePath }
      : {}),
    ...(statuses.resolved.kind === "relative" && input.statuses.kind !== "omit"
      ? { statuses: statuses.resolved.relativePath }
      : {}),
    ...(calendar.resolved.kind === "relative" && input.calendar.kind !== "omit"
      ? { calendar: calendar.resolved.relativePath }
      : {}),
    ...(colors.resolved.kind === "relative" && input.colors.kind !== "omit"
      ? { colors: colors.resolved.relativePath }
      : {}),
    ...(fieldRelPaths.length > 0 ? { fieldExtensions: fieldRelPaths } : {}),
    ...(editableRel != null ? { editableFieldExtension: editableRel } : {}),
  };

  const workspaceText = `${JSON.stringify(orderedWorkspaceDocument(document), null, 2)}\n`;
  const validated = validateWorkspace(JSON.parse(workspaceText));
  if (!validated.ok) {
    return {
      ok: false,
      message: formatWorkspaceValidationErrors(validated.errors),
    };
  }
  const tooLarge = workspaceTooLarge(workspaceText);
  if (tooLarge) {
    return { ok: false, message: tooLarge };
  }

  return {
    ok: true,
    workspaceAbsolutePath: workspacePath,
    workspaceText,
    copies,
    scheduleAbsolutePath: input.scheduleAbsolutePath,
  };
}

export function fixedSiblingCatalogNames(): readonly string[] {
  return [SIBLING_MEMBERS, SIBLING_STATUSES, SIBLING_CALENDAR, SIBLING_COLORS];
}

export function workspaceSaveMembersSiblingName(): string {
  return SIBLING_MEMBERS;
}

export function workspaceSaveStatusesSiblingName(): string {
  return SIBLING_STATUSES;
}

export function workspaceSaveCalendarSiblingName(): string {
  return SIBLING_CALENDAR;
}

export function workspaceSaveColorsSiblingName(): string {
  return SIBLING_COLORS;
}

export function workspaceSaveFieldSiblingName(catalogId: string): string {
  return fieldExtensionExportFileName(catalogId);
}

export function siblingAbsolutePathForWorkspace(
  workspacePath: string,
  siblingFileName: string,
): string {
  return siblingAbsolutePath(workspacePath, siblingFileName);
}