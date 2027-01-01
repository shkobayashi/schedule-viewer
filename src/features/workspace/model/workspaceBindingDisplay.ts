// 責務: 設定ファイル束縛の表示用の値、エラー文、要約を返す。
import type { CalendarDocument } from "../../../core/catalog/calendarTypes";
import type { ColorItem } from "../../../core/catalog/colorCatalog";
import type { FieldExtensionDocument } from "../../../core/catalog/fieldExtensionTypes";
import type { Member } from "../../../core/catalog/memberTypes";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import type {
  WorkspaceCalendarState,
  WorkspaceColorsState,
  WorkspaceEditableFieldExtensionState,
  WorkspaceFieldExtensionsState,
  WorkspaceMemberState,
  WorkspaceStatusesState,
  WorkspaceWindowBinding,
} from "../../../core/catalog/workspaceTypes";
import { workspaceFileDisplayLabel } from "./workspaceDisplay";
import { workspaceSidecarLabel } from "./workspaceJson";

export const WORKSPACE_STARTUP_FAILED_MESSAGE =
  "設定ファイルを読み込めませんでした。中のスケジュールは開いていません。";

export const WORKSPACE_DESKTOP_ONLY_MESSAGE =
  "設定ファイルはデスクトップ版で開いてください。\n今の画面はそのままです。";

export const WORKSPACE_DESKTOP_ONLY_DIALOG_TITLE = "設定ファイルは開けません";

export function workspaceMembersForDisplay(
  members: WorkspaceMemberState,
): Member[] | null {
  if (members.kind === "loaded") return members.members;
  return null;
}

export function workspaceMemberCatalogLabel(
  members: WorkspaceMemberState,
): string | null {
  if (members.kind === "loaded") return members.label;
  if (members.kind === "unset") return null;
  return null;
}

export function workspaceCalendarForDisplay(
  calendar: WorkspaceCalendarState,
): CalendarDocument | null {
  if (calendar.kind === "loaded") return calendar.document;
  return null;
}

export function workspaceMemberError(members: WorkspaceMemberState): string | null {
  return members.kind === "error" ? members.message : null;
}

export function workspaceCalendarError(
  calendar: WorkspaceCalendarState,
): string | null {
  return calendar.kind === "error" ? calendar.message : null;
}

export function workspaceStatusesForDisplay(
  statuses: WorkspaceStatusesState,
): StatusItem[] | null {
  if (statuses.kind === "loaded") return [...statuses.items];
  return null;
}

export function workspaceStatusesCatalogLabel(
  statuses: WorkspaceStatusesState,
): string | null {
  if (statuses.kind === "loaded") return statuses.label;
  if (statuses.kind === "unset") return null;
  return null;
}

export function workspaceStatusesError(
  statuses: WorkspaceStatusesState,
): string | null {
  return statuses.kind === "error" ? statuses.message : null;
}

export function workspaceColorsForDisplay(
  colors: WorkspaceColorsState,
): ColorItem[] | null {
  if (colors.kind === "loaded") return [...colors.items];
  return null;
}

export function workspaceColorsCatalogLabel(
  colors: WorkspaceColorsState,
): string | null {
  if (colors.kind === "loaded") return colors.label;
  if (colors.kind === "unset") return null;
  return null;
}

export function workspaceColorsError(
  colors: WorkspaceColorsState,
): string | null {
  return colors.kind === "error" ? colors.message : null;
}

export function workspaceFieldExtensionsForDisplay(
  fieldExtensions: WorkspaceFieldExtensionsState,
): FieldExtensionDocument[] | null {
  if (fieldExtensions.kind === "loaded") return [...fieldExtensions.documents];
  return null;
}

export function workspaceMergedFieldExtensionsForDisplay(
  fieldExtensions: WorkspaceFieldExtensionsState,
  editable: WorkspaceEditableFieldExtensionState,
): FieldExtensionDocument[] {
  const pinned = workspaceFieldExtensionsForDisplay(fieldExtensions) ?? [];
  if (editable.kind === "loaded") {
    return [...pinned, editable.document];
  }
  return pinned;
}

export function workspaceFieldExtensionsError(
  fieldExtensions: WorkspaceFieldExtensionsState,
): string | null {
  return fieldExtensions.kind === "error" ? fieldExtensions.message : null;
}

export function workspaceEditableFieldExtensionError(
  editable: WorkspaceEditableFieldExtensionState,
): string | null {
  return editable.kind === "error" ? editable.message : null;
}

export function workspacePinnedFieldExtensionPluginIds(
  fieldExtensions: WorkspaceFieldExtensionsState,
): readonly string[] {
  if (fieldExtensions.kind !== "loaded") return [];
  return fieldExtensions.documents.map((doc) => doc.id);
}

export function workspaceBindingSummary(binding: WorkspaceWindowBinding): {
  membersLabel: string;
  calendarLabel: string;
  statusesLabel: string;
  colorsLabel: string;
  fieldExtensionsLabel: string;
  editableFieldExtensionLabel: string;
} {
  const membersLabel =
    binding.members.kind === "loaded" && binding.resolved.membersPath
      ? workspaceFileDisplayLabel(binding.resolved.membersPath)
      : binding.members.kind === "loaded"
        ? binding.members.label
        : binding.document.members == null
          ? "未選択"
          : workspaceSidecarLabel(binding.document.members);
  const calendarLabel =
    binding.calendar.kind === "loaded" && binding.resolved.calendarPath
      ? workspaceFileDisplayLabel(binding.resolved.calendarPath)
      : binding.calendar.kind === "loaded"
        ? binding.calendar.label
        : binding.document.calendar == null
          ? "未設定（土日を塗る）"
          : workspaceSidecarLabel(binding.document.calendar);
  const statusesLabel =
    binding.statuses.kind === "loaded" && binding.resolved.statusesPath
      ? workspaceFileDisplayLabel(binding.resolved.statusesPath)
      : binding.statuses.kind === "loaded"
        ? binding.statuses.label
        : binding.document.statuses == null
          ? "組み込みの三件"
          : workspaceSidecarLabel(binding.document.statuses);
  const colorsLabel =
    binding.colors.kind === "loaded" && binding.resolved.colorsPath
      ? workspaceFileDisplayLabel(binding.resolved.colorsPath)
      : binding.colors.kind === "loaded"
        ? binding.colors.label
        : binding.document.colors == null
          ? "未選択"
          : workspaceSidecarLabel(binding.document.colors);
  const fieldExtensionsLabel =
    binding.fieldExtensions.kind === "loaded"
      ? binding.fieldExtensions.documents.map((doc) => doc.name).join("、")
      : binding.document.fieldExtensions == null ||
          binding.document.fieldExtensions.length === 0
        ? "なし"
        : binding.document.fieldExtensions
            .map((relative) => workspaceSidecarLabel(relative))
            .join("、");
  const editableFieldExtensionLabel =
    binding.editableFieldExtension.kind === "loaded"
      ? binding.editableFieldExtension.document.name
      : binding.document.editableFieldExtension == null
        ? "未作成"
        : workspaceSidecarLabel(binding.document.editableFieldExtension);
  return {
    membersLabel,
    calendarLabel,
    statusesLabel,
    colorsLabel,
    fieldExtensionsLabel,
    editableFieldExtensionLabel,
  };
}
