// 責務: タスクが絞り込み条件に合うかを判定する。

import { brokenLinkTaskIds, brokenLinkTaskIdsFromTasks } from "../../dependency-line/model/dependencyGraph";
import {
  isOutlineBranch,
  isTaskNode,
  scheduleStoresTasksInOutline,
  taskHierarchyLabels,
} from "../../../core/schedule/hierarchy";
import { normalizeTaskNote } from "../../../core/schedule/taskNote";
import {
  activeFieldFilterCount,
  relaxFieldFiltersForNewTask,
  taskMatchesFieldFilters,
} from "./fieldFilters";
import { taskHasAnySelectedTag } from "../../../core/schedule/taskTags";
import { BUILTIN_STATUS_ITEMS, isDoneStatus, type StatusItem } from "../../../core/catalog/statusCatalog";
import { isOverdue } from "../../../core/schedule/timeline";
import {
  matchesMemberAssigneeFilter,
  matchesUnassignedFilter,
} from "../../catalogs/model/assigneeDisplay";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import type {
  Category,
  OutlineRoot,
  ScheduleDocument,
  ScheduleId,
  Task,
} from "../../../core/schedule/types";
import { NO_MILESTONE_FILTER, UNASSIGNED_FILTER } from "./scheduleFilters";
import type { ScheduleFilters } from "./scheduleFilters";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

export function filtersAreDefault(
  filters: ScheduleFilters,
  fields?: readonly ScheduleFieldDef[],
): boolean {
  return (
    filters.assignee === "all" &&
    filters.status === "all" &&
    filters.confidence === "all" &&
    filters.overdue === "all" &&
    filters.relation === "all" &&
    filters.milestone === "all" &&
    filters.tags.length === 0 &&
    filters.search.trim() === "" &&
    filters.noteSearch.trim() === "" &&
    activeFieldFilterCount(fields, filters.fieldFilters ?? {}) === 0
  );
}

/** 絞り込みも系統も無いとき、タスク0件のグループとカテゴリも行に出す。 */
export function showEmptyHierarchyRows(
  filters: ScheduleFilters,
  lineageIds?: ReadonlySet<ScheduleId> | null,
  fields?: readonly ScheduleFieldDef[],
): boolean {
  return filtersAreDefault(filters, fields) && lineageIds == null;
}

export function brokenIdsForFilter(
  categories: Category[],
  filters: ScheduleFilters,
): ReadonlySet<ScheduleId> | undefined {
  return filters.relation === "broken"
    ? brokenLinkTaskIds(categories)
    : undefined;
}

export type FilteredTaskRef = {
  task: Task;
  category: string;
  group: string;
};

/** 折りたたみや空グループの行は含めず、絞り込みで残るタスクだけを返す。 */
export function listTasksMatchingFilter(
  categories: Category[],
  filters: ScheduleFilters,
  today: string,
  memberCatalog: Map<MemberId, Member> | null,
  lineageIds?: ReadonlySet<ScheduleId> | null,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  fields?: readonly ScheduleFieldDef[],
): FilteredTaskRef[] {
  const brokenIds = brokenIdsForFilter(categories, filters);
  const matched: FilteredTaskRef[] = [];
  for (const cat of categories) {
    for (const group of cat.groups) {
      for (const task of group.tasks) {
        if (
          taskMatchesFilter(
            task,
            filters,
            today,
            memberCatalog,
            brokenIds,
            lineageIds,
            statuses,
            fields,
          )
        ) {
          matched.push({
            task,
            category: cat.name,
            group: group.name,
          });
        }
      }
    }
  }
  return matched;
}

export function listTasksMatchingFilterInDocument(
  doc: Pick<
    ScheduleDocument,
    | "schemaVersion"
    | "title"
    | "categories"
    | "outline"
    | "levels"
    | "milestoneGroups"
    | "milestones"
  >,
  filters: ScheduleFilters,
  today: string,
  memberCatalog: Map<MemberId, Member> | null,
  lineageIds?: ReadonlySet<ScheduleId> | null,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  fieldDefs?: readonly ScheduleFieldDef[],
): FilteredTaskRef[] {
  const fields = fieldDefs;
  const categories = doc.categories ?? [];
  if (
    !scheduleStoresTasksInOutline({
      categories,
      levels: doc.levels,
      outline: doc.outline,
    })
  ) {
    return listTasksMatchingFilter(
      categories,
      filters,
      today,
      memberCatalog,
      lineageIds,
      statuses,
      fields,
    );
  }
  const outline = doc.outline ?? [];
  const brokenIds =
    filters.relation === "broken"
      ? brokenLinkTaskIdsFromTasks(collectOutlineTasks(outline))
      : undefined;
  const matched: FilteredTaskRef[] = [];
  const walk = (nodes: OutlineRoot) => {
    for (const node of nodes) {
      if (isTaskNode(node)) {
        if (
          taskMatchesFilter(
            node,
            filters,
            today,
            memberCatalog,
            brokenIds,
            lineageIds,
            statuses,
            fields,
          )
        ) {
          const labels = taskHierarchyLabels(
            doc as ScheduleDocument,
            node.id,
          );
          matched.push({
            task: node,
            category: labels.category,
            group: labels.group,
          });
        }
        continue;
      }
      if (isOutlineBranch(node)) walk(node.children);
    }
  };
  walk(outline);
  return matched;
}

