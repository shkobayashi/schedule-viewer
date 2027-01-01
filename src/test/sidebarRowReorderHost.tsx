import { useRef } from "react";
import { Sidebar } from "../features/sidebar/components/Sidebar";
import { useSidebarRowReorder } from "../features/row/hooks/useSidebarRowReorder";
import type { MilestoneBandLayout } from "../features/milestone/model/milestoneBandLayout";
import type { ExplanationOverlayState } from "../features/explain/model/explainOverlay";
import type { ColorItem } from "../core/catalog/colorCatalog";
import type { ResolvedColorScheme } from "../shared/design/palette";
import type { StatusItem } from "../core/catalog/statusCatalog";
import type { DiffSidebarMark } from "../features/diff/model/diffNavigation";
import type { Member, MemberId } from "../core/catalog/memberTypes";
import type { SidebarColumnsPreference } from "../features/settings/model/viewPreferences";
import type { StickyLayout } from "../features/row/model/stickyRows";
import type {
  Category,
  Milestone,
  OutlineRoot,
  ScheduleId,
} from "../core/schedule/types";
import type { VisibleRow } from "../features/row/model/visibleRow";

export type SidebarRowReorderHostProps = {
  categories: Category[];
  outline?: OutlineRoot;
  levelCount: number;
  usesOutlineStorage: boolean;
  allowCrossParentTaskMove: boolean;
  rows: VisibleRow[];
  reorderBaseRows: VisibleRow[];
  scrollY: number;
  rowHeight: number;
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
  viewportHeight: number;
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
  milestoneBandHeight: number;
  milestoneBandLayout: MilestoneBandLayout;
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
  chartLinkKind: import("../features/dependency-line/model/chartLinkMode").ChartLinkKind | null;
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
};

export function SidebarRowReorderHost({
  categories,
  outline,
  levelCount,
  usesOutlineStorage,
  allowCrossParentTaskMove,
  rows,
  reorderBaseRows,
  scrollY,
  rowHeight,
  canEditDocument,
  onPreviewTaskReorder,
  onCommitTaskReorder,
  onPreviewCategoryReorder,
  onCommitCategoryReorder,
  onPreviewGroupReorder,
  onCommitGroupReorder,
  onCancelReorder,
  onReorderDragActiveChange,
  ...sidebarProps
}: SidebarRowReorderHostProps) {
  const viewportRef = useRef<HTMLDivElement>(null);

  const {
    beginRowDrag,
    reorderAllowed,
    dragGhost,
    isRowHiddenByDragGhost,
    onViewportLostPointerCapture,
  } = useSidebarRowReorder({
    viewportRef,
    categories,
    outline,
    levelCount,
    usesOutlineStorage,
    allowCrossParentTaskMove,
    rows,
    reorderBaseRows,
    scrollY,
    rowHeight,
    canEditDocument,
    onPreviewTaskReorder,
    onCommitTaskReorder,
    onPreviewCategoryReorder,
    onCommitCategoryReorder,
    onPreviewGroupReorder,
    onCommitGroupReorder,
    onCancelReorder,
    onReorderDragActiveChange,
  });

  return (
    <Sidebar
      viewportRef={viewportRef}
      beginRowDrag={beginRowDrag}
      reorderAllowed={reorderAllowed}
      dragGhost={dragGhost}
      isRowHiddenByDragGhost={isRowHiddenByDragGhost}
      onViewportLostPointerCapture={onViewportLostPointerCapture}
      rows={rows}
      scrollY={scrollY}
      rowHeight={rowHeight}
      {...sidebarProps}
    />
  );
}