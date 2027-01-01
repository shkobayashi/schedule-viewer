import { invoke, isTauri } from "@tauri-apps/api/core";
import { stripUtf8Bom } from "../features/catalogs/model/stripUtf8Bom";
import { validateMembers, formatMembersValidationErrors } from "../core/catalog/validateMembers";
import { validateCalendar, formatCalendarValidationErrors } from "../core/catalog/validateCalendar";
import {
  parseWorkspaceText,
  resolveWorkspacePaths,
} from "../features/workspace/model/workspaceJson";
import {
  formatStatusesValidationErrors,
  validateStatuses,
} from "../core/catalog/validateStatuses";
import {
  formatColorsValidationErrors,
  validateColors,
} from "../core/catalog/validateColors";
import {
  formatFieldExtensionsValidationErrors,
  validateFieldExtensions,
} from "../core/catalog/validateFieldExtensions";
import type {
  WorkspaceCalendarState,
  WorkspaceColorsState,
  WorkspaceEditableFieldExtensionState,
  WorkspaceFieldExtensionsState,
  WorkspaceMemberState,
  WorkspaceStatusesState,
  WorkspaceWindowBinding,
} from "../core/catalog/workspaceTypes";
import type { FieldExtensionDocument } from "../core/catalog/fieldExtensionTypes";
import { parseScheduleText } from "../features/schedule-file/model/parseScheduleText";
import { SCHEDULE_FILE_NOT_FOUND } from "../features/schedule-file/model/scheduleFileErrors";
import { MAX_SCHEDULE_BYTES } from "../features/schedule-file/model/scheduleFileLimits";
import { scheduleJsonFilename } from "../features/schedule-file/model/scheduleFileName";
import { schedulePathKey } from "../features/schedule-file/model/schedulePathKey";
import { classifyOpenedJson } from "../features/workspace/model/workspaceJson";
import { errorMessage } from "./errors";

export const WORKSPACE_MEMBERS_MAX_BYTES = 2 * 1024 * 1024;
export const WORKSPACE_CALENDAR_MAX_BYTES = 2 * 1024 * 1024;
export const WORKSPACE_STATUSES_MAX_BYTES = 2 * 1024 * 1024;
export const WORKSPACE_COLORS_MAX_BYTES = 2 * 1024 * 1024;
export const WORKSPACE_FIELD_EXTENSIONS_MAX_BYTES = 2 * 1024 * 1024;

function mapMembersReadError(error: unknown): string {
  const message = errorMessage(error, "メンバー設定を読み込めませんでした。");
  if (message === SCHEDULE_FILE_NOT_FOUND) {
    return "メンバー設定を読み込めませんでした。";
  }
  if (error instanceof SyntaxError) {
    return "メンバー JSON の形式が正しくありません。";
  }
  if (message.startsWith("Unexpected token") || message.startsWith("JSON")) {
    return "メンバー JSON の形式が正しくありません。";
  }
  return message;
}

function mapStatusesReadError(error: unknown): string {
  const message = errorMessage(error, "ステータス設定を読み込めませんでした。");
  if (message === SCHEDULE_FILE_NOT_FOUND) {
    return "ステータス設定を読み込めませんでした。";
  }
  if (error instanceof SyntaxError) {
    return "ステータス JSON の形式が正しくありません。";
  }
  if (message.startsWith("Unexpected token") || message.startsWith("JSON")) {
    return "ステータス JSON の形式が正しくありません。";
  }
  return message;
}

function mapCalendarReadError(error: unknown): string {
  const message = errorMessage(error, "カレンダー設定を読み込めませんでした。");
  if (message === SCHEDULE_FILE_NOT_FOUND) {
    return "カレンダー設定を読み込めませんでした。";
  }
  if (error instanceof SyntaxError) {
    return "カレンダー JSON の形式が正しくありません。";
  }
  if (message.startsWith("Unexpected token") || message.startsWith("JSON")) {
    return "カレンダー JSON の形式が正しくありません。";
  }
  return message;
}

export async function readJsonFileLimitedViaTauri(
  path: string,
  maxBytes: number,
): Promise<string> {
  return invoke<string>("read_json_file_limited", { path, maxBytes });
}

export async function acceptOpenedWorkspaceViaTauri(
  workspacePath: string,
  schedulePath: string,
  scheduleContents: string,
): Promise<void> {
  await invoke("accept_opened_workspace", {
    workspacePath,
    schedulePath,
    scheduleContents,
  });
}