function collectOutlineTasks(outline: OutlineRoot): Task[] {
  const tasks: Task[] = [];
  const walk = (nodes: OutlineRoot) => {
    for (const node of nodes) {
      if (isTaskNode(node)) tasks.push(node);
      else if (isOutlineBranch(node)) walk(node.children);
    }
  };
  walk(outline);
  return tasks;
}

export function taskMatchesFilter(
  task: Task,
  filters: ScheduleFilters,
  today: string,
  memberCatalog: Map<MemberId, Member> | null,
  brokenIds?: ReadonlySet<ScheduleId>,
  lineageIds?: ReadonlySet<ScheduleId> | null,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  fields?: readonly ScheduleFieldDef[],
  explainTaskIds?: ReadonlySet<ScheduleId> | null,
): boolean {
  if (explainTaskIds != null) {
    return explainTaskIds.has(task.id);
  }
  if (lineageIds && !lineageIds.has(task.id)) return false;
  if (filters.assignee === UNASSIGNED_FILTER) {
    if (!matchesUnassignedFilter(task.assigneeIds, memberCatalog)) return false;
  } else if (
    filters.assignee !== "all" &&
    !matchesMemberAssigneeFilter(task.assigneeIds, filters.assignee)
  ) {
    return false;
  }
  if (filters.status === "not-done" && isDoneStatus(statuses, task.status)) {
    return false;
  }
  if (
    filters.status !== "all" &&
    filters.status !== "not-done" &&
    task.status !== filters.status
  ) {
    return false;
  }
  if (
    filters.confidence !== "all" &&
    task.confidence !== filters.confidence
  ) {
    return false;
  }
  if (filters.overdue === "overdue" && !isOverdue(task, today, statuses)) {
    return false;
  }
  if (filters.relation === "broken" && !brokenIds?.has(task.id)) {
    return false;
  }
  if (filters.milestone === NO_MILESTONE_FILTER) {
    if (task.milestoneId != null) return false;
  } else if (
    filters.milestone !== "all" &&
    task.milestoneId !== filters.milestone
  ) {
    return false;
  }
  if (!taskHasAnySelectedTag(task, filters.tags)) {
    return false;
  }
  const search = filters.search.trim();
  if (search && !task.name.includes(search)) {
    return false;
  }
  const noteSearch = filters.noteSearch.trim();
  if (noteSearch) {
    const note = normalizeTaskNote(task.note);
    if (note === undefined || !note.includes(noteSearch)) {
      return false;
    }
  }
  if (!taskMatchesFieldFilters(task, fields, filters.fieldFilters ?? {})) {
    return false;
  }
  return true;
}

/** 新しいタスクを隠す絞り込みだけを外す。タスク名の検索は表示と同じく前後の空白を除いて比べる。 */
export function relaxFiltersForNewTask(
  filters: ScheduleFilters,
  task: Task,
  today: string,
  memberCatalog: Map<MemberId, Member> | null,
  brokenIds?: ReadonlySet<ScheduleId>,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  fields?: readonly ScheduleFieldDef[],
): ScheduleFilters {
  const open: ScheduleFilters = {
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
  const hides = (partial: Partial<ScheduleFilters>) =>
    !taskMatchesFilter(
      task,
      { ...open, ...partial, fieldFilters: partial.fieldFilters ?? {} },
      today,
      memberCatalog,
      brokenIds,
      null,
      statuses,
      fields,
    );
  const relaxedFieldFilters = relaxFieldFiltersForNewTask(
    filters.fieldFilters ?? {},
    fields,
    task,
  );
  return {
    ...filters,
    fieldFilters: relaxedFieldFilters,
    assignee:
      filters.assignee !== "all" && hides({ assignee: filters.assignee })
        ? "all"
        : filters.assignee,
    status:
      filters.status !== "all" && hides({ status: filters.status })
        ? "all"
        : filters.status,
    confidence:
      filters.confidence !== "all" && hides({ confidence: filters.confidence })
        ? "all"
        : filters.confidence,
    overdue:
      filters.overdue !== "all" && hides({ overdue: filters.overdue })
        ? "all"
        : filters.overdue,
    relation:
      filters.relation !== "all" && hides({ relation: filters.relation })
        ? "all"
        : filters.relation,
    milestone:
      filters.milestone !== "all" && hides({ milestone: filters.milestone })
        ? "all"
        : filters.milestone,
    tags:
      filters.tags.length > 0 && hides({ tags: filters.tags })
        ? []
        : filters.tags,
    search:
      filters.search.trim() && hides({ search: filters.search })
        ? ""
        : filters.search,
    noteSearch:
      filters.noteSearch.trim() && hides({ noteSearch: filters.noteSearch })
        ? ""
        : filters.noteSearch,
  };
}