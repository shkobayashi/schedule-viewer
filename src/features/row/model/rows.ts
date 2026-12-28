// 責務: 可視行の組み立て、折りたたみキー、並べ替え塊の行範囲を扱う。

import { brokenLinkTaskIdsFromTasks } from "../../../model/dependencies";
import {
  hierarchyRowKind,
  isOutlineBranch,
  isTaskNode,
  tasksUnderOutlineBranch,
} from "../../../model/hierarchy";
import {
  averageTaskProgress,
  categoryRollupPercent,
  groupRollupPercent,
} from "../../../model/progressRollup";
import { summarizeSpans } from "../../../model/summary";
import { BUILTIN_STATUS_ITEMS, type StatusItem } from "../../../model/statusCatalog";
import {
  brokenIdsForFilter,
  showEmptyHierarchyRows,
  taskMatchesFilter,
} from "../../../model/taskFilters";
import type { Member, MemberId } from "../../../model/memberTypes";
import {
  type Category,
  type OutlineRoot,
  type ScheduleFieldDef,
  type ScheduleFilters,
  type ScheduleId,
  type ScheduleLevelDef,
  type Task,
  type VisibleRow,
} from "../../../model/types";

export const ROW_HEIGHT = 32;

export function categoryCollapseKey(id: ScheduleId): string {
  return `category:${id}`;
}

export function groupCollapseKey(id: ScheduleId): string {
  return `group:${id}`;
}

export function hierarchyCollapseKey(id: ScheduleId): string {
  return `hierarchy:${id}`;
}

function computeFlatTaskVisibleRows(
  outline: OutlineRoot,
  filters: ScheduleFilters,
  _collapsed: ReadonlySet<string>,
  today: string,
  memberCatalog: Map<MemberId, Member> | null,
  rowHeight: number,
  lineageIds?: ReadonlySet<ScheduleId> | null,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  fields?: readonly ScheduleFieldDef[],
  explainTaskIds?: ReadonlySet<ScheduleId> | null,
): VisibleRow[] {
  const brokenIds = brokenIdsForOutline(outline, filters);
  const rows: VisibleRow[] = [];
  let y = 0;
  for (const node of outline) {
    if (!isTaskNode(node)) continue;
    if (
      !taskMatchesFilter(
        node,
        filters,
        today,
        memberCatalog,
        brokenIds ?? undefined,
        lineageIds,
        statuses,
        fields,
        explainTaskIds,
      )
    ) {
      continue;
    }
    rows.push({ type: "task", task: node, y });
    y += rowHeight;
  }
  return rows;
}

function brokenIdsForOutline(
  outline: OutlineRoot,
  filters: ScheduleFilters,
): Set<ScheduleId> | null {
  if (filters.relation !== "broken") return null;
  const tasks: Task[] = [];
  const walk = (nodes: OutlineRoot) => {
    for (const node of nodes) {
      if (isTaskNode(node)) tasks.push(node);
      else walk(node.children);
    }
  };
  walk(outline);
  return brokenLinkTaskIdsFromTasks(tasks);
}

function computeOutlineVisibleRows(
  outline: OutlineRoot,
  levelCount: number,
  filters: ScheduleFilters,
  collapsed: ReadonlySet<string>,
  today: string,
  memberCatalog: Map<MemberId, Member> | null,
  rowHeight: number,
  lineageIds?: ReadonlySet<ScheduleId> | null,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  fields?: readonly ScheduleFieldDef[],
  explainTaskIds?: ReadonlySet<ScheduleId> | null,
): VisibleRow[] {
  const brokenIds = brokenIdsForOutline(outline, filters);
  const showEmpty = showEmptyHierarchyRows(filters, lineageIds, fields);
  const rows: VisibleRow[] = [];
  let y = 0;

  const walk = (
    nodes: OutlineRoot,
    levelIndex: number,
    depth: number,
    ancestorIds: ScheduleId[],
  ) => {
    for (const node of nodes) {
      if (isTaskNode(node)) {
        if (
          taskMatchesFilter(
            node,
            filters,
            today,
            memberCatalog,
            brokenIds ?? undefined,
            lineageIds,
            statuses,
            fields,
            explainTaskIds,
          )
        ) {
          rows.push({ type: "task", task: node, y });
          y += rowHeight;
        }
        continue;
      }
      if (!isOutlineBranch(node)) continue;
      const allTasks = tasksUnderOutlineBranch(node);
      const matched = allTasks.filter((task) =>
        taskMatchesFilter(
          task,
          filters,
          today,
          memberCatalog,
          brokenIds ?? undefined,
          lineageIds,
          statuses,
          fields,
          explainTaskIds,
        ),
      );
      if (matched.length === 0 && !(showEmpty && allTasks.length === 0)) continue;
      const summary = matched.length > 0 ? summarizeSpans(matched) : null;
      if (!summary && !showEmpty) continue;
      const nodeCollapsed = collapsed.has(hierarchyCollapseKey(node.id));
      const rowKind = hierarchyRowKind(levelIndex, levelCount);
      rows.push({
        type: "hierarchy",
        id: node.id,
        label: node.name,
        y,
        collapsed: nodeCollapsed,
        summary,
        rollupPercent: averageTaskProgress(allTasks),
        levelIndex,
        depth,
        rowKind,
        ancestorIds: [...ancestorIds],
        alsoTaskParent: levelCount === 2 && levelIndex === 0,
      });
      y += rowHeight;
      if (nodeCollapsed) continue;
      walk(node.children, levelIndex + 1, depth + 1, [...ancestorIds, node.id]);
    }
  };

  walk(outline, 0, 0, []);
  return rows;
}