async function loadMembersAtPath(path: string): Promise<WorkspaceMemberState> {
  if (!isTauri()) {
    return { kind: "error", message: "メンバー設定を読み込めませんでした。" };
  }
  try {
    const text = await readJsonFileLimitedViaTauri(
      path,
      WORKSPACE_MEMBERS_MAX_BYTES,
    );
    let data: unknown;
    try {
      data = JSON.parse(stripUtf8Bom(text));
    } catch {
      return {
        kind: "error",
        message: "メンバー JSON の形式が正しくありません。",
      };
    }
    const result = validateMembers(data);
    if (!result.ok) {
      return {
        kind: "error",
        message: formatMembersValidationErrors(result.errors),
      };
    }
    return {
      kind: "loaded",
      label: scheduleJsonFilename(path) ?? path,
      members: result.document.members,
    };
  } catch (error) {
    return {
      kind: "error",
      message: mapMembersReadError(error),
    };
  }
}

function mapColorsReadError(error: unknown): string {
  const message = errorMessage(error, "色の一覧を読み込めませんでした。");
  if (message === SCHEDULE_FILE_NOT_FOUND) {
    return "色の一覧を読み込めませんでした。";
  }
  if (error instanceof SyntaxError) {
    return "色の一覧 JSON の形式が正しくありません。";
  }
  if (message.startsWith("Unexpected token") || message.startsWith("JSON")) {
    return "色の一覧 JSON の形式が正しくありません。";
  }
  return message;
}

async function loadStatusesAtPath(
  path: string,
): Promise<WorkspaceStatusesState> {
  if (!isTauri()) {
    return {
      kind: "error",
      message: "ステータス設定を読み込めませんでした。",
    };
  }
  try {
    const text = await readJsonFileLimitedViaTauri(
      path,
      WORKSPACE_STATUSES_MAX_BYTES,
    );
    let data: unknown;
    try {
      data = JSON.parse(stripUtf8Bom(text));
    } catch {
      return {
        kind: "error",
        message: "ステータス JSON の形式が正しくありません。",
      };
    }
    const result = validateStatuses(data);
    if (!result.ok) {
      return {
        kind: "error",
        message: formatStatusesValidationErrors(result.errors),
      };
    }
    return {
      kind: "loaded",
      label: scheduleJsonFilename(path) ?? path,
      items: result.document.statuses,
    };
  } catch (error) {
    return {
      kind: "error",
      message: mapStatusesReadError(error),
    };
  }
}

async function loadColorsAtPath(path: string): Promise<WorkspaceColorsState> {
  if (!isTauri()) {
    return {
      kind: "error",
      message: "色の一覧を読み込めませんでした。",
    };
  }
  try {
    const text = await readJsonFileLimitedViaTauri(
      path,
      WORKSPACE_COLORS_MAX_BYTES,
    );
    let data: unknown;
    try {
      data = JSON.parse(stripUtf8Bom(text));
    } catch {
      return {
        kind: "error",
        message: "色の一覧 JSON の形式が正しくありません。",
      };
    }
    const result = validateColors(data);
    if (!result.ok) {
      return {
        kind: "error",
        message: formatColorsValidationErrors(result.errors),
      };
    }
    return {
      kind: "loaded",
      label: scheduleJsonFilename(path) ?? path,
      items: result.document.colors,
    };
  } catch (error) {
    return {
      kind: "error",
      message: mapColorsReadError(error),
    };
  }
}

async function loadFieldExtensionsAtPaths(
  paths: readonly string[],
): Promise<WorkspaceFieldExtensionsState> {
  if (paths.length === 0) {
    return { kind: "unset" };
  }
  if (!isTauri()) {
    return {
      kind: "error",
      message: "拡張項目を読み込めませんでした。",
    };
  }
  const documents: FieldExtensionDocument[] = [];
  const loadedPaths: string[] = [];
  const seenPluginIds = new Set<string>();
  try {
    for (const path of paths) {
      const text = await readJsonFileLimitedViaTauri(
        path,
        WORKSPACE_FIELD_EXTENSIONS_MAX_BYTES,
      );
      let data: unknown;
      try {
        data = JSON.parse(stripUtf8Bom(text));
      } catch {
        return {
          kind: "error",
          message: "拡張項目 JSON の形式が正しくありません。",
        };
      }
      const result = validateFieldExtensions(data);
      if (!result.ok) {
        return {
          kind: "error",
          message: formatFieldExtensionsValidationErrors(result.errors),
        };
      }
      if (seenPluginIds.has(result.document.id)) {
        return {
          kind: "error",
          message: "設定ファイルに同じプラグイン ID の拡張が複数あります。",
        };
      }
      seenPluginIds.add(result.document.id);
      documents.push(result.document);
      loadedPaths.push(path);
    }
    return { kind: "loaded", documents, paths: loadedPaths };
  } catch (error) {
    return {
      kind: "error",
      message: errorMessage(error, "拡張項目を読み込めませんでした。"),
    };
  }
}

