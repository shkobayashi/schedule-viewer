// 責務: タスク行を描く。
import { useMemo, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { AlertTriangle } from "lucide-react";
import { milestonesExceededBy } from "../../milestone/model/milestones";
import {
  assigneeSidebarLabel,
  duplicateMemberNamesFromCatalog,
  resolveAssigneeRowDisplay,
} from "../../catalogs/model/assigneeDisplay";
import type { SidebarColumnsPreference } from "../../settings/model/viewPreferences";
import { fmtMonthDay, parseDate } from "../../../shared/date/dates";
import { daysBetween } from "../../../shared/date/utcDays";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import type { ColorItem } from "../../../core/catalog/colorCatalog";
import { rowFillForColorId } from "../../../core/catalog/colorCatalog";
import type { ResolvedColorScheme } from "../../../shared/design/palette";
import { isOverdue } from "../../../core/schedule/timeline";
import type { HierarchyGuideSpec } from "../../../model/hierarchyGuide";
import { HierarchyGuideRail } from "./HierarchyGuideRail";
import type { ExplanationSidebarMarkDisplay } from "../../explain/model/explainOverlayLayout";
import {
  explanationMarkHaloStroke,
  explanationMarkRingDashStyle,
} from "../../explain/model/explanationMarkColor";
import { RowGrip } from "./RowGrip";
import { TaskNameWithTodoCount } from "./SidebarName";
import { TaskNoteButton } from "./TaskNoteButton";
import { StatusSidebarCell } from "./StatusSidebarCell";
import type {
  Milestone,
  Task,
} from "../../../core/schedule/types";

export function TaskSidebarRow({
  task,
  guideSpec,
  top,
  rowHeight,
  selected,
  hovered,
  reordering,
  canReorder,
  today,
  milestones,
  memberCatalog,
  statuses,
  rowColors,
  colorScheme,
  onOpenTaskNote,
  onTaskContextMenu,
  onSelect,
  onGripPointerDown,
  sidebarColumns,
  explanationMark,
  readOnly = false,
  explanationTrial,
}: {
  task: Task;
  guideSpec: HierarchyGuideSpec;
  top: number;
  rowHeight: number;
  selected: boolean;
  hovered: boolean;
  reordering: boolean;
  canReorder: boolean;
  readOnly?: boolean;
  explanationTrial?: { patternId: string; color: string };
  today: string;
  milestones: Milestone[];
  memberCatalog: Map<MemberId, Member> | null;
  statuses: readonly StatusItem[];
  rowColors: readonly ColorItem[] | null;
  colorScheme: ResolvedColorScheme;
  sidebarColumns: SidebarColumnsPreference;
  onOpenTaskNote: () => void;
  onTaskContextMenu: (x: number, y: number) => void;
  onSelect: (event: React.MouseEvent<HTMLDivElement>) => void;
  onGripPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  explanationMark?: ExplanationSidebarMarkDisplay;
}) {
  const assigneeDuplicateNames = useMemo(
    () => duplicateMemberNamesFromCatalog(memberCatalog),
    [memberCatalog],
  );
  const assigneeDisplay = resolveAssigneeRowDisplay(
    task.assigneeIds,
    memberCatalog,
    assigneeDuplicateNames,
  );
  const assigneeClass =
    assigneeDisplay.kind === "unassigned"
      ? " unassigned"
      : assigneeDisplay.kind === "allUnknown"
        ? " unknown-member"
        : "";
  const rowClass = assigneeDisplay.kind === "unassigned" ? " unassigned" : "";
  const exceeded = milestonesExceededBy(task, milestones);
  const exceededTitle =
    exceeded.length === 0
      ? undefined
      : `${exceeded.map((milestone) => milestone.name).join("、")}を超える計画です`;

  const rowStyle: CSSProperties = {
    position: "absolute",
    left: 0,
    right: 0,
    top,
    height: rowHeight,
  };
  const rowFill = rowFillForColorId(rowColors, task.colorId, colorScheme);
  if (rowFill != null && !selected && !hovered) {
    rowStyle.background = rowFill;
  }
  let explanationMarkClass = "";
  if (explanationMark != null) {
    explanationMarkClass = " sidebar-row--explanation-mark";
    if (explanationMark.color == null) {
      explanationMarkClass += ` sidebar-row--explanation-mark-${explanationMark.kind}`;
    } else {
      const { outlineStyle } = explanationMarkRingDashStyle(explanationMark.kind);
      const halo = explanationMarkHaloStroke(explanationMark.color);
      rowStyle.outline = `2px ${outlineStyle} ${explanationMark.color}`;
      rowStyle.outlineOffset = -2;
      const haloShadow = `0 0 0 1px ${halo}`;
      rowStyle.boxShadow =
        assigneeDisplay.kind === "unassigned"
          ? `inset 3px 0 0 var(--unassigned-accent), ${haloShadow}`
          : haloShadow;
    }
  } else if (explanationTrial != null) {
    rowStyle.outline = `2px dashed ${explanationTrial.color}`;
    rowStyle.outlineOffset = -2;
    rowStyle.color = explanationTrial.color;
    if (readOnly) {
      rowStyle.pointerEvents = "none";
    }
  }

  return (
    <div
      className={`sidebar-row task${selected ? " selected" : ""}${hovered ? " hovered" : ""}${rowClass}${reordering ? " reordering" : ""}${explanationMarkClass}${readOnly ? " sidebar-row--explanation-trial" : ""}`}
      style={rowStyle}
      title={exceededTitle}
      data-task-id={readOnly ? undefined : task.id}
      aria-selected={readOnly ? undefined : selected}
      data-explanation-overlay={readOnly ? "" : undefined}
      onClick={
        readOnly
          ? undefined
          : (event) => {
              const target = event.target as HTMLElement;
              if (target.closest("button, .row-grip")) return;
              onSelect(event);
            }
      }
      onContextMenu={
        readOnly
          ? undefined
          : (event) => {
              event.preventDefault();
              onTaskContextMenu(event.clientX, event.clientY);
            }
      }
    >
      <RowGrip
        canReorder={readOnly ? false : canReorder}
        label="タスクを並べ替える"
        onPointerDown={readOnly ? () => {} : onGripPointerDown}
      />
      <div className="sidebar-row-body">
        <HierarchyGuideRail spec={guideSpec} />
        <div className="sidebar-row-icon-slot">
          <TaskNoteButton task={task} onOpen={onOpenTaskNote} />
        </div>
        <TaskNameWithTodoCount
          task={task}
          overdue={isOverdue(task, today, statuses)}
        />
      <span className="sidebar-trail">
        {sidebarColumns.start ||
        sidebarColumns.end ||
        sidebarColumns.duration ||
        sidebarColumns.progress ||
        sidebarColumns.status ? (
          <span className="sidebar-cols">
            {sidebarColumns.start ? (
              <span className="sidebar-col start" title="開始">
                {fmtMonthDay(task.start)}
              </span>
            ) : null}
            {sidebarColumns.end ? (
              <span className="sidebar-col end" title="終了">
                {fmtMonthDay(task.end)}
              </span>
            ) : null}
            {sidebarColumns.duration ? (
              <span className="sidebar-col duration" title="日数">
                {daysBetween(parseDate(task.start), parseDate(task.end)) + 1}日
              </span>
            ) : null}
            {sidebarColumns.progress ? (
              <span className="sidebar-col progress" title="進捗">
                {task.progress}%
              </span>
            ) : null}
            {sidebarColumns.status ? (
              <StatusSidebarCell statuses={statuses} statusId={task.status} />
            ) : null}
          </span>
        ) : null}
        <span className="sidebar-alert-slot">
          {exceeded.length > 0 ? (
            <span className="milestone-alert-icon" title={exceededTitle} aria-label="超過">
              <AlertTriangle size={14} strokeWidth={2.25} />
            </span>
          ) : null}
        </span>
        <span
          className={`assignee${assigneeClass}`}
          title={
            assigneeDisplay.kind === "unassigned"
              ? "未割当"
              : assigneeSidebarLabel(assigneeDisplay)
          }
        >
          {assigneeDisplay.kind === "unassigned" ? (
            <span className="assignee-badge">未割当</span>
          ) : (
            assigneeSidebarLabel(assigneeDisplay)
          )}
        </span>
      </span>
      </div>
    </div>
  );
}