// 責務: 絞り込み条件の表示用の値と、消えたマイルストン条件の掃除を扱う。

import { formatMilestoneOptionLabel } from "../../milestone/model/milestoneField";
import {
  activeFieldFilterCount,
  fieldFilterChipLabel,
  isFieldFilterActive,
} from "./fieldFilters";
import { BUILTIN_STATUS_ITEMS, statusLabel, type StatusItem } from "../../../core/catalog/statusCatalog";
import type {
  Milestone,
  MilestoneGroup,
  ScheduleId,
} from "../../../core/schedule/types";
import { NO_MILESTONE_FILTER, UNASSIGNED_FILTER, UNASSIGNED_LABEL } from "./scheduleFilters";
import type { ScheduleFilters } from "./scheduleFilters";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

export type FilterChipKind =
  | "assignee"
  | "status"
  | "confidence"
  | "overdue"
  | "relation"
  | "milestone"
  | "tag"
  | "search"
  | "noteSearch"
  | "lineage"
  | "milestoneGroup"
  | "milestoneMark"
  | "fieldFilter";

export type FilterChip = {
  kind: FilterChipKind;
  label: string;
  milestoneGroupId?: ScheduleId;
  milestoneId?: ScheduleId;
  tagName?: string;
  fieldKey?: string;
};

function statusFilterLabel(statuses: readonly StatusItem[], value: string): string {
  return value === "not-done" ? "完了以外" : statusLabel(statuses, value);
}

const CONFIDENCE_LABEL: Record<
  Exclude<ScheduleFilters["confidence"], "all">,
  string
> = {
  tentative: "未確定",
  committed: "確定",
};

export const DEFAULT_FILTERS: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "",
  noteSearch: "",
  fieldFilters: {},
};

export function filterChipClearPatch(
  kind: FilterChipKind,
): Partial<ScheduleFilters> {
  switch (kind) {
    case "assignee":
      return { assignee: "all" };
    case "status":
      return { status: "all" };
    case "confidence":
      return { confidence: "all" };
    case "overdue":
      return { overdue: "all" };
    case "relation":
      return { relation: "all" };
    case "milestone":
      return { milestone: "all" };
    case "tag":
      return { tags: [] };
    case "search":
      return { search: "" };
    case "noteSearch":
      return { noteSearch: "" };
    case "milestoneGroup":
      return {};
    default:
      return {};
  }
}

export function activeFilterChips(
  filters: ScheduleFilters,
  milestones: Milestone[],
  assigneeLabel: string | null,
  lineageName: string | null,
  milestoneGroups: MilestoneGroup[] = [],
  hiddenMilestoneGroupIds: readonly ScheduleId[] = [],
  hiddenMilestoneIds: readonly ScheduleId[] = [],
  scheduleTags: readonly string[] = [],
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  scheduleFields: readonly ScheduleFieldDef[] | undefined = undefined,
  lineageIncludesConnections = false,
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.assignee === UNASSIGNED_FILTER) {
    chips.push({ kind: "assignee", label: `担当: ${UNASSIGNED_LABEL}` });
  } else if (filters.assignee !== "all") {
    chips.push({
      kind: "assignee",
      label: `担当: ${assigneeLabel ?? filters.assignee}`,
    });
  }
  if (filters.status !== "all") {
    chips.push({
      kind: "status",
      label: `ステータス: ${statusFilterLabel(statuses, filters.status)}`,
    });
  }
  if (filters.confidence !== "all") {
    chips.push({
      kind: "confidence",
      label: `確度: ${CONFIDENCE_LABEL[filters.confidence]}`,
    });
  }
  if (filters.overdue === "overdue") {
    chips.push({ kind: "overdue", label: "期限: 期限超過" });
  }
  if (filters.relation === "broken") {
    chips.push({ kind: "relation", label: "前後: 破綻のみ" });
  }
  if (filters.milestone === NO_MILESTONE_FILTER) {
    chips.push({ kind: "milestone", label: "マイルストン: なし" });
  } else if (filters.milestone !== "all") {
    const milestone = milestones.find((item) => item.id === filters.milestone);
    chips.push({
      kind: "milestone",
      label: milestone
        ? `マイルストン: ${milestone.name}（${milestone.date}）`
        : `マイルストン: ${filters.milestone}`,
    });
  }
  const selectedTags = new Set(filters.tags);
  for (const tag of scheduleTags) {
    if (!selectedTags.has(tag)) continue;
    chips.push({ kind: "tag", label: `タグ: ${tag}`, tagName: tag });
  }
  const search = filters.search.trim();
  if (search) chips.push({ kind: "search", label: `タスク名: 「${search}」` });
  const noteSearch = filters.noteSearch.trim();
  if (noteSearch) {
    chips.push({ kind: "noteSearch", label: `ノート: 「${noteSearch}」` });
  }
  if (lineageName) {
    chips.push({
      kind: "lineage",
      label: lineageIncludesConnections
        ? `系統: ${lineageName}（繋がりも）`
        : `系統: ${lineageName}`,
    });
  }
  const hidden = new Set(hiddenMilestoneGroupIds);
  for (const group of milestoneGroups) {
    if (!hidden.has(group.id)) continue;
    chips.push({
      kind: "milestoneGroup",
      label: `帯の線: ${group.name}を非表示`,
      milestoneGroupId: group.id,
    });
  }
  const hiddenMarks = new Set(hiddenMilestoneIds);
  for (const milestone of milestones) {
    if (!hiddenMarks.has(milestone.id)) continue;
    chips.push({
      kind: "milestoneMark",
      label: `帯の印: ${formatMilestoneOptionLabel(milestone)}を非表示`,
      milestoneId: milestone.id,
    });
  }
  if (scheduleFields != null) {
    for (const def of scheduleFields) {
      const condition = filters.fieldFilters?.[def.key];
      if (!condition || !isFieldFilterActive(def, condition)) continue;
      const label = fieldFilterChipLabel(def, condition);
      if (!label) continue;
      chips.push({
        kind: "fieldFilter",
        label,
        fieldKey: def.key,
      });
    }
  }
  return chips;
}

