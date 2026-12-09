import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AlertTriangle, GripVertical } from "lucide-react";
import {
  shouldSidebarMilestoneGroupToggle,
  shouldSidebarTaskRowSelect,
} from "../model/chartLinkMode";
import { milestonesExceededBy } from "../model/milestones";
import {
  assigneeColumnChars,
  assigneeSidebarLabel,
  duplicateMemberNamesFromCatalog,
  resolveAssigneeRowDisplay,
} from "../model/assigneeDisplay";
import type { SidebarColumnsPreference } from "../model/viewPreferences";
import { daysBetween, fmtMonthDay, parseDate } from "../model/dates";
import type { Member, MemberId } from "../model/memberTypes";
import {
  categoryCollapseKey,
  hierarchyCollapseKey,
  groupCollapseKey,
  reorderDragBlockRows,
  rowInReorderDragBlock,
} from "../model/rows";
import type { StatusItem } from "../model/statusCatalog";
import type { ColorItem } from "../model/colorCatalog";
import { rowFillForColorId } from "../model/colorCatalog";
import type { ResolvedColorScheme } from "../model/palette";
import {
  resolveStatusSidebarDisplay,
  statusColumnChars,
  statusSidebarColumnLabel,
} from "../model/statusDisplay";
import { isOverdue } from "../model/timeline";
import { taskTodoCountLabel } from "../model/taskTodos";
import {
  HIERARCHY_GUIDE_RAIL_WIDTH_PX,
  SIDEBAR_ROW_GRIP_WIDTH_PX,
  hierarchyGuideSpecsForDragBlock,
  hierarchyGuideSpecsForRows,
} from "../model/hierarchyGuide";
import type { HierarchyGuideSpec } from "../model/hierarchyGuide";
import { HierarchyGuideRail } from "./HierarchyGuideRail";
import {
  explanationSidebarMarkByMilestoneGroup,
  explanationSidebarMarkByTask,
  type ExplanationSidebarMarkDisplay,
} from "../model/explainOverlayLayout";
import {
  explanationMarkHaloStroke,
  explanationMarkRingDashStyle,
} from "../model/explanationMarkColor";
import {
  explanationOverlayActive,
  type ExplanationOverlayState,
} from "../model/explainOverlay";
import {
  isExplanationTrialVisibleRow,
  reorderPointerContentYForDocumentRows,
} from "../model/explainOverlayPatterns";
import { paletteFor } from "../model/palette";
import { TaskNoteButton } from "./TaskNoteButton";
import { SIDEBAR_WIDTH_KEY_STEP, SIDEBAR_WIDTH_MIN } from "../model/sidebarWidth";
import {
  canReorderCategory,
  categoryBand,
  insertIndexForCategoryReorder,
  isContentYInCategoryBand,
  visibleCategorySpans,
} from "../model/categoryOrder";
import {
  canReorderGroup,
  resolveGroupDropTarget,
} from "../model/groupOrder";
import type { StickyLayout } from "../model/stickyRows";
import {
  canReorderTaskInGroup,
  classifyHandleDrag,
  resolveTaskDropTarget,
} from "../model/taskOrder";
import {
  canReorderTaskInOutlineParent,
  resolveTaskDropTargetWithOutline,
} from "../model/outlineTaskOrder";
import type { DiffSidebarMark } from "../model/diffNavigation";
import type {
  Category,
  Milestone,
  OutlineRoot,
  ScheduleId,
  SpeechBubble,
  Task,
  VisibleRow,
} from "../model/types";
import { SidebarBubbles } from "./SidebarBubbles";
type SidebarProps = {
  categories: Category[];
  outline?: OutlineRoot;
  levelCount: number;
  usesOutlineStorage: boolean;
  allowCrossParentTaskMove: boolean;
  rows: VisibleRow[];
  reorderBaseRows: VisibleRow[];
  scrollY: number;
  viewportHeight: number;
  rowHeight: number;
  selectedTaskIds: ReadonlySet<ScheduleId>;
  hoveredTaskId: ScheduleId | null;
  diffMarkedSidebar: DiffSidebarMark | null;
  diffMarkedMilestoneGroupId: ScheduleId | null;
  onSelectTask: (
    taskId: ScheduleId,
    mod: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
  ) => void;
  reorderingTaskId: ScheduleId | null;
  reorderingCategoryId: ScheduleId | null;
  reorderingGroupId: ScheduleId | null;
  reorderMarkerY: number | null;
  canEditDocument: boolean;
  onPreviewTaskReorder: (
    taskId: ScheduleId,
    targetGroupId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCommitTaskReorder: (
    taskId: ScheduleId,
    targetGroupId: ScheduleId,
    insertIndex: number,
  ) => void;
  onPreviewCategoryReorder: (categoryId: ScheduleId, insertIndex: number) => void;
  onCommitCategoryReorder: (categoryId: ScheduleId, insertIndex: number) => void;
  onPreviewGroupReorder: (
    groupId: ScheduleId,
    targetCategoryId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCommitGroupReorder: (
    groupId: ScheduleId,
    targetCategoryId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCancelReorder: () => void;
  onReorderDragActiveChange?: (active: boolean) => void;
  milestoneBandHeight: number;
  milestoneBandLayout: import("../model/milestones").MilestoneBandLayout;
  milestones: Milestone[];
  memberCatalog: Map<MemberId, Member> | null;
  statuses: readonly StatusItem[];
  rowColors: readonly ColorItem[] | null;
  colorScheme: ResolvedColorScheme;
  onToggleCollapse: (key: string) => void;
  onOpenTaskNote: (taskId: ScheduleId) => void;
  onTaskContextMenu: (taskId: ScheduleId, x: number, y: number) => void;
  onHierarchyContextMenu: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
    x: number,
    y: number,
  ) => void;
  onMilestoneGroupContextMenu: (
    groupId: ScheduleId,
    x: number,
    y: number,
  ) => void;
  onToggleMilestoneGroupGuideLines: (groupId: ScheduleId) => void;
  chartLinkKind: import("../model/chartLinkMode").ChartLinkKind | null;
  onChartLinkTargetClick?: (taskId: ScheduleId) => void;
  onHierarchyDoubleClick: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
  today: string;
  uiScale: number;
  sidebarWidth: number;
  preferredSidebarWidth: number;
  sidebarWidthMax: number | null;
  onSidebarWidthChange: (unscaled: number) => void;
  onSidebarWidthCommit: () => void;
  onSidebarWidthReset: () => void;
  onSidebarWidthNudge: (delta: number) => void;
  onWheelRows: (event: WheelEvent) => void;
  sticky: StickyLayout;
  sidebarColumns: SidebarColumnsPreference;
  chartTopBannerHeight: number;
  explanationOverlay?: ExplanationOverlayState | null;
  bubbles?: readonly SpeechBubble[];
  onCommitSpeechBubbleText: (bubbleId: ScheduleId, text: string) => void;
  onCommitSpeechBubbleMove: (
    bubbleId: ScheduleId,
    dx: number,
    dy: number,
    touchOrder: boolean,
  ) => void;
  onCommitSpeechBubbleWidth: (bubbleId: ScheduleId, width: number) => void;
  onDeleteSpeechBubble: (bubbleId: ScheduleId) => void;
  onSpeechBubbleContextMenu: (
    bubbleId: ScheduleId,
    x: number,
    y: number,
  ) => void;
};

export function Sidebar({
  categories,
  outline,
  levelCount,
  usesOutlineStorage,
  allowCrossParentTaskMove,
  rows,
  reorderBaseRows,
  scrollY,
  viewportHeight,
  rowHeight,
  selectedTaskIds,
  hoveredTaskId,
  diffMarkedSidebar,
  diffMarkedMilestoneGroupId,
  onSelectTask,
  reorderingTaskId,
  reorderingCategoryId,
  reorderingGroupId,
  reorderMarkerY,
  canEditDocument,
  onPreviewTaskReorder,
  onCommitTaskReorder,
  onPreviewCategoryReorder,
  onCommitCategoryReorder,
  onPreviewGroupReorder,
  onCommitGroupReorder,
  onCancelReorder,
  onReorderDragActiveChange,
  milestoneBandHeight,
  milestoneBandLayout,
  milestones,
  memberCatalog,
  statuses,
  rowColors,
  colorScheme,
  onToggleCollapse,
  onOpenTaskNote,
  onTaskContextMenu,
  onHierarchyContextMenu,
  onMilestoneGroupContextMenu,
  onToggleMilestoneGroupGuideLines,
  chartLinkKind,
  onChartLinkTargetClick,
  onHierarchyDoubleClick,
  today,
  uiScale,
  sidebarWidth,
  preferredSidebarWidth,
  sidebarWidthMax,
  onSidebarWidthChange,
  onSidebarWidthCommit,
  onSidebarWidthReset,
  onSidebarWidthNudge,
  onWheelRows,
  sticky,
  sidebarColumns,
  chartTopBannerHeight,
  explanationOverlay = null,
  bubbles,
  onCommitSpeechBubbleText,
  onCommitSpeechBubbleMove,
  onCommitSpeechBubbleWidth,
  onDeleteSpeechBubble,
  onSpeechBubbleContextMenu,
}: SidebarProps) {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const hiddenIndexes = sticky.hiddenIndexes;
  const guideSpecs = useMemo(() => hierarchyGuideSpecsForRows(rows), [rows]);
  const assigneeDuplicateNames = useMemo(
    () => duplicateMemberNamesFromCatalog(memberCatalog),
    [memberCatalog],
  );

  const visibleRowEntries = useMemo(() => {
    const margin = rowHeight;
    const minY = scrollY - margin;
    const maxY = scrollY + viewportHeight + margin;
    const hidden = new Set(hiddenIndexes);
    return rows
      .map((row, index) => ({ row, index }))
      .filter(({ row, index }) => {
        if (hidden.has(index)) return false;
        return row.y + rowHeight >= minY && row.y <= maxY;
      });
  }, [hiddenIndexes, rows, rowHeight, scrollY, viewportHeight]);

  const assigneeChars = useMemo(
    () =>
      assigneeColumnChars(
        rows.flatMap((row) => {
          if (row.type !== "task") return [];
          const display = resolveAssigneeRowDisplay(
            row.task.assigneeIds,
            memberCatalog,
            assigneeDuplicateNames,
          );
          return [
            display.kind === "unassigned" ? "未割当" : assigneeSidebarLabel(display),
          ];
        }),
      ),
    [assigneeDuplicateNames, memberCatalog, rows],
  );

  const statusChars = useMemo(
    () =>
      statusColumnChars(
        rows.flatMap((row) => {
          if (row.type !== "task") return [];
          const display = resolveStatusSidebarDisplay(statuses, row.task.status);
          return [statusSidebarColumnLabel(display)];
        }),
      ),
    [rows, statuses],
  );

  const contentHeight = useMemo(
    () => rows.reduce((max, row) => Math.max(max, row.y + rowHeight), 0),
    [rowHeight, rows],
  );

  useEffect(() => {
    const sidebar = sidebarRef.current;
    const viewport = viewportRef.current;
    if (!sidebar || !viewport) return;
    const onWheel = (event: WheelEvent) => {
      const rowBox = viewport.getBoundingClientRect();
      const side = sidebar.getBoundingClientRect();
      if (
        event.clientX < side.left ||
        event.clientX >= side.right ||
        event.clientY < rowBox.top ||
        event.clientY >= rowBox.bottom
      ) {
        return;
      }
      onWheelRows(event);
    };
    sidebar.addEventListener("wheel", onWheel, { passive: false });
    return () => sidebar.removeEventListener("wheel", onWheel);
  }, [onWheelRows]);

  const explanationActive = explanationOverlayActive(explanationOverlay);
  const sidebarMarksByTask = useMemo(() => {
    if (!explanationActive) {
      return new Map<ScheduleId, ExplanationSidebarMarkDisplay>();
    }
    return explanationSidebarMarkByTask(explanationOverlay!.marks);
  }, [explanationActive, explanationOverlay]);

  const sidebarMarksByMilestoneGroup = useMemo(() => {
    if (!explanationActive) {
      return new Map<ScheduleId, ExplanationSidebarMarkDisplay>();
    }
    return explanationSidebarMarkByMilestoneGroup(explanationOverlay!.marks);
  }, [explanationActive, explanationOverlay]);

  const rowStyle = (y: number): CSSProperties => ({
    position: "absolute",
    left: 0,
    right: 0,
    top: y,
    height: rowHeight,
  });

  const explanationPalette = useMemo(
    () => (explanationActive ? paletteFor(colorScheme).css : null),
    [colorScheme, explanationActive],
  );

  const displayContentYFromPointer = useCallback(
    (clientY: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return 0;
      const box = viewport.getBoundingClientRect();
      return clientY - box.top + scrollY;
    },
    [scrollY],
  );

  const contentYFromPointer = useCallback(
    (clientY: number) =>
      reorderPointerContentYForDocumentRows({
        displayContentY: displayContentYFromPointer(clientY),
        displayRows: rows,
        rowHeight,
      }),
    [displayContentYFromPointer, rowHeight, rows],
  );

  const pointerOnStickyHeader = useCallback((clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY);
    return el?.closest(".sidebar-sticky-clip") != null;
  }, []);

  const resolveReorderInsert = useCallback(
    (
      taskId: ScheduleId,
      clientX: number,
      clientY: number,
    ): { targetGroupId: ScheduleId; insertIndex: number } | null => {
      if (pointerOnStickyHeader(clientX, clientY)) return null;
      const contentY = contentYFromPointer(clientY);
      return resolveTaskDropTargetWithOutline(
        contentY,
        rowHeight,
        taskId,
        categories,
        reorderBaseRows,
        outline,
        levelCount,
        usesOutlineStorage,
        allowCrossParentTaskMove,
        resolveTaskDropTarget,
      );
    },
    [
      allowCrossParentTaskMove,
      categories,
      contentYFromPointer,
      levelCount,
      outline,
      pointerOnStickyHeader,
      reorderBaseRows,
      rowHeight,
      usesOutlineStorage,
    ],
  );

  const rowDragRef = useRef<{
    pointerId: number;
    kind: "category" | "group" | "task";
    id: ScheduleId;
    downEl: HTMLDivElement;
    startX: number;
    startY: number;
    grabOffsetY: number;
    mode: "pending" | "reorder" | "ignore";
    canReorder: boolean;
    lastPreviewKey: string | null;
    detach: () => void;
  } | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    kind: "category" | "group" | "task";
    id: ScheduleId;
    top: number;
  } | null>(null);

  const isRowHiddenByDragGhost = useCallback(
    (row: VisibleRow) => {
      if (dragGhost == null) return false;
      return rowInReorderDragBlock(row, rows, dragGhost.kind, dragGhost.id);
    },
    [dragGhost, rows],
  );

  useEffect(() => {
    return () => {
      rowDragRef.current?.detach();
      rowDragRef.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);

  const resolveCategoryInsert = useCallback(
    (categoryId: ScheduleId, clientX: number, clientY: number): number | null => {
      const spans = visibleCategorySpans(categories, reorderBaseRows, rowHeight);
      if (spans == null) return null;
      const band = categoryBand(spans);
      if (band == null) return null;
      const contentY = contentYFromPointer(clientY);
      if (!isContentYInCategoryBand(contentY, band)) return null;
      if (pointerOnStickyHeader(clientX, clientY)) return null;
      return insertIndexForCategoryReorder(contentY, spans, categoryId);
    },
    [
      categories,
      contentYFromPointer,
      pointerOnStickyHeader,
      reorderBaseRows,
      rowHeight,
    ],
  );

  const resolveGroupInsert = useCallback(
    (
      groupId: ScheduleId,
      clientX: number,
      clientY: number,
    ): { targetCategoryId: ScheduleId; insertIndex: number } | null => {
      if (pointerOnStickyHeader(clientX, clientY)) return null;
      const contentY = contentYFromPointer(clientY);
      return resolveGroupDropTarget(
        contentY,
        rowHeight,
        groupId,
        categories,
        reorderBaseRows,
      );
    },
    [
      categories,
      contentYFromPointer,
      pointerOnStickyHeader,
      reorderBaseRows,
      rowHeight,
    ],
  );

  const reorderAllowed = (kind: "category" | "group" | "task", id: ScheduleId) => {
    if (!canEditDocument) return false;
    if (kind === "category") {
      return canReorderCategory(categories, id, reorderBaseRows, rowHeight);
    }
    if (kind === "group") {
      return canReorderGroup(categories, id, reorderBaseRows, rowHeight);
    }
    if (usesOutlineStorage && outline != null) {
      return canReorderTaskInOutlineParent(
        outline,
        levelCount,
        id,
        reorderBaseRows,
      );
    }
    return canReorderTaskInGroup(categories, id, reorderBaseRows);
  };

  const previewRowReorder = (
    drag: NonNullable<(typeof rowDragRef)["current"]>,
    clientX: number,
    clientY: number,
  ) => {
    if (drag.kind === "task") {
      const target = resolveReorderInsert(drag.id, clientX, clientY);
      if (target == null) return;
      const key = `${target.targetGroupId}:${target.insertIndex}`;
      if (key === drag.lastPreviewKey) return;
      drag.lastPreviewKey = key;
      onPreviewTaskReorder(drag.id, target.targetGroupId, target.insertIndex);
      return;
    }
    if (drag.kind === "category") {
      const insertIndex = resolveCategoryInsert(drag.id, clientX, clientY);
      if (insertIndex == null) return;
      const key = String(insertIndex);
      if (key === drag.lastPreviewKey) return;
      drag.lastPreviewKey = key;
      onPreviewCategoryReorder(drag.id, insertIndex);
      return;
    }
    const target = resolveGroupInsert(drag.id, clientX, clientY);
    if (target == null) return;
    const key = `${target.targetCategoryId}:${target.insertIndex}`;
    if (key === drag.lastPreviewKey) return;
    drag.lastPreviewKey = key;
    onPreviewGroupReorder(drag.id, target.targetCategoryId, target.insertIndex);
  };

  const beginRowDrag = (
    kind: "category" | "group" | "task",
    id: ScheduleId,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ポインタが既に無効なときは、window の監視だけで続ける。
    }
    document.body.style.userSelect = "none";
    const downEl = event.currentTarget;
    const rowEl = downEl.closest(".sidebar-row");
    const rowTop =
      rowEl instanceof HTMLElement ? rowEl.getBoundingClientRect().top : event.clientY;
    const onMove = (native: PointerEvent) => {
      onRowPointerMove(native);
    };
    const onGripMove = (native: PointerEvent) => {
      onRowPointerMove(native);
    };
    const onUp = (native: PointerEvent) => {
      rowDragRef.current?.detach();
      finishRowDrag(native.pointerId, native.clientX, native.clientY, true);
    };
    const onCancel = (native: PointerEvent) => {
      rowDragRef.current?.detach();
      finishRowDrag(native.pointerId, 0, 0, false);
    };
    const detach = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      downEl.removeEventListener("pointermove", onGripMove);
    };
    rowDragRef.current = {
      pointerId: event.pointerId,
      kind,
      id,
      downEl,
      startX: event.clientX,
      startY: event.clientY,
      grabOffsetY: event.clientY - rowTop,
      mode: "pending",
      canReorder: reorderAllowed(kind, id),
      lastPreviewKey: null,
      detach,
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    downEl.addEventListener("pointermove", onGripMove);
  };

  const finishRowDrag = (
    pointerId: number,
    clientX: number,
    clientY: number,
    commit: boolean,
  ) => {
    const drag = rowDragRef.current;
    if (!drag || drag.pointerId !== pointerId) return;
    const wasReorder = drag.mode === "reorder";
    drag.detach();
    rowDragRef.current = null;
    if (wasReorder) {
      onReorderDragActiveChange?.(false);
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    setDragGhost(null);
    if (drag.downEl.isConnected && drag.downEl.hasPointerCapture(pointerId)) {
      drag.downEl.releasePointerCapture(pointerId);
    }
    const viewport = viewportRef.current;
    if (viewport?.hasPointerCapture(pointerId)) {
      viewport.releasePointerCapture(pointerId);
    }
    if (drag.mode === "pending") {
      return;
    }
    if (drag.mode !== "reorder") return;
    if (!commit) {
      onCancelReorder();
      return;
    }
    if (drag.kind === "task") {
      const target = resolveReorderInsert(drag.id, clientX, clientY);
      if (target == null) onCancelReorder();
      else onCommitTaskReorder(drag.id, target.targetGroupId, target.insertIndex);
      return;
    }
    if (drag.kind === "category") {
      const insertIndex = resolveCategoryInsert(drag.id, clientX, clientY);
      if (insertIndex == null) onCancelReorder();
      else onCommitCategoryReorder(drag.id, insertIndex);
      return;
    }
    const groupTarget = resolveGroupInsert(drag.id, clientX, clientY);
    if (groupTarget == null) onCancelReorder();
    else {
      onCommitGroupReorder(
        drag.id,
        groupTarget.targetCategoryId,
        groupTarget.insertIndex,
      );
    }
  };

  const onRowPointerMove = (event: {
    pointerId: number;
    clientX: number;
    clientY: number;
  }) => {
    const drag = rowDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.mode === "pending") {
      const gesture = classifyHandleDrag(dx, dy, drag.canReorder);
      if (gesture === "pending") return;
      drag.mode = gesture;
      if (gesture !== "reorder") return;
      onReorderDragActiveChange?.(true);
      document.body.style.cursor = "grabbing";
      const viewport = viewportRef.current;
      if (viewport != null) {
        try {
          viewport.setPointerCapture(event.pointerId);
        } catch {
          // 握り側の監視が残っていれば、並べ替えは続ける。
        }
      }
    }
    if (drag.mode !== "reorder") return;
    previewRowReorder(drag, event.clientX, event.clientY);
    const viewport = viewportRef.current;
    if (viewport == null) return;
    const raw = event.clientY - viewport.getBoundingClientRect().top - drag.grabOffsetY;
    const maxTop = Math.max(0, viewport.clientHeight - rowHeight);
    const top = Math.round(Math.min(Math.max(0, raw), maxTop));
    setDragGhost((current) => {
      if (
        current != null &&
        current.kind === drag.kind &&
        current.id === drag.id &&
        current.top === top
      ) {
        return current;
      }
      return { kind: drag.kind, id: drag.id, top };
    });
  };

  return (
    <div
      className="sidebar"
      ref={sidebarRef}
      style={
        explanationActive && explanationPalette
          ? ({
              ["--explanation-mark-change-ring" as string]:
                explanationPalette.explanationMarkChangeRing,
              ["--explanation-mark-ask-ring" as string]:
                explanationPalette.explanationMarkAskRing,
            } as CSSProperties)
          : undefined
      }
    >
      {chartTopBannerHeight > 0 ? (
        <div
          className="sidebar-chart-banner-spacer"
          style={{ height: chartTopBannerHeight }}
          aria-hidden="true"
        />
      ) : null}
      <div className="sidebar-header">WBS / タスク</div>
      {milestoneBandHeight > 0 ? (
        <div
          className="sidebar-milestone-groups"
          style={{ height: milestoneBandHeight }}
        >
          {milestoneBandLayout.blocks.map((block) => {
            const explanationMark = sidebarMarksByMilestoneGroup.get(
              block.group.id,
            );
            let milestoneMarkClass = "";
            const milestoneRowStyle: CSSProperties = { height: block.height };
            if (explanationMark != null) {
              milestoneMarkClass = " sidebar-milestones--explanation-mark";
              if (explanationMark.color == null) {
                milestoneMarkClass += ` sidebar-milestones--explanation-mark-${explanationMark.kind}`;
              } else {
                const { outlineStyle } = explanationMarkRingDashStyle(
                  explanationMark.kind,
                );
                const halo = explanationMarkHaloStroke(explanationMark.color);
                milestoneRowStyle.outline = `2px ${outlineStyle} ${explanationMark.color}`;
                milestoneRowStyle.outlineOffset = -2;
                milestoneRowStyle.boxShadow = `0 0 0 1px ${halo}`;
                milestoneRowStyle.zIndex = 2;
              }
            }
            return (
            <div
              key={block.group.id}
              className={`sidebar-milestones${diffMarkedMilestoneGroupId === block.group.id ? " hovered" : ""}${milestoneMarkClass}`}
              style={milestoneRowStyle}
              onClick={(event) => {
                if (!shouldSidebarMilestoneGroupToggle(chartLinkKind)) return;
                if (event.button !== 0) return;
                if (event.detail === 2) return;
                onToggleMilestoneGroupGuideLines(block.group.id);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                onMilestoneGroupContextMenu(
                  block.group.id,
                  event.clientX,
                  event.clientY,
                );
              }}
            >
              <NameLabel text={block.group.name} />
            </div>
            );
          })}
        </div>
      ) : null}
      {explanationActive && explanationPalette ? (
        <div
          className="explanation-sidebar-veil"
          style={{
            top: chartTopBannerHeight,
            background: explanationPalette.explanationVeil,
          }}
          data-explanation-overlay=""
          aria-hidden
        />
      ) : null}
      <div
        className="sidebar-viewport"
        ref={viewportRef}
        style={{
          ["--guide-rail" as string]: String(HIERARCHY_GUIDE_RAIL_WIDTH_PX),
          ["--sidebar-grip-width" as string]: String(SIDEBAR_ROW_GRIP_WIDTH_PX),
        }}
        onLostPointerCapture={(event) => {
          if (event.target !== event.currentTarget) return;
          if (rowDragRef.current?.mode === "reorder") return;
          rowDragRef.current?.detach();
          finishRowDrag(event.pointerId, 0, 0, false);
        }}
      >
        <div
          className="sidebar-rows"
          style={{
            height: contentHeight,
            transform: `translateY(${-scrollY}px)`,
            "--assignee-chars": String(assigneeChars),
            "--status-chars": String(statusChars),
          } as CSSProperties}
        >
          {visibleRowEntries.map(({ row, index }) => {
            const guideSpec = guideSpecs[index]!;
            if (row.type === "category") {
              return (
                <CategorySidebarRow
                  key={`category-${row.id}`}
                  row={row}
                  guideSpec={guideSpec}
                  top={row.y}
                  rowHeight={rowHeight}
                  hovered={
                    diffMarkedSidebar?.type === "category" &&
                    diffMarkedSidebar.id === row.id
                  }
                  reordering={
                    row.id === reorderingCategoryId || isRowHiddenByDragGhost(row)
                  }
                  canReorder={reorderAllowed("category", row.id)}
                  onToggleCollapse={onToggleCollapse}
                  onHierarchyContextMenu={onHierarchyContextMenu}
                  onHierarchyDoubleClick={onHierarchyDoubleClick}
                  onGripPointerDown={(event) =>
                    beginRowDrag("category", row.id, event)
                  }
                />
              );
            }
            if (row.type === "hierarchy") {
              return (
                <OutlineHierarchySidebarRow
                  key={`hierarchy-${row.id}`}
                  row={row}
                  guideSpec={guideSpec}
                  top={row.y}
                  rowHeight={rowHeight}
                  reordering={isRowHiddenByDragGhost(row)}
                  canReorder={false}
                  onToggleCollapse={onToggleCollapse}
                  onHierarchyContextMenu={onHierarchyContextMenu}
                  onHierarchyDoubleClick={onHierarchyDoubleClick}
                />
              );
            }
            if (row.type === "group") {
              return (
                <HierarchySidebarRow
                  key={`group-${row.id}`}
                  row={row}
                  guideSpec={guideSpec}
                  top={row.y}
                  rowHeight={rowHeight}
                  hovered={
                    diffMarkedSidebar?.type === "group" &&
                    diffMarkedSidebar.id === row.id
                  }
                  reordering={
                    row.id === reorderingGroupId || isRowHiddenByDragGhost(row)
                  }
                  canReorder={reorderAllowed("group", row.id)}
                  onToggleCollapse={onToggleCollapse}
                  onHierarchyContextMenu={onHierarchyContextMenu}
                  onHierarchyDoubleClick={onHierarchyDoubleClick}
                  onGripPointerDown={(event) => beginRowDrag("group", row.id, event)}
                />
              );
            }
            if (isExplanationTrialVisibleRow(row)) {
              return (
                <TaskSidebarRow
                  key={`trial-task-${row.task.id}`}
                  task={row.task}
                  guideSpec={guideSpec}
                  top={row.y}
                  rowHeight={rowHeight}
                  selected={false}
                  hovered={false}
                  reordering={false}
                  canReorder={false}
                  readOnly
                  explanationTrial={row.explanationTrial}
                  today={today}
                  milestones={milestones}
                  memberCatalog={memberCatalog}
                  statuses={statuses}
                  rowColors={rowColors}
                  colorScheme={colorScheme}
                  onOpenTaskNote={() => {}}
                  onTaskContextMenu={() => {}}
                  onSelect={() => {}}
                  onGripPointerDown={() => {}}
                  sidebarColumns={sidebarColumns}
                  explanationMark={sidebarMarksByTask.get(row.task.id)}
                />
              );
            }
            return (
              <TaskSidebarRow
                key={`task-${row.task.id}`}
                task={row.task}
                guideSpec={guideSpec}
                top={row.y}
                rowHeight={rowHeight}
                selected={selectedTaskIds.has(row.task.id)}
                hovered={
                  row.task.id === hoveredTaskId ||
                  (diffMarkedSidebar?.type === "task" &&
                    diffMarkedSidebar.id === row.task.id)
                }
                reordering={
                  row.task.id === reorderingTaskId || isRowHiddenByDragGhost(row)
                }
                onSelect={(event) => {
                  if (
                    !shouldSidebarTaskRowSelect(
                      chartLinkKind,
                      onChartLinkTargetClick,
                    )
                  ) {
                    onChartLinkTargetClick!(row.task.id);
                    return;
                  }
                  onSelectTask(row.task.id, {
                    shiftKey: event.shiftKey,
                    metaKey: event.metaKey,
                    ctrlKey: event.ctrlKey,
                  });
                }}
                canReorder={reorderAllowed("task", row.task.id)}
                today={today}
                milestones={milestones}
                memberCatalog={memberCatalog}
                statuses={statuses}
                rowColors={rowColors}
                colorScheme={colorScheme}
                onOpenTaskNote={() => onOpenTaskNote(row.task.id)}
                onTaskContextMenu={(x, y) => onTaskContextMenu(row.task.id, x, y)}
                onGripPointerDown={(event) => beginRowDrag("task", row.task.id, event)}
                sidebarColumns={sidebarColumns}
                explanationMark={sidebarMarksByTask.get(row.task.id)}
              />
            );
          })}
          {reorderMarkerY != null ? (
            <div
              className="sidebar-reorder-marker"
              style={rowStyle(reorderMarkerY)}
              aria-hidden="true"
            />
          ) : null}
        </div>
        <div className="sidebar-sticky">
          {sticky.draws.map((draw) => {
            const row = rows[draw.index];
            if (
              row == null ||
              (row.type !== "category" &&
                row.type !== "group" &&
                row.type !== "hierarchy")
            ) {
              return null;
            }
            const clipHeight = draw.clipBottom - draw.clipTop;
            const top = draw.top - draw.clipTop;
            return (
              <div
                key={draw.index}
                className="sidebar-sticky-clip"
                style={{ top: draw.clipTop, height: clipHeight }}
              >
                {row.type === "hierarchy" ? (
                  <OutlineHierarchySidebarRow
                    row={row}
                    guideSpec={guideSpecs[draw.index]!}
                    top={top}
                    rowHeight={rowHeight}
                    reordering={isRowHiddenByDragGhost(row)}
                    canReorder={false}
                    onToggleCollapse={onToggleCollapse}
                    onHierarchyContextMenu={onHierarchyContextMenu}
                    onHierarchyDoubleClick={onHierarchyDoubleClick}
                  />
                ) : row.type === "category" ? (
                  <CategorySidebarRow
                    row={row}
                    guideSpec={guideSpecs[draw.index]!}
                    top={top}
                    rowHeight={rowHeight}
                    hovered={false}
                    reordering={
                    row.id === reorderingCategoryId || isRowHiddenByDragGhost(row)
                  }
                    canReorder={reorderAllowed("category", row.id)}
                    onToggleCollapse={onToggleCollapse}
                    onHierarchyContextMenu={onHierarchyContextMenu}
                    onHierarchyDoubleClick={onHierarchyDoubleClick}
                    onGripPointerDown={(event) =>
                      beginRowDrag("category", row.id, event)
                    }
                  />
                ) : (
                  <HierarchySidebarRow
                    row={row}
                    guideSpec={guideSpecs[draw.index]!}
                    top={top}
                    rowHeight={rowHeight}
                    hovered={false}
                    reordering={
                    row.id === reorderingGroupId || isRowHiddenByDragGhost(row)
                  }
                    canReorder={reorderAllowed("group", row.id)}
                    onToggleCollapse={onToggleCollapse}
                    onHierarchyContextMenu={onHierarchyContextMenu}
                    onHierarchyDoubleClick={onHierarchyDoubleClick}
                    onGripPointerDown={(event) =>
                      beginRowDrag("group", row.id, event)
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
        <SidebarBubbles
          bubbles={bubbles}
          rows={rows}
          scrollY={scrollY}
          viewportHeight={viewportHeight}
          rowHeight={rowHeight}
          sticky={sticky}
          sidebarWidth={sidebarWidth}
          uiScale={uiScale}
          canEditDocument={canEditDocument}
          onCommitBubbleText={onCommitSpeechBubbleText}
          onCommitBubbleMove={onCommitSpeechBubbleMove}
          onCommitBubbleWidth={onCommitSpeechBubbleWidth}
          onDeleteBubble={onDeleteSpeechBubble}
          onBubbleContextMenu={onSpeechBubbleContextMenu}
        />
        {dragGhost != null ? (
          <SidebarDragGhost
            ghost={dragGhost}
            rows={rows}
            rowHeight={rowHeight}
            assigneeChars={assigneeChars}
            statusChars={statusChars}
            selectedTaskIds={selectedTaskIds}
            today={today}
            milestones={milestones}
            memberCatalog={memberCatalog}
            statuses={statuses}
            rowColors={rowColors}
            colorScheme={colorScheme}
            sidebarColumns={sidebarColumns}
          />
        ) : null}
      </div>
      <SidebarResizer
        uiScale={uiScale}
        sidebarWidth={sidebarWidth}
        preferredSidebarWidth={preferredSidebarWidth}
        sidebarWidthMax={sidebarWidthMax}
        onChange={onSidebarWidthChange}
        onCommit={onSidebarWidthCommit}
        onReset={onSidebarWidthReset}
        onNudge={onSidebarWidthNudge}
      />
    </div>
  );
}

function SidebarResizer({
  uiScale,
  sidebarWidth,
  preferredSidebarWidth,
  sidebarWidthMax,
  onChange,
  onCommit,
  onReset,
  onNudge,
}: {
  uiScale: number;
  sidebarWidth: number;
  preferredSidebarWidth: number;
  sidebarWidthMax: number | null;
  onChange: (unscaled: number) => void;
  onCommit: () => void;
  onReset: () => void;
  onNudge: (delta: number) => void;
}) {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    scale: number;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);

  const finishDrag = (pointerId: number, target: HTMLDivElement) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== pointerId) return;
    dragRef.current = null;
    setDragging(false);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    if (drag.moved) onCommit();
    if (target.hasPointerCapture(pointerId)) {
      target.releasePointerCapture(pointerId);
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onNudge(-SIDEBAR_WIDTH_KEY_STEP);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onNudge(SIDEBAR_WIDTH_KEY_STEP);
    }
  };

  const valueNow = Math.round(preferredSidebarWidth);
  const valueMax =
    sidebarWidthMax != null && sidebarWidthMax >= valueNow
      ? sidebarWidthMax
      : undefined;

  return (
    <div
      className={`sidebar-resizer${dragging ? " dragging" : ""}`}
      role="separator"
      aria-orientation="vertical"
      aria-label="タスク一覧の幅"
      aria-valuemin={SIDEBAR_WIDTH_MIN}
      aria-valuenow={valueNow}
      aria-valuemax={valueMax}
      tabIndex={0}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startWidth: sidebarWidth,
          scale: uiScale > 0 ? uiScale : 1,
          moved: false,
        };
        setDragging(true);
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (Math.abs(event.clientX - drag.startX) > 2) drag.moved = true;
        if (!drag.moved) return;
        onChange(drag.startWidth + (event.clientX - drag.startX) / drag.scale);
      }}
      onPointerUp={(event) => finishDrag(event.pointerId, event.currentTarget)}
      onPointerCancel={(event) => finishDrag(event.pointerId, event.currentTarget)}
      onLostPointerCapture={(event) => finishDrag(event.pointerId, event.currentTarget)}
      onDoubleClick={(event) => {
        event.preventDefault();
        onReset();
      }}
      onKeyDown={onKeyDown}
    />
  );
}

function HierarchyNameWithRollup({
  label,
  rollupPercent,
}: {
  label: string;
  rollupPercent: number | null;
}) {
  if (rollupPercent == null) {
    return <NameLabel text={label} />;
  }
  return (
    <span className="hierarchy-row-title">
      <NameLabel text={label} />
      <span className="row-rollup-percent">{rollupPercent}%</span>
    </span>
  );
}

function TaskNameWithTodoCount({
  task,
  overdue,
}: {
  task: Task;
  overdue?: boolean;
}) {
  const count = taskTodoCountLabel(task);
  if (!count) {
    return <NameLabel text={task.name} overdue={overdue} />;
  }
  return (
    <span className="task-row-title">
      <NameLabel text={task.name} overdue={overdue} />
      <span className="task-todo-count">{count}</span>
    </span>
  );
}

function NameLabel({ text, overdue }: { text: string; overdue?: boolean }) {
  const clipRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);

  useLayoutEffect(() => {
    const clip = clipRef.current;
    const label = textRef.current;
    if (!clip || !label) return;

    const measure = () => {
      setOverflow(label.scrollWidth - clip.clientWidth > 0);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(clip);
    return () => observer.disconnect();
  }, [text]);

  return (
    <span
      ref={clipRef}
      className={`row-label${overdue ? " overdue" : ""}`}
      title={overflow ? text : undefined}
    >
      <span ref={textRef} className="row-label-text">{text}</span>
    </span>
  );
}

function RowGrip({
  canReorder,
  label,
  onPointerDown,
}: {
  canReorder: boolean;
  label: string;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const [hoverGrabCursor, setHoverGrabCursor] = useState(false);
  const showGrabCursor = canReorder || hoverGrabCursor;

  const keepGrabCursor = () => {
    if (canReorder) setHoverGrabCursor(true);
  };

  return (
    <div
      className={`row-grip${showGrabCursor ? " can-reorder" : ""}`}
      role="button"
      tabIndex={-1}
      aria-label={label}
      aria-disabled={!canReorder}
      onPointerEnter={keepGrabCursor}
      onPointerMove={keepGrabCursor}
      onPointerLeave={() => setHoverGrabCursor(false)}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        onPointerDown(event);
      }}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <GripVertical size={14} strokeWidth={2.25} aria-hidden="true" />
    </div>
  );
}

function OutlineHierarchySidebarRow({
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

function CategorySidebarRow({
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

function HierarchySidebarRow({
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

function TaskSidebarRow({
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

function StatusSidebarCell({
  statuses,
  statusId,
}: {
  statuses: readonly StatusItem[];
  statusId: string;
}) {
  const display = resolveStatusSidebarDisplay(statuses, statusId);
  if (display.kind === "known") {
    return (
      <span className="sidebar-col status" title={display.label}>
        {display.label}
      </span>
    );
  }
  const label = `一覧に無いステータス、${display.id}`;
  return (
    <span className="sidebar-col status status-col-unknown" title={display.id}>
      <span className="status-unknown-badge" aria-label={label}>
        {display.id}
      </span>
    </span>
  );
}

function SidebarDragGhost({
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

function CollapseButton({
  label,
  collapsed,
  onClick,
}: {
  label: string;
  collapsed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="twist"
      aria-expanded={!collapsed}
      aria-label={collapsed ? `${label} を展開` : `${label} を折りたたむ`}
      onClick={onClick}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {collapsed ? "▶" : "▼"}
    </button>
  );
}