async function loadSingleFieldExtensionAtPath(
  path: string,
): Promise<
  | { ok: true; document: FieldExtensionDocument }
  | { ok: false; message: string }
> {
  if (!isTauri()) {
    return { ok: false, message: "拡張項目を読み込めませんでした。" };
  }
  try {
    const text = await readJsonFileLimitedViaTauri(
      path,
      WORKSPACE_FIELD_EXTENSIONS_MAX_BYTES,
    );
    let data: unknown;
    try {
      data = JSON.parse(stripUtf8Bom(text));
    } catch {
      return {
        ok: false,
        message: "拡張項目 JSON の形式が正しくありません。",
      };
    }
    const result = validateFieldExtensions(data);
    if (!result.ok) {
      return {
        ok: false,
        message: formatFieldExtensionsValidationErrors(result.errors),
      };
    }
    return { ok: true, document: result.document };
  } catch (error) {
    return {
      ok: false,
      message: errorMessage(error, "拡張項目を読み込めませんでした。"),
    };
  }
}

async function loadEditableFieldExtension(
  path: string,
  relativePath: string,
  pinnedPluginIds: ReadonlySet<string>,
): Promise<WorkspaceEditableFieldExtensionState> {
  const loaded = await loadSingleFieldExtensionAtPath(path);
  if (!loaded.ok) {
    return { kind: "error", message: loaded.message };
  }
  if (pinnedPluginIds.has(loaded.document.id)) {
    return {
      kind: "error",
      message:
        "編集用の拡張のプラグイン ID が、ピン留めの拡張と重なっています。",
    };
  }
  return {
    kind: "loaded",
    document: loaded.document,
    path,
    relativePath,
  };
}

async function loadCalendarAtPath(path: string): Promise<WorkspaceCalendarState> {
  if (!isTauri()) {
    return { kind: "error", message: "カレンダー設定を読み込めませんでした。" };
  }
  try {
    const text = await readJsonFileLimitedViaTauri(
      path,
      WORKSPACE_CALENDAR_MAX_BYTES,
    );
    let data: unknown;
    try {
      data = JSON.parse(stripUtf8Bom(text));
    } catch {
      return {
        kind: "error",
        message: "カレンダー JSON の形式が正しくありません。",
      };
    }
    const result = validateCalendar(data);
    if (!result.ok) {
      return {
        kind: "error",
        message: formatCalendarValidationErrors(result.errors),
      };
    }
    return {
      kind: "loaded",
      label: scheduleJsonFilename(path) ?? path,
      document: result.document,
    };
  } catch (error) {
    return {
      kind: "error",
      message: mapCalendarReadError(error),
    };
  }
}

export async function loadWorkspaceBinding(
  workspacePath: string,
  workspaceText: string,
): Promise<
  | { ok: true; binding: WorkspaceWindowBinding }
  | { ok: false; message: string }
