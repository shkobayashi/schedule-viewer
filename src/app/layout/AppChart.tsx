import type Konva from "konva";
import type {
  Dispatch,
  MutableRefObject,
  PointerEvent,
  RefObject,
  SetStateAction,
} from "react";
import type { CalendarDocument } from "../../core/catalog/calendarTypes";
import type { ColorItem } from "../../core/catalog/colorCatalog";
import type { Member, MemberId } from "../../core/catalog/memberTypes";
import type { StatusItem } from "../../core/catalog/statusCatalog";
import { HIERARCHY_MISMATCH_MESSAGE } from "../../core/schedule/hierarchy";
import type {
  ScheduleFieldDef,
  ScheduleId,
  Task,
  TaskConnection,
} from "../../core/schedule/types";
import type { TaskRef } from "../../core/schedule/taskRef";
import { connectionsForTask } from "../../features/dependency-line/model/connectionGraph";
import type { ChartLinkKind } from "../../features/dependency-line/model/chartLinkMode";
import type { DependencyLink } from "../../features/dependency-line/model/dependencyGraph";
import type { TimelineLinkPolyline } from "../../features/dependency-line/model/timelineLinkPolylines";
import { DiffStrip } from "../../features/diff/components/DiffStrip";
import type { DiffNavigationMark } from "../../features/diff/model/diffNavigation";
import type { DiffStripView } from "../../features/diff/model/diffStripVisibility";
import type { ScheduleDiffEntry } from "../../features/diff/model/scheduleDiffEntry";
import { Sidebar } from "../../features/sidebar/components/Sidebar";
import { isSpeechBubbleDragInteractionLocked } from "../../features/speech-bubble/hooks/useSpeechBubbleDragInteractionLock";
import { soleSelectedBubbleId } from "../../features/speech-bubble/model/speechBubbleSelection";
import type {
  BubbleBorderWidth,
  SidebarColumnsPreference,
} from "../../features/settings/model/viewPreferences";
import type { MilestoneBandLayout } from "../../features/milestone/model/milestoneBandLayout";
import { emptyTaskSelection } from "../../features/task-edit/model/taskSelection";
import type { StickyLayout } from "../../features/row/model/stickyRows";
import type { ChartPointer } from "../../features/bar/model/chartHitTest";
import type { TaskBarAnchor } from "../../features/bar/model/chartTextMetrics";
import type { VisibleRow } from "../../features/row/model/visibleRow";
import type { ResolvedColorScheme } from "../../shared/design/resolvedColorScheme";
import type { useSchedule } from "../useSchedule";
import type { useScheduleFile } from "../useScheduleFile";
import { BulkTaskDetailPanel } from "./BulkTaskDetailPanel";
import {
  TaskDetailPanel,
  type TaskDetailPanelHandle,
} from "./TaskDetailPanel";
import { Timeline } from "./Timeline";
import type { useTimelineView } from "./useTimelineView";

type SelectMod = { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean };

