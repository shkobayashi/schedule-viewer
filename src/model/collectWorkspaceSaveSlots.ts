import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "@tauri-apps/api/core";
import {
  fieldExtensionExportFileName,
  normalizeFieldExtensionExportContents,
} from "../features/workspace/model/workspaceFieldExtensionExport";
import type { WorkspaceSaveCatalogSlot } from "../features/workspace/model/workspaceSave";
import {
  workspaceSaveCalendarSiblingName,
  workspaceSaveColorsSiblingName,
  workspaceSaveMembersSiblingName,
  workspaceSaveStatusesSiblingName,
} from "../features/workspace/model/workspaceSave";
import type { WorkspaceWindowBinding } from "../core/catalog/workspaceTypes";

export type CollectWorkspaceSaveSlotsInput = {
  workspaceBinding: WorkspaceWindowBinding | null;
  selectedMemberCatalogId: string | null;
  selectedStatusCatalogId: string | null;
  selectedColorCatalogId: string | null;
  selectedCalendarCatalogId: string | null;
  selectedFieldExtensionIds: readonly string[];
  /** Bound workspace: omit the `calendar` key when removing the workspace calendar binding. */
  omitBoundWorkspaceCalendar?: boolean;
};

export async function collectWorkspaceSaveSlots(
  input: CollectWorkspaceSaveSlotsInput,
): Promise<{
  members: WorkspaceSaveCatalogSlot;
  statuses: WorkspaceSaveCatalogSlot;
  calendar: WorkspaceSaveCatalogSlot;
  colors: WorkspaceSaveCatalogSlot;
  fieldExtensions: WorkspaceSaveCatalogSlot[];
  editableFieldExtension: WorkspaceSaveCatalogSlot;
}> {
  if (input.workspaceBinding) {
    const binding = input.workspaceBinding;
    const members: WorkspaceSaveCatalogSlot =
      binding.members.kind === "loaded" && binding.resolved.membersPath
        ? { kind: "file", absolutePath: binding.resolved.membersPath }
        : binding.members.kind === "error"
          ? { kind: "unreadable", role: "members" }
          : { kind: "omit" };
    const statuses: WorkspaceSaveCatalogSlot =
      binding.statuses.kind === "loaded" && binding.resolved.statusesPath
        ? { kind: "file", absolutePath: binding.resolved.statusesPath }
        : binding.statuses.kind === "error"
          ? { kind: "unreadable", role: "statuses" }
          : { kind: "omit" };
    const calendar: WorkspaceSaveCatalogSlot = input.omitBoundWorkspaceCalendar
      ? { kind: "omit" }
      : binding.calendar.kind === "loaded" && binding.resolved.calendarPath
        ? { kind: "file", absolutePath: binding.resolved.calendarPath }
        : binding.calendar.kind === "error"
          ? { kind: "unreadable", role: "calendar" }
          : { kind: "omit" };
    const colors: WorkspaceSaveCatalogSlot =
      binding.colors.kind === "loaded" && binding.resolved.colorsPath
        ? { kind: "file", absolutePath: binding.resolved.colorsPath }
        : binding.colors.kind === "error"
          ? { kind: "unreadable", role: "colors" }
          : { kind: "omit" };
    const fieldExtensions: WorkspaceSaveCatalogSlot[] = [];
    if (binding.fieldExtensions.kind === "loaded") {
      for (const path of binding.resolved.fieldExtensionPaths) {
        if (path) {
          fieldExtensions.push({ kind: "file", absolutePath: path });
        }
      }
    } else if (binding.fieldExtensions.kind === "error") {
      fieldExtensions.push({ kind: "unreadable", role: "fieldExtension" });
    }
    const editableFieldExtension: WorkspaceSaveCatalogSlot =
      binding.editableFieldExtension.kind === "loaded" &&
      binding.resolved.editableFieldExtensionPath
        ? {
            kind: "file",
            absolutePath: binding.resolved.editableFieldExtensionPath,
          }
        : binding.editableFieldExtension.kind === "error"
          ? { kind: "unreadable", role: "editableFieldExtension" }
          : { kind: "omit" };
    return {
      members,
      statuses,
      calendar,
      colors,
      fieldExtensions,
      editableFieldExtension,
    };
  }

  if (!isTauri()) {
    return {
      members: { kind: "omit" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
    };
  }

  let members: WorkspaceSaveCatalogSlot = { kind: "omit" };
  if (input.selectedMemberCatalogId) {
    const text = await invoke<string | null>("read_member_catalog", {
      catalogId: input.selectedMemberCatalogId,
    });
    if (text) {
      members = {
        kind: "appData",
        contents: normalizeFieldExtensionExportContents(text),
        siblingFileName: workspaceSaveMembersSiblingName(),
      };
    } else {
      members = { kind: "unreadable", role: "members" };
    }
  }

  let statuses: WorkspaceSaveCatalogSlot = { kind: "omit" };
  if (input.selectedStatusCatalogId) {
    const text = await invoke<string | null>("read_status_catalog", {
      catalogId: input.selectedStatusCatalogId,
    });
    if (text) {
      statuses = {
        kind: "appData",
        contents: normalizeFieldExtensionExportContents(text),
        siblingFileName: workspaceSaveStatusesSiblingName(),
      };
    } else {
      statuses = { kind: "unreadable", role: "statuses" };
    }
  }

  let calendar: WorkspaceSaveCatalogSlot = { kind: "omit" };
  if (input.selectedCalendarCatalogId) {
    const text = await invoke<string | null>("read_calendar_catalog", {
      catalogId: input.selectedCalendarCatalogId,
    });
    if (text) {
      calendar = {
        kind: "appData",
        contents: normalizeFieldExtensionExportContents(text),
        siblingFileName: workspaceSaveCalendarSiblingName(),
      };
    } else {
      calendar = { kind: "unreadable", role: "calendar" };
    }
  }

  let colors: WorkspaceSaveCatalogSlot = { kind: "omit" };
  if (input.selectedColorCatalogId) {
    const text = await invoke<string | null>("read_color_catalog", {
      catalogId: input.selectedColorCatalogId,
    });
    if (text) {
      colors = {
        kind: "appData",
        contents: normalizeFieldExtensionExportContents(text),
        siblingFileName: workspaceSaveColorsSiblingName(),
      };
    } else {
      colors = { kind: "unreadable", role: "colors" };
    }
  }

  const extensionContentsById: Record<string, string | null> = {};
  for (const catalogId of input.selectedFieldExtensionIds) {
    const text = await invoke<string | null>("read_field_extension_catalog", {
      catalogId,
    });
    extensionContentsById[catalogId] = text;
  }
  const fieldExtensions: WorkspaceSaveCatalogSlot[] = [];
  for (const catalogId of input.selectedFieldExtensionIds) {
    const text = extensionContentsById[catalogId];
    if (text == null || text.length === 0) {
      fieldExtensions.push({ kind: "unreadable", role: "fieldExtension" });
      continue;
    }
    fieldExtensions.push({
      kind: "appData",
      contents: normalizeFieldExtensionExportContents(text),
      siblingFileName: fieldExtensionExportFileName(catalogId),
    });
  }

  return {
    members,
    statuses,
    calendar,
    colors,
    fieldExtensions,
    editableFieldExtension: { kind: "omit" },
  };
}