// 責務: カテゴリ行、グループ行、見出し行を描く。
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  categoryCollapseKey,
  hierarchyCollapseKey,
  groupCollapseKey,
} from "../../row/model/rows";
import type { HierarchyGuideSpec } from "../../../model/hierarchyGuide";
import { HierarchyGuideRail } from "./HierarchyGuideRail";
import { CollapseButton } from "./CollapseButton";
import { RowGrip } from "./RowGrip";
import { HierarchyNameWithRollup } from "./SidebarName";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export function OutlineHierarchySidebarRow({
  row,
  guideSpec,
  top,
  rowHeight,
  reordering,
  canReorder,
  onToggleCollapse,
  onHierarchyContextMenu,
  onHierarchyDoubleClick,
}: {
  row: Extract<VisibleRow, { type: "hierarchy" }>;
  guideSpec: HierarchyGuideSpec;
  top: number;
  rowHeight: number;
  reordering: boolean;
  canReorder: boolean;
  onToggleCollapse: (key: string) => void;
  onHierarchyContextMenu: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
    x: number,
    y: number,
  ) => void;
  onHierarchyDoubleClick: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
}) {
  const rowClass =
    row.rowKind === "top" || row.alsoTaskParent
      ? "category"
      : row.rowKind === "taskParent"
        ? "group"
        : "hierarchy-middle";
  return (
    <div
      className={`sidebar-row hierarchy ${rowClass}${reordering ? " reordering" : ""}`}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        height: rowHeight,
      }}
      onDoubleClick={(event) => {
        event.preventDefault();
        onHierarchyDoubleClick("outline", row.id);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onHierarchyContextMenu("outline", row.id, event.clientX, event.clientY);
      }}
    >
      <RowGrip
        canReorder={canReorder}
        label="階層を並べ替える"
        onPointerDown={() => {}}
      />
      <div className="sidebar-row-body">
        <HierarchyGuideRail spec={guideSpec} />
        <div className="sidebar-row-icon-slot">
          <CollapseButton
            label={row.label}
            collapsed={row.collapsed}
            onClick={() => onToggleCollapse(hierarchyCollapseKey(row.id))}
          />
        </div>
        <HierarchyNameWithRollup
          label={row.label}
          rollupPercent={row.rollupPercent}
        />
      </div>
    </div>
  );
}

export function CategorySidebarRow({
  row,
  guideSpec,
  top,
  rowHeight,
  hovered,
  reordering,
  canReorder,
  onToggleCollapse,
  onHierarchyContextMenu,
  onHierarchyDoubleClick,
  onGripPointerDown,
}: {
  row: Extract<VisibleRow, { type: "category" }>;
  guideSpec: HierarchyGuideSpec;
  top: number;
  rowHeight: number;
  hovered: boolean;
  reordering: boolean;
  canReorder: boolean;
  onToggleCollapse: (key: string) => void;
  onHierarchyContextMenu: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
    x: number,
    y: number,
  ) => void;
  onHierarchyDoubleClick: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
  onGripPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      className={`sidebar-row category${hovered ? " hovered" : ""}${reordering ? " reordering" : ""}`}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        height: rowHeight,
      }}
      onDoubleClick={(event) => {
        event.preventDefault();
        onHierarchyDoubleClick("category", row.id);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onHierarchyContextMenu("category", row.id, event.clientX, event.clientY);
      }}
    >
      <RowGrip
        canReorder={canReorder}
        label="カテゴリを並べ替える"
        onPointerDown={onGripPointerDown}
      />
      <div className="sidebar-row-body">
        <HierarchyGuideRail spec={guideSpec} />
        <div className="sidebar-row-icon-slot">
          <CollapseButton
            label={row.label}
            collapsed={row.collapsed}
            onClick={() => onToggleCollapse(categoryCollapseKey(row.id))}
          />
        </div>
        <HierarchyNameWithRollup
          label={row.label}
          rollupPercent={row.rollupPercent}
        />
      </div>
    </div>
  );
}

export function HierarchySidebarRow({
  row,
  guideSpec,
  top,
  rowHeight,
  hovered,
  reordering,
  canReorder,
  onToggleCollapse,
  onHierarchyContextMenu,
  onHierarchyDoubleClick,
  onGripPointerDown,
}: {
  row: Extract<VisibleRow, { type: "group" }>;
  guideSpec: HierarchyGuideSpec;
  top: number;
  rowHeight: number;
  hovered: boolean;
  reordering: boolean;
  canReorder: boolean;
  onToggleCollapse: (key: string) => void;
  onHierarchyContextMenu: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
    x: number,
    y: number,
  ) => void;
  onHierarchyDoubleClick: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
  onGripPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      className={`sidebar-row group${hovered ? " hovered" : ""}${reordering ? " reordering" : ""}`}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        height: rowHeight,
      }}
      onDoubleClick={(event) => {
        event.preventDefault();
        onHierarchyDoubleClick("group", row.id);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onHierarchyContextMenu("group", row.id, event.clientX, event.clientY);
      }}
    >
      <RowGrip
        canReorder={canReorder}
        label="グループを並べ替える"
        onPointerDown={onGripPointerDown}
      />
      <div className="sidebar-row-body">
        <HierarchyGuideRail spec={guideSpec} />
        <div className="sidebar-row-icon-slot">
          <CollapseButton
            label={row.label}
            collapsed={row.collapsed}
            onClick={() => onToggleCollapse(groupCollapseKey(row.id))}
          />
        </div>
        <HierarchyNameWithRollup
          label={row.label}
          rollupPercent={row.rollupPercent}
        />
      </div>
    </div>
  );
}