type AppChartProps = {
  mainRef: RefObject<HTMLDivElement | null>;
  sidebarViewportRef: RefObject<HTMLDivElement | null>;
  beginRowDrag: (
    kind: "category" | "group" | "task",
    id: ScheduleId,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  reorderAllowed: (kind: "category" | "group" | "task", id: ScheduleId) => boolean;
  dragGhost: {
    kind: "category" | "group" | "task";
    id: ScheduleId;
    top: number;
  } | null;
  isRowHiddenByDragGhost: (row: VisibleRow) => boolean;
  onViewportLostPointerCapture: (pointerId: number) => void;
  displayStatuses: readonly StatusItem[];
  displayColors: readonly ColorItem[] | null;
  resolvedColorScheme: ResolvedColorScheme;
  showScheduleBody: boolean;
  chartVisibleRows: VisibleRow[];
  view: ReturnType<typeof useTimelineView>;
  bodyHeight: number;
  rowHeight: number;
  selectedTaskIdSet: ReadonlySet<ScheduleId>;
  hoveredTaskId: ScheduleId | null;
  diffNavigationMark: DiffNavigationMark;
  handleSelectTask: (taskId: ScheduleId, mod: SelectMod) => void;
  schedule: ReturnType<typeof useSchedule>;
  milestoneBandHeight: number;
  milestoneBandLayout: MilestoneBandLayout;
  openTaskContextMenuFromSidebar: (
    taskId: ScheduleId,
    x: number,
    y: number,
  ) => void;
  openHierarchyContextMenu: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
    x: number,
    y: number,
  ) => void;
  openMilestoneGroupContextMenu: (
    groupId: ScheduleId,
    x: number,
    y: number,
  ) => void;
  toggleMilestoneGroupGuideLines: (groupId: ScheduleId) => void;
  linkKind: ChartLinkKind | null;
  onLinkTargetClick: (taskId: ScheduleId) => void;
  openHierarchyEdit: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
  displayMemberMap: Map<MemberId, Member> | null;
  uiScale: number;
  sidebarWidth: number;
  preferredSidebarWidth: number;
  sidebarWidthMax: number | null;
  handleSidebarWidthChange: (unscaled: number) => void;
  handleSidebarWidthCommit: () => void;
  handleSidebarWidthReset: () => void;
  handleSidebarWidthNudge: (delta: number) => void;
  onWheelSidebar: (event: WheelEvent) => void;
  stickyLayout: StickyLayout;
  sidebarColumns: SidebarColumnsPreference;
  chartTopBannerHeight: number;
  bulkDiscardNotice: string | null;
  timelineAreaRef: RefObject<HTMLDivElement | null>;
  catalogMismatchAnnouncement: string | null;
  showChartTopBanners: boolean;
  chartTopBannersRef: RefObject<HTMLDivElement | null>;
  hierarchyTopBanner: "mismatch" | "levels" | null;
  catalogMismatchText: string | null;
  linkSourceId: ScheduleId | null;
  linkError: string | null;
  displayCalendar: CalendarDocument | null;
  timelineWidth: number;
  barHeight: number;
  headerHeight: number;
  onWheelBody: (e: Konva.KonvaEventObject<WheelEvent>) => void;
  onWheelHeader: (e: Konva.KonvaEventObject<WheelEvent>) => void;
  onWheelBodyDom: (evt: WheelEvent) => void;
  chartPointerRef: MutableRefObject<ChartPointer>;
  setHoveredTaskId: Dispatch<SetStateAction<ScheduleId | null>>;
  showLightningLine: boolean;
  scheduleFile: ReturnType<typeof useScheduleFile>;
  handleMoveTask: (
    taskId: ScheduleId,
    deltaDays: number,
    taskIds: readonly ScheduleId[],
  ) => void;
  handleResizeStart: (taskId: ScheduleId, groupX: number) => void;
  handleResizeEnd: (taskId: ScheduleId, groupX: number, barWidth: number) => void;
  openTaskFromChart: (task: Task) => void;
  openTaskContextMenuFromChart: (
    taskId: ScheduleId,
    x: number,
    y: number,
  ) => void;
  setChartBarDragging: Dispatch<SetStateAction<boolean>>;
  milestoneLaneHeight: number;
  milestoneDiamondSize: number;
  milestoneFontSize: number;
  openMilestoneContextMenu: (id: ScheduleId, x: number, y: number) => void;
  milestoneGuideLineIds: ReadonlySet<ScheduleId>;
  toggleMilestoneGuideLine: (id: ScheduleId) => void;
  openAddMilestoneContextMenu: (
    chartX: number,
    clientX: number,
    clientY: number,
    bandY?: number,
  ) => void;
  links: DependencyLink[];
  taskConnections: TaskConnection[];
  openLinkContextMenu: (
    fromId: ScheduleId,
    toId: ScheduleId,
    x: number,
    y: number,
    linkKind: "predecessor" | "connection",
  ) => void;
  openSpeechBubbleContextMenu: (
    bubbleId: ScheduleId,
    x: number,
    y: number,
  ) => void;
  linkPolylinesRef: MutableRefObject<readonly TimelineLinkPolyline[]>;
  commandKey: boolean;
  hoveredBubbleIdRef: MutableRefObject<ScheduleId | null>;
  setSpeechBubbleTextEditing: Dispatch<SetStateAction<boolean>>;
  setSpeechBubbleDragging: Dispatch<SetStateAction<boolean>>;
  speechBubbleDiscardInProgressRef: MutableRefObject<(() => void) | null>;
  bubbleMeasuredHeightsRef: MutableRefObject<Map<ScheduleId, number>>;
  bubbleBorderWidth: BubbleBorderWidth;
  explainOverlayLiveAnchorsRef: MutableRefObject<Map<ScheduleId, TaskBarAnchor>>;
  selectedDetailTask: Task | null;
  detailPanelRef: RefObject<TaskDetailPanelHandle | null>;
  displayMembers: Member[] | null;
  taskRefs: TaskRef[];
  selectedDetailSuccessors: ScheduleId[];
  editableFieldDefs: readonly ScheduleFieldDef[];
  addTaskConnection: (
    taskId: ScheduleId,
    otherTaskId: ScheduleId,
    label: string,
  ) => string | null;
  updateTaskConnectionLabel: (
    taskId: ScheduleId,
    otherTaskId: ScheduleId,
    label: string,
  ) => string | null;
  removeTaskConnection: (taskId: ScheduleId, otherTaskId: ScheduleId) => void;
  connectionAddDialogOpen: boolean;
  setConnectionAddDialogOpen: Dispatch<SetStateAction<boolean>>;
  setDetailPanelEditing: Dispatch<SetStateAction<boolean>>;
  bulkDetailTasks: Task[];
  handleBulkEditingChange: (editing: boolean) => void;
  bulkPanelHadFocusRef: MutableRefObject<boolean>;
  diffStrip: DiffStripView;
  diffEntries: ScheduleDiffEntry[];
  diffPanelExpanded: boolean;
  diffActiveIndex: number;
  diffRowStatus: string | null;
  expandDiffPanelFromPointer: () => void;
  expandDiffPanelFromKeyboard: () => void;
  collapseDiffPanel: () => void;
  closeDiffStrip: () => void;
  copyDiffStripText: () => void;
  diffListRef: RefObject<HTMLDivElement | null>;
  onDiffStripFocus: () => void;
  onDiffStripBlur: () => void;
  onDiffActiveIndexChange: (index: number, navigate: boolean) => void;
  diffFocusListOnMount: boolean;
  setDiffFocusListOnMount: Dispatch<SetStateAction<boolean>>;
};

