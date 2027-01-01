// 責務: MCP のカレンダー操作を検証し、保存計画を返す。
import type { McpSetViewCalendarAction } from "./mcpSetView";
import type { WorkspaceWindowBinding } from "../../../core/catalog/workspaceTypes";
import { calendarCatalogIdFromFilename } from "../../catalogs/model/calendarCatalogId";
import {
  planWorkspaceSave,
  type WorkspaceSaveCatalogSlot,
} from "../../workspace/model/workspaceSave";

export type McpCalendarActionResult =
  | { ok: true; text: string }
  | { ok: false; message: string };

export type McpCalendarActionDeps = {
  workspaceBinding: WorkspaceWindowBinding | null;
  scheduleFilePath: string | null;
  catalogSelection: {
    selectedMemberCatalogId: string | null;
    selectedStatusCatalogId: string | null;
    selectedColorCatalogId: string | null;
    selectedCalendarCatalogId: string | null;
    selectedFieldExtensionIds: readonly string[];
  };
  collectWorkspaceSaveSlots: (input: {
    workspaceBinding: WorkspaceWindowBinding | null;
    selectedMemberCatalogId: string | null;
    selectedStatusCatalogId: string | null;
    selectedColorCatalogId: string | null;
    selectedCalendarCatalogId: string | null;
    selectedFieldExtensionIds: readonly string[];
    omitBoundWorkspaceCalendar?: boolean;
  }) => Promise<{
    members: WorkspaceSaveCatalogSlot;
    statuses: WorkspaceSaveCatalogSlot;
    calendar: WorkspaceSaveCatalogSlot;
    colors: WorkspaceSaveCatalogSlot;
    fieldExtensions: WorkspaceSaveCatalogSlot[];
    editableFieldExtension: WorkspaceSaveCatalogSlot;
  }>;
  selectCatalog: (catalogId: string | null) => Promise<void>;
  importCatalog: (
    catalogId: string,
    contents: string,
    overwrite: boolean,
  ) => Promise<void>;
  readDroppedCalendarFile: (path: string) => Promise<string>;
  readFileText: (path: string) => Promise<string | null>;
  saveWorkspace: (input: {
    workspacePath: string;
    workspaceText: string;
    schedulePath: string;
    copies: { path: string; contents: string }[];
  }) => Promise<void>;
  applyWorkspaceFile: (
    workspacePath: string,
    workspaceText: string,
  ) => Promise<McpCalendarActionResult>;
};

export async function executeMcpCalendarAction(
  deps: McpCalendarActionDeps,
  action: McpSetViewCalendarAction,
): Promise<McpCalendarActionResult> {
  if (action.kind === "clear") {
    if (deps.workspaceBinding) {
      return {
        ok: false,
        message:
          "設定ファイルで開いているため、ライブラリの選択だけを外せません。",
      };
    }
    await deps.selectCatalog(null);
    return { ok: true, text: "稼働日の選択を解除しました。" };
  }

  if (action.kind === "removeBinding") {
    if (!deps.workspaceBinding) {
      return {
        ok: false,
        message: "設定ファイルで開いていないため、稼働日の指定を外せません。",
      };
    }
    const schedulePath = deps.scheduleFilePath;
    if (!schedulePath) {
      return { ok: false, message: "開いているファイルがありません。" };
    }
    const slots = await deps.collectWorkspaceSaveSlots({
      workspaceBinding: deps.workspaceBinding,
      omitBoundWorkspaceCalendar: true,
      ...deps.catalogSelection,
    });
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: deps.workspaceBinding.workspacePath,
      scheduleAbsolutePath: schedulePath,
      ...slots,
      readFileText: deps.readFileText,
    });
    if (!planned.ok) {
      return { ok: false, message: planned.message };
    }
    try {
      await deps.saveWorkspace({
        workspacePath: planned.workspaceAbsolutePath,
        workspaceText: planned.workspaceText,
        schedulePath: planned.scheduleAbsolutePath,
        copies: planned.copies.map((copy) => ({
          path: copy.absolutePath,
          contents: copy.contents,
        })),
      });
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : "設定ファイルを保存できませんでした。",
      };
    }
    const applied = await deps.applyWorkspaceFile(
      planned.workspaceAbsolutePath,
      planned.workspaceText,
    );
    if (!applied.ok) {
      return applied;
    }
    return {
      ok: true,
      text: "設定ファイルから稼働日の指定を外しました。同じ設定ファイルを開いているウィンドウは土日を塗ります。",
    };
  }

  if (deps.workspaceBinding) {
    return {
      ok: false,
      message: "設定ファイルで開いているため、ライブラリへ取り込めません。",
    };
  }
  try {
    const contents = await deps.readDroppedCalendarFile(action.path);
    const fileName = action.path.split(/[/\\]/).pop() ?? action.path;
    const catalogId = calendarCatalogIdFromFilename(fileName);
    await deps.importCatalog(catalogId, contents, true);
    return { ok: true, text: action.path };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "稼働日を取り込めませんでした。",
    };
  }
}