/** 文書から消えたマイルストングループの非表示選択を外す。 */
export function pruneHiddenMilestoneGroupIds(
  hiddenIds: readonly ScheduleId[],
  milestoneGroups: readonly MilestoneGroup[],
): ScheduleId[] {
  const ids = new Set(milestoneGroups.map((group) => group.id));
  return hiddenIds.filter((id) => ids.has(id));
}

/** 文書から消えたマイルストンの非表示選択を外す。 */
export function pruneHiddenMilestoneIds(
  hiddenIds: readonly ScheduleId[],
  milestones: readonly Milestone[],
): ScheduleId[] {
  const ids = new Set(milestones.map((milestone) => milestone.id));
  return hiddenIds.filter((id) => ids.has(id));
}

/** 「この行だけ表示」で隠すマイルストングループの ID。空のグループも含める。 */
export function hiddenMilestoneGroupIdsForShowOnly(
  keepGroupId: ScheduleId,
  milestoneGroups: readonly MilestoneGroup[],
): ScheduleId[] {
  return milestoneGroups
    .filter((group) => group.id !== keepGroupId)
    .map((group) => group.id);
}

/** 帯に出ている別のマイルストングループ行があるか。空のグループと非表示は数えない。 */
export function hasOtherVisibleMilestoneBandGroup(
  visibleGroupIds: ReadonlySet<ScheduleId>,
  milestones: readonly Milestone[],
  currentGroupId: ScheduleId,
): boolean {
  for (const groupId of visibleGroupIds) {
    if (groupId === currentGroupId) continue;
    if (milestones.some((milestone) => milestone.groupId === groupId)) {
      return true;
    }
  }
  return false;
}

/** 「このマイルストンだけ表示」で隠すマイルストンの ID。帯の線がオンのグループだけ対象。 */
export function hiddenMilestoneIdsForShowOnly(
  keepMilestoneId: ScheduleId,
  milestones: readonly Milestone[],
  visibleGroupIds: ReadonlySet<ScheduleId>,
): ScheduleId[] {
  return milestones
    .filter(
      (milestone) =>
        milestone.id !== keepMilestoneId &&
        visibleGroupIds.has(milestone.groupId),
    )
    .map((milestone) => milestone.id);
}

/** 帯に出ている別のひし形があるか。非表示の印と帯の線がオフのグループは数えない。 */
export function hasOtherVisibleMilestoneMark(
  visibleGroupIds: ReadonlySet<ScheduleId>,
  milestones: readonly Milestone[],
  hiddenMilestoneIds: ReadonlySet<ScheduleId>,
  currentMilestoneId: ScheduleId,
): boolean {
  for (const milestone of milestones) {
    if (milestone.id === currentMilestoneId) continue;
    if (!visibleGroupIds.has(milestone.groupId)) continue;
    if (hiddenMilestoneIds.has(milestone.id)) continue;
    return true;
  }
  return false;
}

export function activeFilterCount(
  filters: ScheduleFilters,
  lineageActive: boolean,
  hiddenMilestoneGroupCount = 0,
  hiddenMilestoneMarkCount = 0,
  scheduleFields: readonly ScheduleFieldDef[] | undefined = undefined,
): number {
  let count = 0;
  if (filters.assignee !== "all") count += 1;
  if (filters.status !== "all") count += 1;
  if (filters.confidence !== "all") count += 1;
  if (filters.overdue !== "all") count += 1;
  if (filters.relation !== "all") count += 1;
  if (filters.milestone !== "all") count += 1;
  if (filters.tags.length > 0) count += 1;
  if (filters.search.trim()) count += 1;
  if (filters.noteSearch.trim()) count += 1;
  if (lineageActive) count += 1;
  if (hiddenMilestoneGroupCount > 0) count += 1;
  if (hiddenMilestoneMarkCount > 0) count += 1;
  count += activeFieldFilterCount(scheduleFields, filters.fieldFilters ?? {});
  return count;
}