> {
  const parsed = parseWorkspaceText(workspaceText);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }
  const resolved = resolveWorkspacePaths(workspacePath, parsed.document);
  if (!resolved) {
    return { ok: false, message: "設定ファイルのパスを解決できません。" };
  }
  let members: WorkspaceMemberState = { kind: "unset" };
  if (parsed.document.members != null) {
    if (resolved.membersPath) {
      members = await loadMembersAtPath(resolved.membersPath);
    } else {
      members = { kind: "error", message: "メンバー設定を読み込めませんでした。" };
    }
  }
  let calendar: WorkspaceCalendarState = { kind: "unset" };
  if (parsed.document.calendar != null) {
    if (resolved.calendarPath) {
      calendar = await loadCalendarAtPath(resolved.calendarPath);
    } else {
      calendar = { kind: "error", message: "カレンダー設定を読み込めませんでした。" };
    }
  }
  let statuses: WorkspaceStatusesState = { kind: "unset" };
  if (parsed.document.statuses != null) {
    if (resolved.statusesPath) {
      statuses = await loadStatusesAtPath(resolved.statusesPath);
    } else {
      statuses = {
        kind: "error",
        message: "ステータス設定を読み込めませんでした。",
      };
    }
  }
  let colors: WorkspaceColorsState = { kind: "unset" };
  if (parsed.document.colors != null) {
    if (resolved.colorsPath) {
      colors = await loadColorsAtPath(resolved.colorsPath);
    } else {
      colors = {
        kind: "error",
        message: "色の一覧を読み込めませんでした。",
      };
    }
  }
  let fieldExtensions: WorkspaceFieldExtensionsState = { kind: "unset" };
  if (
    parsed.document.fieldExtensions != null &&
    parsed.document.fieldExtensions.length > 0
  ) {
    fieldExtensions = await loadFieldExtensionsAtPaths(
      resolved.fieldExtensionPaths,
    );
  }
  const pinnedPluginIds = new Set<string>(
    fieldExtensions.kind === "loaded"
      ? fieldExtensions.documents.map((doc) => doc.id)
      : [],
  );
  let editableFieldExtension: WorkspaceEditableFieldExtensionState = {
    kind: "unset",
  };
  if (parsed.document.editableFieldExtension != null) {
    if (resolved.editableFieldExtensionPath) {
      editableFieldExtension = await loadEditableFieldExtension(
        resolved.editableFieldExtensionPath,
        parsed.document.editableFieldExtension,
        pinnedPluginIds,
      );
    } else {
      editableFieldExtension = {
        kind: "error",
        message: "拡張項目を読み込めませんでした。",
      };
    }
  }
  return {
    ok: true,
    binding: {
      workspacePath,
      document: parsed.document,
      resolved,
      members,
      calendar,
      statuses,
      colors,
      fieldExtensions,
      editableFieldExtension,
    },
  };
}

export type WorkspaceOpened = {
  binding: WorkspaceWindowBinding;
  schedulePath: string;
  scheduleContents: string;
};

export async function reloadWorkspaceFromDisk(
  workspacePath: string,
  currentSchedulePath: string | null,
): Promise<
  | { kind: "bindingOnly"; binding: WorkspaceWindowBinding }
  | { kind: "scheduleChange"; opened: WorkspaceOpened }
  | { kind: "error"; message: string }
> {
  try {
    const text = await readJsonFileLimitedViaTauri(workspacePath, 64 * 1024);
    const opened = await openWorkspaceFromFile(workspacePath, text);
    if (!opened.ok) {
      return { kind: "error", message: opened.message };
    }
    const same =
      currentSchedulePath != null &&
      schedulePathKey(currentSchedulePath) ===
        schedulePathKey(opened.schedulePath);
    if (same) {
      return { kind: "bindingOnly", binding: opened.binding };
    }
    return { kind: "scheduleChange", opened };
  } catch (error) {
    return {
      kind: "error",
      message: errorMessage(error, "設定ファイルを読み込めませんでした。"),
    };
  }
}

export async function openWorkspaceFromFile(
  workspacePath: string,
  workspaceText: string,
): Promise<
  | {
      ok: true;
      binding: WorkspaceWindowBinding;
      schedulePath: string;
      scheduleContents: string;
    }
  | { ok: false; message: string }
> {
  let data: unknown;
  try {
    data = JSON.parse(stripUtf8Bom(workspaceText));
  } catch {
    return { ok: false, message: "JSON の形式が正しくありません。" };
  }
  if (classifyOpenedJson(data) !== "workspace") {
    return { ok: false, message: "設定ファイルの形式が正しくありません。" };
  }
  const loaded = await loadWorkspaceBinding(workspacePath, workspaceText);
  if (!loaded.ok) {
    return loaded;
  }
  const schedulePath = loaded.binding.resolved.schedulePath;
  try {
    const scheduleContents = await readJsonFileLimitedViaTauri(
      schedulePath,
      MAX_SCHEDULE_BYTES,
    );
    const parsed = parseScheduleText(scheduleContents);
    if (!parsed.ok) {
      return { ok: false, message: parsed.message };
    }
    return {
      ok: true,
      binding: loaded.binding,
      schedulePath,
      scheduleContents,
    };
  } catch (error) {
    return {
      ok: false,
      message: errorMessage(error, "スケジュールを開けませんでした。"),
    };
  }
}
