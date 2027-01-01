// 責務: 並べ替え中の半透明の行または塊を描く。
import { useMemo, type CSSProperties } from "react";
import { reorderDragBlockRows } from "../../row/model/reorderDragBlock";
import { hierarchyGuideSpecsForDragBlock } from "../../../model/hierarchyGuide";
import type { SidebarColumnsPreference } from "../../settings/model/viewPreferences";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import type { ColorItem } from "../../../core/catalog/colorCatalog";
import type { ResolvedColorScheme } from "../../../shared/design/palette";
import type { ExplanationSidebarMarkDisplay } from "../../explain/model/explainOverlayLayout";
import { TaskSidebarRow } from "./SidebarTaskRow";
import {
  CategorySidebarRow,
  HierarchySidebarRow,
  OutlineHierarchySidebarRow,
} from "./SidebarHeadingRow";
import type {
  Milestone,
  ScheduleId,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export function SidebarDragGhost({
  ghost,
  rows,
  rowHeight,
  assigneeChars,
  statusChars,
  selectedTaskIds,
  today,
  milestones,
  memberCatalog,
  statuses,
  rowColors,
  colorScheme,
  sidebarColumns,
}: {
  ghost: { kind: "category" | "group" | "task"; id: ScheduleId; top: number };
  rows: VisibleRow[];
  rowHeight: number;
  assigneeChars: number;
  statusChars: number;
  selectedTaskIds: ReadonlySet<ScheduleId>;
  today: string;
  milestones: Milestone[];
  memberCatalog: Map<MemberId, Member> | null;
  statuses: readonly StatusItem[];
  rowColors: readonly ColorItem[] | null;
  colorScheme: ResolvedColorScheme;
  sidebarColumns: SidebarColumnsPreference;
  explanationMark?: ExplanationSidebarMarkDisplay;
}) {
  const block = useMemo(
    () => reorderDragBlockRows(rows, ghost.kind, ghost.id),
    [rows, ghost.kind, ghost.id],
  );
  const blockGuideSpecs = useMemo(
    () => hierarchyGuideSpecsForDragBlock(block),
    [block],
  );
  if (block.length === 0) return null;

  const gripDown = () => {};

  return (
    <div
      className="sidebar-drag-ghost"
      style={
        {
          top: ghost.top,
          height: block.length * rowHeight,
          "--assignee-chars": String(assigneeChars),
          "--status-chars": String(statusChars),
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {block.map((row, index) => {
        const top = index * rowHeight;
        const guideSpec = blockGuideSpecs[index]!;
        if (row.type === "category") {
          return (
            <CategorySidebarRow
              key={`category-${row.id}`}
              row={row}
              guideSpec={guideSpec}
              top={top}
              rowHeight={rowHeight}
              hovered={false}
              reordering={false}
              canReorder
              onToggleCollapse={() => {}}
              onHierarchyContextMenu={() => {}}
              onHierarchyDoubleClick={() => {}}
              onGripPointerDown={gripDown}
            />
          );
        }
        if (row.type === "group") {
          return (
            <HierarchySidebarRow
              key={`group-${row.id}`}
              row={row}
              guideSpec={guideSpec}
              top={top}
              rowHeight={rowHeight}
              hovered={false}
              reordering={false}
              canReorder
              onToggleCollapse={() => {}}
              onHierarchyContextMenu={() => {}}
              onHierarchyDoubleClick={() => {}}
              onGripPointerDown={gripDown}
            />
          );
        }
        if (row.type === "hierarchy") {
          return (
            <OutlineHierarchySidebarRow
              key={`hierarchy-${row.id}`}
              row={row}
              guideSpec={guideSpec}
              top={top}
              rowHeight={rowHeight}
              reordering={false}
              canReorder={false}
              onToggleCollapse={() => {}}
              onHierarchyContextMenu={() => {}}
              onHierarchyDoubleClick={() => {}}
            />
          );
        }
        if (row.type !== "task") return null;
        return (
          <TaskSidebarRow
            key={`task-${row.task.id}`}
            task={row.task}
            guideSpec={guideSpec}
            top={top}
            rowHeight={rowHeight}
            selected={selectedTaskIds.has(row.task.id)}
            hovered={false}
            reordering={false}
            canReorder
            today={today}
            milestones={milestones}
            memberCatalog={memberCatalog}
            statuses={statuses}
            rowColors={rowColors}
            colorScheme={colorScheme}
            onOpenTaskNote={() => {}}
            onTaskContextMenu={() => {}}
            onSelect={() => {}}
            onGripPointerDown={gripDown}
            sidebarColumns={sidebarColumns}
          />
        );
      })}
    </div>
  );
}