export function computeVisibleRows(
  categories: Category[],
  filters: ScheduleFilters,
  collapsed: ReadonlySet<string>,
  today: string,
  memberCatalog: Map<MemberId, Member> | null,
  rowHeight = ROW_HEIGHT,
  lineageIds?: ReadonlySet<ScheduleId> | null,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  hierarchy?: {
    levels: ScheduleLevelDef[] | null;
    outline: OutlineRoot | null | undefined;
    useLegacyCategoryRows: boolean;
    levelCount: number;
  },
  fields?: readonly ScheduleFieldDef[],
  explainTaskIds?: ReadonlySet<ScheduleId> | null,
): VisibleRow[] {
  if (
    hierarchy?.levels != null &&
    hierarchy.levels.length === 1 &&
    hierarchy.outline != null &&
    hierarchy.outline.length > 0
  ) {
    return computeFlatTaskVisibleRows(
      hierarchy.outline,
      filters,
      collapsed,
      today,
      memberCatalog,
      rowHeight,
      lineageIds,
      statuses,
      fields,
      explainTaskIds,
    );
  }
  if (
    hierarchy?.levels != null &&
    hierarchy.levels.length > 0 &&
    !hierarchy.useLegacyCategoryRows &&
    hierarchy.outline != null &&
    hierarchy.outline.length > 0
  ) {
    return computeOutlineVisibleRows(
      hierarchy.outline,
      hierarchy.levelCount,
      filters,
      collapsed,
      today,
      memberCatalog,
      rowHeight,
      lineageIds,
      statuses,
      fields,
      explainTaskIds,
    );
  }
  const brokenIds = brokenIdsForFilter(categories, filters);
  const showEmpty = showEmptyHierarchyRows(filters, lineageIds, fields);
  const rows: VisibleRow[] = [];
  let y = 0;
  for (const cat of categories) {
    const groups = cat.groups
      .map((group) => ({
        group,
        matched: group.tasks.filter((task) =>
          taskMatchesFilter(
            task,
            filters,
            today,
            memberCatalog,
            brokenIds,
            lineageIds,
            statuses,
            fields,
            explainTaskIds,
          ),
        ),
      }))
      .filter(
        (entry) =>
          entry.matched.length > 0 ||
          (showEmpty && entry.group.tasks.length === 0),
      );
    if (groups.length === 0) continue;
    const categoryTasks = groups.flatMap((entry) => entry.matched);
    const categorySummary =
      categoryTasks.length > 0 ? summarizeSpans(categoryTasks) : null;
    if (!categorySummary && !showEmpty) continue;
    const categoryCollapsed = collapsed.has(categoryCollapseKey(cat.id));
    rows.push({
      type: "category",
      id: cat.id,
      label: cat.name,
      y,
      collapsed: categoryCollapsed,
      summary: categorySummary,
      rollupPercent: categoryRollupPercent(cat),
    });
    y += rowHeight;
    if (categoryCollapsed) continue;
    for (const { group, matched } of groups) {
      const groupSummary =
        matched.length > 0 ? summarizeSpans(matched) : null;
      if (!groupSummary && !showEmpty) continue;
      const groupCollapsed = collapsed.has(groupCollapseKey(group.id));
      rows.push({
        type: "group",
        id: group.id,
        categoryId: cat.id,
        category: cat.name,
        label: group.name,
        y,
        collapsed: groupCollapsed,
        summary: groupSummary,
        rollupPercent: groupRollupPercent(group),
      });
      y += rowHeight;
      if (groupCollapsed) continue;
      for (const task of matched) {
        rows.push({ type: "task", task, y });
        y += rowHeight;
      }
    }
  }
  return rows;
}

export type ReorderDragKind = "category" | "group" | "task";

export function visibleRowIdentityKey(row: VisibleRow): string {
  if (row.type === "task") return `task:${row.task.id}`;
  return `${row.type}:${row.id}`;
}

export function isHierarchyHeaderRow(row: VisibleRow): boolean {
  return (
    row.type === "category" ||
    row.type === "group" ||
    row.type === "hierarchy"
  );
}

/** 並べ替えドラッグの半透明塊に含める、いま見えている行（上から順）。 */
export function reorderDragBlockRows(
  rows: readonly VisibleRow[],
  kind: ReorderDragKind,
  id: ScheduleId,
): VisibleRow[] {
  const startIndex = rows.findIndex((row) => {
    if (kind === "task") {
      return row.type === "task" && row.task.id === id;
    }
    if (kind === "category") {
      return row.type === "category" && row.id === id;
    }
    return row.type === "group" && row.id === id;
  });
  if (startIndex < 0) return [];

  const startRow = rows[startIndex];
  if (kind === "task") {
    return [startRow];
  }

  if (kind === "group") {
    const block: VisibleRow[] = [startRow];
    for (let i = startIndex + 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.type === "category" || row.type === "group") break;
      block.push(row);
    }
    return block;
  }

  const block: VisibleRow[] = [startRow];
  if (startRow.type === "category" && startRow.collapsed) {
    return block;
  }
  for (let i = startIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.type === "category") break;
    block.push(row);
  }
  return block;
}

export function rowInReorderDragBlock(
  row: VisibleRow,
  rows: readonly VisibleRow[],
  kind: ReorderDragKind,
  id: ScheduleId,
): boolean {
  const key = visibleRowIdentityKey(row);
  return reorderDragBlockRows(rows, kind, id).some(
    (candidate) => visibleRowIdentityKey(candidate) === key,
  );
}