export function AppChart({
  mainRef,
  sidebarViewportRef,
  beginRowDrag,
  reorderAllowed,
  dragGhost,
  isRowHiddenByDragGhost,
  onViewportLostPointerCapture,
  displayStatuses,
  displayColors,
  resolvedColorScheme,
  showScheduleBody,
  chartVisibleRows,
  view,
  bodyHeight,
  rowHeight,
  selectedTaskIdSet,
  hoveredTaskId,
  diffNavigationMark,
  handleSelectTask,
  schedule,
  milestoneBandHeight,
  milestoneBandLayout,
  openTaskContextMenuFromSidebar,
  openHierarchyContextMenu,
  openMilestoneGroupContextMenu,
  toggleMilestoneGroupGuideLines,
  linkKind,
  onLinkTargetClick,
  openHierarchyEdit,
  displayMemberMap,
  uiScale,
  sidebarWidth,
  preferredSidebarWidth,
  sidebarWidthMax,
  handleSidebarWidthChange,
  handleSidebarWidthCommit,
  handleSidebarWidthReset,
  handleSidebarWidthNudge,
  onWheelSidebar,
  stickyLayout,
  sidebarColumns,
  chartTopBannerHeight,
  bulkDiscardNotice,
  timelineAreaRef,
  catalogMismatchAnnouncement,
  showChartTopBanners,
  chartTopBannersRef,
  hierarchyTopBanner,
  catalogMismatchText,
  linkSourceId,
  linkError,
  displayCalendar,
  timelineWidth,
  barHeight,
  headerHeight,
  onWheelBody,
  onWheelHeader,
  onWheelBodyDom,
  chartPointerRef,
  setHoveredTaskId,
  showLightningLine,
  scheduleFile,
  handleMoveTask,
  handleResizeStart,
  handleResizeEnd,
  openTaskFromChart,
  openTaskContextMenuFromChart,
  setChartBarDragging,
  milestoneLaneHeight,
  milestoneDiamondSize,
  milestoneFontSize,
  openMilestoneContextMenu,
  milestoneGuideLineIds,
  toggleMilestoneGuideLine,
  openAddMilestoneContextMenu,
  links,
  taskConnections,
  openLinkContextMenu,
  openSpeechBubbleContextMenu,
  linkPolylinesRef,
  commandKey,
  hoveredBubbleIdRef,
  setSpeechBubbleTextEditing,
  setSpeechBubbleDragging,
  speechBubbleDiscardInProgressRef,
  bubbleMeasuredHeightsRef,
  bubbleBorderWidth,
  explainOverlayLiveAnchorsRef,
  selectedDetailTask,
  detailPanelRef,
  displayMembers,
  taskRefs,
  selectedDetailSuccessors,
  editableFieldDefs,
  addTaskConnection,
  updateTaskConnectionLabel,
  removeTaskConnection,
  connectionAddDialogOpen,
  setConnectionAddDialogOpen,
  setDetailPanelEditing,
  bulkDetailTasks,
  handleBulkEditingChange,
  bulkPanelHadFocusRef,
  diffStrip,
  diffEntries,
  diffPanelExpanded,
  diffActiveIndex,
  diffRowStatus,
  expandDiffPanelFromPointer,
  expandDiffPanelFromKeyboard,
  collapseDiffPanel,
  closeDiffStrip,
  copyDiffStripText,
  diffListRef,
  onDiffStripFocus,
  onDiffStripBlur,
  onDiffActiveIndexChange,
  diffFocusListOnMount,
  setDiffFocusListOnMount,
}: AppChartProps) {
  const {
    pxPerDay,
    scrollX,
    scrollY,
    tier,
    panBy,
    timelineStart: viewStart,
    totalDays: viewTotalDays,
    timelineEnd: viewTimelineEnd,
  } = view;
  return (
      <div ref={mainRef} className="main">
        <Sidebar
          viewportRef={sidebarViewportRef}
          beginRowDrag={beginRowDrag}
          reorderAllowed={reorderAllowed}
          dragGhost={dragGhost}
          isRowHiddenByDragGhost={isRowHiddenByDragGhost}
          onViewportLostPointerCapture={onViewportLostPointerCapture}
          statuses={displayStatuses}
          rowColors={displayColors}
          colorScheme={resolvedColorScheme}
          rows={showScheduleBody ? chartVisibleRows : []}
          scrollY={scrollY}
          viewportHeight={bodyHeight}
          rowHeight={rowHeight}
          selectedTaskIds={selectedTaskIdSet}
          hoveredTaskId={hoveredTaskId}
          diffMarkedSidebar={diffNavigationMark.sidebar}
          diffMarkedMilestoneGroupId={diffNavigationMark.milestoneGroupId}
          onSelectTask={handleSelectTask}
          reorderingTaskId={
            schedule.reorderPreview?.kind === "task"
              ? schedule.reorderPreview.taskId
              : null
          }
          reorderingCategoryId={
            schedule.reorderPreview?.kind === "category"
              ? schedule.reorderPreview.categoryId
              : null
          }
          reorderingGroupId={
            schedule.reorderPreview?.kind === "group"
              ? schedule.reorderPreview.groupId
              : null
          }
          reorderMarkerY={schedule.reorderInsertMarkerY}
          milestoneBandHeight={showScheduleBody ? milestoneBandHeight : 0}
          milestoneBandLayout={milestoneBandLayout}
          milestones={showScheduleBody ? schedule.milestones : []}
          onToggleCollapse={schedule.toggleCollapsed}
          onOpenTaskNote={schedule.openTaskNoteDialog}
          onTaskContextMenu={openTaskContextMenuFromSidebar}
          onHierarchyContextMenu={openHierarchyContextMenu}
          onMilestoneGroupContextMenu={openMilestoneGroupContextMenu}
          onToggleMilestoneGroupGuideLines={toggleMilestoneGroupGuideLines}
          chartLinkKind={linkKind}
          onChartLinkTargetClick={onLinkTargetClick}
          onHierarchyDoubleClick={openHierarchyEdit}
          today={schedule.today}
          memberCatalog={displayMemberMap}
          uiScale={uiScale}
          sidebarWidth={sidebarWidth}
          preferredSidebarWidth={preferredSidebarWidth}
          sidebarWidthMax={sidebarWidthMax}
          onSidebarWidthChange={handleSidebarWidthChange}
          onSidebarWidthCommit={handleSidebarWidthCommit}
          onSidebarWidthReset={handleSidebarWidthReset}
          onSidebarWidthNudge={handleSidebarWidthNudge}
          onWheelRows={onWheelSidebar}
          sticky={stickyLayout}
          sidebarColumns={sidebarColumns}
          chartTopBannerHeight={chartTopBannerHeight}
          explanationOverlay={schedule.explanationOverlay}
        />
        <div className="chart-detail">
        {bulkDiscardNotice ? (
          <p className="filter-panel-sr-only" role="status" aria-live="polite">
            {bulkDiscardNotice}
          </p>
        ) : null}
        <div
          ref={timelineAreaRef}
          className="timeline-slot"
          tabIndex={-1}
          aria-label="スケジュールチャート"
        >
          <p
            className="filter-panel-sr-only"
            aria-live="polite"
            aria-atomic="true"
          >
            {catalogMismatchAnnouncement ?? ""}
          </p>
          {showChartTopBanners ? (
            <div ref={chartTopBannersRef} className="chart-top-banners">
              {hierarchyTopBanner === "mismatch" ? (
                <div className="hierarchy-banner hierarchy-banner-mismatch" role="status">
                  <div>{HIERARCHY_MISMATCH_MESSAGE}</div>
                </div>
              ) : hierarchyTopBanner === "levels" ? (
                <div className="hierarchy-banner" role="status">
                  <div>{schedule.hierarchyLevelBanner}</div>
                </div>
              ) : null}
              {catalogMismatchText ? (
                <div className="catalog-mismatch-banner">
                  <div>{catalogMismatchText}</div>
                </div>
              ) : null}
              {linkSourceId != null ? (
                <div className="link-banner" role="status">
                  <div>
                    {linkKind === "connection"
                      ? "次にクリックしたタスクと繋がりを足します。Esc で中止"
                      : "次にクリックしたタスクを後続にします。Esc で中止"}
                  </div>
                  {linkError ? (
                    <div className="hint-error">{linkError}</div>
                  ) : null}
                </div>
              ) : null}
              {schedule.explanationSessionActive ? (
                <div className="explanation-banner" role="status">
                  <div className="explanation-banner-text">
                    <div style={{ userSelect: "none" }}>説明を表示しています</div>
                    {schedule.explanationOverlay?.summary?.trim() ? (
                      <div
                        className="explanation-banner-summary"
                        data-explanation-overlay=""
                        style={{ userSelect: "none" }}
                      >
                        {schedule.explanationOverlay.summary}
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="explanation-banner-dismiss"
                    onClick={() => {
                      schedule.clearExplanationView();
                      timelineAreaRef.current?.focus();
                    }}
                  >
                    説明を消す
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
          <Timeline
            view={{
              statuses: displayStatuses,
              rowColors: displayColors,
              visibleRows: showScheduleBody ? chartVisibleRows : [],
              width: Math.max(200, timelineWidth),
              rowHeight,
              barHeight,
              headerHeight,
              bodyHeight,
              pxPerDay,
              scrollX,
              scrollY,
              tier,
              timelineStart: viewStart,
              timelineEnd: viewTimelineEnd,
              totalDays: viewTotalDays,
              dateToX: view.dateToX,
              xToDate: view.xToDate,
              onWheelBody,
              onWheelHeader,
              onPan: panBy,
              today: schedule.today,
              memberCatalog: displayMemberMap,
              calendar: displayCalendar,
              colorScheme: resolvedColorScheme,
              onChartPointer: (pointer) => {
                chartPointerRef.current = pointer;
                if (!isSpeechBubbleDragInteractionLocked()) {
                  setHoveredTaskId(pointer.hoverTaskId);
                }
              },
              sticky: stickyLayout,
              showLightningLine,
              uiScale,
              sidebarWidth,
              onWheelBodyDom,
            }}
            selection={{
              selectedTaskIds: selectedTaskIdSet,
              selectedTaskId: schedule.selectedTaskId,
              onSelectTask: handleSelectTask,
              onClearSelection: schedule.clearSelection,
              canEditDocument: scheduleFile.startupSettled,
            }}
            bars={{
              onMoveTask: handleMoveTask,
              onResizeStart: handleResizeStart,
              onResizeEnd: handleResizeEnd,
              onOpenEdit: openTaskFromChart,
              onTaskContextMenu: openTaskContextMenuFromChart,
              onBarDragActiveChange: setChartBarDragging,
            }}
            milestone={{
              milestones: showScheduleBody
                ? schedule.milestonesForBandLayout
                : [],
              milestoneBandLayout,
              milestoneBandHeight: showScheduleBody ? milestoneBandHeight : 0,
              milestoneLaneHeight,
              milestoneDiamondSize,
              milestoneFontSize,
              onMoveMilestone: schedule.moveMilestoneByDays,
              onOpenMilestone: schedule.openMilestoneEdit,
              onMilestoneContextMenu: openMilestoneContextMenu,
              milestoneGuideLineIds,
              onToggleMilestoneGuideLine: toggleMilestoneGuideLine,
              diffMarkedMilestoneId: diffNavigationMark.chartMilestoneId,
              diffMarkStrokeWidth: Math.max(2, Math.round(3 * uiScale)),
              onAddMilestoneContextMenu: openAddMilestoneContextMenu,
            }}
            links={{
              links,
              connections: taskConnections,
              linkSourceId,
              chartLinkKind: linkKind,
              onLinkTargetClick,
              onLinkContextMenu: openLinkContextMenu,
              linkPolylinesRef,
            }}
            speechBubbles={{
              bubbles: schedule.bubbles,
              onCommitSpeechBubbleText: schedule.commitSpeechBubbleText,
              onCommitSpeechBubbleMove: schedule.commitSpeechBubbleMove,
              onCommitSpeechBubbleRetarget: schedule.commitSpeechBubbleRetarget,
              onCommitSpeechBubbleWidth: schedule.commitSpeechBubbleWidth,
              onDeleteSpeechBubble: schedule.deleteSpeechBubble,
              onSpeechBubbleContextMenu: openSpeechBubbleContextMenu,
              speechBubbleAutoEditId: schedule.speechBubbleAutoEditId,
              onSpeechBubbleAutoEditConsumed: schedule.clearSpeechBubbleAutoEdit,
              selectedBubbleId: soleSelectedBubbleId(schedule.selectedBubbleIds),
              selectedBubbleIds: schedule.selectedBubbleIds,
              selectedTaskIdsForBubbles: schedule.selectedTaskIds,
              setSelectedBubbleIds: schedule.setSelectedBubbleIds,
              clearTaskSelection: schedule.clearSelection,
              restoreTaskSelection: (ids) => {
                schedule.setTaskSelection(
                  ids.length === 0
                    ? emptyTaskSelection()
                    : {
                        ids: [...ids],
                        anchorId: ids[ids.length - 1]!,
                        activeId: ids[ids.length - 1]!,
                      },
                );
              },
              commandKey,
              onSelectedBubbleIdChange: schedule.setSelectedBubbleId,
              speechBubbleRequestEditId: schedule.speechBubbleRequestEditId,
              onSpeechBubbleRequestEditConsumed:
                schedule.clearSpeechBubbleRequestEdit,
              speechBubbleEditingId: schedule.speechBubbleEditingId,
              onSpeechBubbleEditingIdChange: schedule.setSpeechBubbleEditingId,
              hoveredBubbleIdRef,
              onSpeechBubbleTextEditingChange: setSpeechBubbleTextEditing,
              onSpeechBubbleDraggingChange: setSpeechBubbleDragging,
              speechBubbleDiscardInProgressRef,
              skipBubbleAutoSelectIdsRef: schedule.skipBubbleAutoSelectIdsRef,
              bubbleMeasuredHeightsRef,
              collapsedBubbleIds: schedule.displayedCollapsedBubbleIdSet,
              onToggleSpeechBubbleCollapsed: schedule.toggleSpeechBubbleCollapsed,
              bubblesHidden: schedule.bubblesHidden,
              bubbleBorderWidth,
            }}
            explain={{
              explanationOverlay: schedule.explanationOverlay,
              explainOverlayCategories: schedule.categories,
              explainOverlayOutline: schedule.outline,
              explainOverlayLiveAnchorsRef,
            }}
          />
        </div>
        {selectedDetailTask ? (
          <TaskDetailPanel
            statuses={displayStatuses}
            colors={displayColors}
            colorScheme={resolvedColorScheme}
            key={`${selectedDetailTask.id}:${schedule.diskEpoch}`}
            panelRef={detailPanelRef}
            task={selectedDetailTask}
            members={displayMembers ?? []}
            memberCatalog={displayMemberMap}
            tasks={taskRefs}
            milestones={schedule.milestones}
            successorIds={selectedDetailSuccessors}
            onPatch={(patch) =>
              schedule.applyTaskPatch(selectedDetailTask.id, patch)
            }
            documentTags={schedule.scheduleTags}
            onAddTag={(tag) => schedule.appendTaskTag(selectedDetailTask.id, tag)}
            onRemoveTag={(tag) => schedule.dropTaskTag(selectedDetailTask.id, tag)}
            onUpdateTodos={(items) =>
              schedule.setTaskTodos(selectedDetailTask.id, items)
            }
            scheduleFields={editableFieldDefs}
            onSetTaskField={(fieldKey, raw) =>
              schedule.setTaskFieldValue(selectedDetailTask.id, fieldKey, raw)
            }
            onEditingChange={setDetailPanelEditing}
            connections={connectionsForTask(
              schedule.connections,
              selectedDetailTask.id,
            )}
            onAddConnection={(otherTaskId, label) =>
              addTaskConnection(selectedDetailTask.id, otherTaskId, label)
            }
            onUpdateConnectionLabel={(otherTaskId, label) =>
              updateTaskConnectionLabel(
                selectedDetailTask.id,
                otherTaskId,
                label,
              )
            }
            onRemoveConnection={(otherTaskId) =>
              removeTaskConnection(selectedDetailTask.id, otherTaskId)
            }
            connectionAddDialogOpen={connectionAddDialogOpen}
            onConnectionAddDialogOpenChange={setConnectionAddDialogOpen}
          />
        ) : bulkDetailTasks.length > 1 ? (
          <BulkTaskDetailPanel
            statuses={displayStatuses}
            colors={displayColors}
            colorScheme={resolvedColorScheme}
            key={`bulk:${schedule.selectedTaskIds.join(",")}:${schedule.diskEpoch}`}
            tasks={bulkDetailTasks}
            selectedIds={schedule.selectedTaskIds}
            members={displayMembers ?? []}
            memberCatalog={displayMemberMap}
            taskRefs={taskRefs}
            milestones={schedule.milestones}
            documentTags={schedule.scheduleTags}
            onApply={schedule.applyBulkTaskDraft}
            onEditingChange={handleBulkEditingChange}
            onPanelFocus={() => {
              bulkPanelHadFocusRef.current = true;
            }}
          />
        ) : null}
        {diffStrip.visible ? (
          <DiffStrip
            view={diffStrip}
            entries={diffEntries}
            expanded={diffPanelExpanded || diffStrip.kind === "empty"}
            activeIndex={diffActiveIndex}
            rowStatus={diffRowStatus}
            onExpandFromPointer={expandDiffPanelFromPointer}
            onExpandFromKeyboard={expandDiffPanelFromKeyboard}
            onCollapse={collapseDiffPanel}
            onClose={closeDiffStrip}
            onCopy={() => void copyDiffStripText()}
            copyDisabled={scheduleFile.fileBusy}
            listRef={diffListRef}
            onFocus={onDiffStripFocus}
            onBlur={onDiffStripBlur}
            onActiveIndexChange={onDiffActiveIndexChange}
            focusListOnMount={diffFocusListOnMount}
            onFocusListDone={() => setDiffFocusListOnMount(false)}
            rowHeight={rowHeight}
          />
        ) : null}
        </div>
      </div>
  );
}
