// 責務: 効いている絞り込みの札と解除を描く。

import type { StatusItem } from "../../../core/catalog/statusCatalog";
import {
  activeFilterChips,
  DEFAULT_FILTERS,
  filterChipClearPatch,
  type FilterChipKind,
} from "../model/filterChips";
import { removeSelectedTag } from "../../../core/schedule/taskTags";
import type {
  Milestone,
  MilestoneGroup,
  ScheduleId,
} from "../../../core/schedule/types";
import type { ScheduleFilters } from "../model/scheduleFilters";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

type ActiveFilterBarProps = {
  filters: ScheduleFilters;
  milestones: Milestone[];
  milestoneGroups: MilestoneGroup[];
  hiddenMilestoneGroupIds: ScheduleId[];
  hiddenMilestoneIds: ScheduleId[];
  assigneeLabel: string | null;
  lineageName: string | null;
  lineageIncludesConnections?: boolean;
  onFiltersChange: (patch: Partial<ScheduleFilters>) => void;
  onClearLineage: () => void;
  onMilestoneGroupVisible: (groupId: ScheduleId, visible: boolean) => void;
  onMilestoneMarkVisible: (milestoneId: ScheduleId, visible: boolean) => void;
  onShowAllMilestoneGroups: () => void;
  onShowAllMilestoneMarks: () => void;
  scheduleTags: string[];
  scheduleFields?: readonly ScheduleFieldDef[];
  statuses: readonly StatusItem[];
};

export function ActiveFilterBar({
  filters,
  milestones,
  milestoneGroups,
  hiddenMilestoneGroupIds,
  hiddenMilestoneIds,
  assigneeLabel,
  lineageName,
  lineageIncludesConnections = false,
  onFiltersChange,
  onClearLineage,
  onMilestoneGroupVisible,
  onMilestoneMarkVisible,
  onShowAllMilestoneGroups,
  onShowAllMilestoneMarks,
  scheduleTags,
  scheduleFields,
  statuses,
}: ActiveFilterBarProps) {
  const chips = activeFilterChips(
    filters,
    milestones,
    assigneeLabel,
    lineageName,
    milestoneGroups,
    hiddenMilestoneGroupIds,
    hiddenMilestoneIds,
    scheduleTags,
    statuses,
    scheduleFields,
    lineageIncludesConnections,
  );
  if (chips.length === 0) return null;

  const clearChip = (
    kind: FilterChipKind,
    milestoneGroupId?: ScheduleId,
    tagName?: string,
    fieldKey?: string,
    milestoneId?: ScheduleId,
  ) => {
    if (kind === "lineage") {
      onClearLineage();
      return;
    }
    if (kind === "milestoneGroup" && milestoneGroupId != null) {
      onMilestoneGroupVisible(milestoneGroupId, true);
      return;
    }
    if (kind === "milestoneMark" && milestoneId != null) {
      onMilestoneMarkVisible(milestoneId, true);
      return;
    }
    if (kind === "tag" && tagName != null) {
      onFiltersChange({ tags: removeSelectedTag(filters.tags, tagName) });
      return;
    }
    if (kind === "fieldFilter" && fieldKey != null) {
      const next = { ...(filters.fieldFilters ?? {}) };
      delete next[fieldKey];
      onFiltersChange({ fieldFilters: next });
      return;
    }
    onFiltersChange(filterChipClearPatch(kind));
  };

  const clearAllFilters = () => {
    onFiltersChange(DEFAULT_FILTERS);
    onShowAllMilestoneGroups();
    onShowAllMilestoneMarks();
  };

  const hasFilterChips = chips.some((chip) => chip.kind !== "lineage");

  return (
    <div className="filter-bar">
      {chips.map((chip) => (
        <button
          key={`${chip.kind}-${chip.tagName ?? chip.milestoneGroupId ?? chip.milestoneId ?? chip.label}`}
          type="button"
          className="filter-chip"
          onClick={() =>
            clearChip(
              chip.kind,
              chip.milestoneGroupId,
              chip.tagName,
              chip.fieldKey,
              chip.milestoneId,
            )
          }
          title="この条件を外す"
        >
          <span>{chip.label}</span>
          <span className="filter-chip-x" aria-hidden="true">×</span>
        </button>
      ))}
      {hasFilterChips ? (
        <button type="button" className="filter-clear-all" onClick={clearAllFilters}>
          すべて解除
        </button>
      ) : null}
    </div>
  );
}
