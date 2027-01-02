import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import type Konva from "konva";
import { parseDate } from "../../shared/date/dates";
import {
  hitTaskResizeEdge,
  type ChartPointer,
} from "../../features/bar/model/chartHitTest";
import type { DependencyLink } from "../../features/dependency-line/model/dependencyGraph";
import { useTimelinePointer } from "./useTimelinePointer";
import { useTimelineChartPan } from "./useTimelineChartPan";
import { useTimelineDragDates } from "../../features/bar/hooks/useTimelineDragDates";
import { useTimelineLinkGesture } from "../../features/dependency-line/hooks/useTimelineLinkGesture";
import { useTimelineSpacePanArm } from "./useTimelineSpacePanArm";
import { useTimelineMilestoneHover } from "../../features/milestone/hooks/useTimelineMilestoneHover";
import type { StatusItem } from "../../core/catalog/statusCatalog";
import type { ColorItem } from "../../core/catalog/colorCatalog";
import { visibleDayIndexRange } from "../../shared/chart-space/model/chartScrollMap";
import { filterTimelineBodyGuideLineMilestones } from "../../features/milestone/model/timelineBodyGuideMilestones";
import { buildTimelineLightningPolyline } from "../../features/lightning-line/model/lightningPolyline";
import { timelineDragDateChipMetrics } from "../../features/bar/model/timelineDragDateChipMetrics";
import { LAYOUT_HEADER_HEIGHT } from "../../features/settings/model/layoutSizes";
import type { Member, MemberId } from "../../core/catalog/memberTypes";
import type { StickyLayout } from "../../features/row/model/stickyRows";
import type {
  Category,
  Milestone,
  OutlineRoot,
  ScheduleId,
  Task,
  TaskConnection,
} from "../../core/schedule/types";
import type { VisibleRow } from "../../features/row/model/visibleRow";
import type { CalendarDocument } from "../../core/catalog/calendarTypes";
import { paletteFor, type ResolvedColorScheme } from "../../shared/design/palette";
import { MilestoneBand } from "../../features/milestone/components/MilestoneBand";
import { buildTimelineChartHeaderContent } from "./timeline/TimelineChartHeaderContent";
import { TimelineHeaderPanel } from "./timeline/TimelineHeaderPanel";
import { buildTimelineBodyBackgroundContent } from "./timeline/TimelineBodyBackground";
import { buildTimelineBodyColumnNodes } from "./timeline/TimelineBodyGrid";
import { buildTimelineStickyParentRowContent } from "../../features/row/components/TimelineStickyParentRows";
import { TimelineSummaryBar } from "../../features/summary-bar/components/TimelineSummaryBar";
import { TimelineChartBodyStage } from "./timeline/TimelineChartBodyStage";
import { useTimelineExplanationLayers } from "../../features/explain/hooks/useTimelineExplanationLayers";
import { buildTimelineMilestoneBandExplanationProps } from "../../features/explain/model/timelineExplanationBandProps";
import type { ExplanationOverlayState } from "../../features/explain/model/explainOverlay";
import { isExplanationTrialVisibleRow } from "../../features/explain/model/explainOverlayPatterns";
import { visibleRowRetargetCandidates } from "../../features/speech-bubble/model/bubbleLayout";
import {
  buildChartBubbleRetargetContext,
  chartBarRetargetCandidates,
  type BubbleSnapAnchor,
} from "../../features/speech-bubble/model/chartBubbleRetarget";
import { chartBarBubbleLayoutEnvFromTimeline } from "../../features/speech-bubble/model/chartBarBubbleLayout";
import { SidebarChartBarRetargetOverlay } from "../../features/speech-bubble/components/SidebarChartBarRetargetOverlay";
import { TimelineBodyExplanationBalloons } from "../../features/explain/components/TimelineBodyExplanationLayers";
import { TimelineMilestoneExplanationBalloons } from "../../features/explain/components/TimelineMilestoneExplanationBalloons";
import { ExplanationKonvaVeilLayer } from "../../features/explain/components/ExplanationKonvaVeil";
import {
  applyDragPreviewsToTimelineAnchors,
  buildTimelineTaskAnchors,
} from "../../features/bar/model/timelineLiveAnchors";
import { buildTimelineLinkPolylines } from "../../features/dependency-line/model/timelineLinkPolylines";
import { buildTimelineLinkPreviewPoints } from "../../features/dependency-line/model/timelineLinkPreviewPoints";
import { prepareTimelineConnectionArcs } from "../../features/dependency-line/model/timelinePreparedConnectionArcs";
import {
  MilestoneHoverOverlay,
} from "../../features/milestone/components/MilestoneHoverOverlay";
import { MilestoneDateChipOverlay } from "../../features/milestone/components/MilestoneDateChipOverlay";
import {
  resolveMilestoneDateChipDrag,
} from "../../features/milestone/model/milestoneDateChip";
import type { MilestoneDateDragPreviewState } from "../../features/milestone/components/MilestoneBand";
import { ChartBarBubbles } from "../../features/speech-bubble/components/ChartBarBubbles";
import { ChartLinkBubbles } from "../../features/speech-bubble/components/ChartLinkBubbles";
import { ChartMilestoneBubbles } from "../../features/speech-bubble/components/ChartMilestoneBubbles";
import { SidebarBubbles } from "../../features/speech-bubble/components/SidebarBubbles";
import type { BubbleBorderWidth } from "../../features/settings/model/viewPreferences";
import type { SpeechBubble } from "../../core/schedule/types";
import {
  createChartSpace,
  type ChartStageRects,
} from "../../shared/chart-space/model/chartDateScale";
import { ChartSpaceProvider } from "../../shared/chart-space/components/ChartSpaceProvider";

type TimelineViewProps = {
  visibleRows: VisibleRow[];
  width: number;
  rowHeight: number;
  barHeight: number;
  headerHeight: number;
  bodyHeight: number;
  pxPerDay: number;
  scrollX: number;
  scrollY: number;
  tier: "day" | "week" | "month";
  timelineStart: Date;
  timelineEnd: Date;
  totalDays: number;
  dateToX: (d: Date) => number;
  xToDate: (x: number) => Date;
  today: string;
  statuses: readonly StatusItem[];
  memberCatalog: Map<MemberId, Member> | null;
  calendar: CalendarDocument | null;
  colorScheme: ResolvedColorScheme;
  rowColors: readonly ColorItem[] | null;
  sticky: StickyLayout;
  showLightningLine?: boolean;
  uiScale?: number;
  sidebarWidth: number;
  onWheelBody: (e: Konva.KonvaEventObject<WheelEvent>) => void;
  onWheelHeader: (e: Konva.KonvaEventObject<WheelEvent>) => void;
  onPan: (dx: number, dy: number) => void;
  onWheelBodyDom: (evt: WheelEvent) => void;
  onChartPointer: (pointer: ChartPointer) => void;
};

type TimelineSelectionProps = {
  selectedTaskIds: ReadonlySet<ScheduleId>;
  selectedTaskId: ScheduleId | null;
  onSelectTask: (
    id: ScheduleId,
    mod: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
  ) => void;
  onClearSelection: () => void;
  canEditDocument: boolean;
};

type TimelineBarProps = {
  onMoveTask: (
    taskId: ScheduleId,
    deltaDays: number,
    taskIds: readonly ScheduleId[],
  ) => void;
  onResizeStart: (taskId: ScheduleId, groupX: number) => void;
  onResizeEnd: (taskId: ScheduleId, groupX: number, barWidth: number) => void;
  onOpenEdit: (task: Task) => void;
  onTaskContextMenu: (taskId: ScheduleId, x: number, y: number) => void;
  onBarDragActiveChange?: (active: boolean) => void;
};

type TimelineMilestoneProps = {
  milestones: Milestone[];
  milestoneBandLayout: import("../../features/milestone/model/milestoneBandLayout").MilestoneBandLayout;
  milestoneBandHeight: number;
  milestoneLaneHeight: number;
  milestoneDiamondSize: number;
  milestoneFontSize: number;
  onMoveMilestone: (id: ScheduleId, deltaDays: number) => void;
  onOpenMilestone: (id: ScheduleId) => void;
  onMilestoneContextMenu: (id: ScheduleId, x: number, y: number) => void;
  milestoneGuideLineIds: ReadonlySet<ScheduleId>;
  onToggleMilestoneGuideLine: (id: ScheduleId) => void;
  diffMarkedMilestoneId?: ScheduleId | null;
  diffMarkStrokeWidth?: number;
  onAddMilestoneContextMenu: (
    chartX: number,
    clientX: number,
    clientY: number,
    bandY?: number,
  ) => void;
};

type TimelineLinkProps = {
  links: DependencyLink[];
  connections: TaskConnection[];
  linkSourceId: ScheduleId | null;
  chartLinkKind: import("../../features/dependency-line/model/chartLinkMode").ChartLinkKind | null;
  onLinkTargetClick: (taskId: ScheduleId) => void;
  onLinkContextMenu: (
    fromId: ScheduleId,
    toId: ScheduleId,
    x: number,
    y: number,
    linkKind: "predecessor" | "connection",
  ) => void;
  linkPolylinesRef?: MutableRefObject<
    readonly import("../../features/dependency-line/model/timelineLinkPolylines").TimelineLinkPolyline[]
  >;
};

type TimelineSpeechBubbleProps = {
  bubbles?: readonly SpeechBubble[];
  onCommitSpeechBubbleText: (bubbleId: ScheduleId, text: string) => void;
  onCommitSpeechBubbleMove: (
    bubbleId: ScheduleId,
    dx: number,
    dy: number,
    touchOrder: boolean,
  ) => void;
  onCommitSpeechBubbleRetarget: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: import("../../core/schedule/types").BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onCommitSpeechBubbleWidth: (
    bubbleId: ScheduleId,
    width: number,
    dx?: number,
  ) => void;
  onDeleteSpeechBubble: (bubbleId: ScheduleId) => void;
  onSpeechBubbleContextMenu: (
    bubbleId: ScheduleId,
    x: number,
    y: number,
  ) => void;
  speechBubbleAutoEditId?: ScheduleId | null;
  onSpeechBubbleAutoEditConsumed?: () => void;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIdsForBubbles?: readonly ScheduleId[];
  setSelectedBubbleIds?: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection?: () => void;
  restoreTaskSelection?: (ids: readonly ScheduleId[]) => void;
  commandKey?: boolean;
  onSelectedBubbleIdChange: (bubbleId: ScheduleId | null) => void;
  speechBubbleRequestEditId?: ScheduleId | null;
  onSpeechBubbleRequestEditConsumed?: () => void;
  speechBubbleEditingId?: ScheduleId | null;
  onSpeechBubbleEditingIdChange?: (bubbleId: ScheduleId | null) => void;
  hoveredBubbleIdRef?: React.MutableRefObject<ScheduleId | null>;
  onSpeechBubbleTextEditingChange?: (editing: boolean) => void;
  onSpeechBubbleDraggingChange?: (dragging: boolean) => void;
  speechBubbleDiscardInProgressRef?: MutableRefObject<(() => void) | null>;
  skipBubbleAutoSelectIdsRef?: MutableRefObject<ReadonlySet<ScheduleId>>;
  bubbleMeasuredHeightsRef?: MutableRefObject<
    ReadonlyMap<ScheduleId, number>
  >;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  bubblesHidden?: boolean;
  bubbleBorderWidth?: BubbleBorderWidth;
};

type TimelineExplainProps = {
  explanationOverlay?: ExplanationOverlayState | null;
  explainOverlayCategories?: Category[];
  explainOverlayOutline?: OutlineRoot;
  explainOverlayLiveAnchorsRef?: React.MutableRefObject<
    Map<ScheduleId, import("../../features/bar/model/chartTextMetrics").TaskBarAnchor>
  >;
};

type TimelineProps = {
  view: TimelineViewProps;
  selection: TimelineSelectionProps;
  bars: TimelineBarProps;
  milestone: TimelineMilestoneProps;
  links: TimelineLinkProps;
  speechBubbles: TimelineSpeechBubbleProps;
  explain: TimelineExplainProps;
};

export function Timeline({
  view,
  selection,
  bars,
  milestone,
  links: linkProps,
  speechBubbles,
  explain,
}: TimelineProps) {
  const {
    visibleRows,
    width,
    rowHeight,
    barHeight,
    headerHeight,
    bodyHeight,
    pxPerDay,
    scrollX,
    scrollY,
    tier,
    timelineStart,
    timelineEnd,
    totalDays,
    dateToX,
    xToDate,
    today,
    statuses,
    memberCatalog,
    calendar,
    colorScheme,
    rowColors,
    sticky,
    showLightningLine = true,
    uiScale = 1,
    sidebarWidth,
    onWheelBody,
    onWheelHeader,
    onPan,
    onWheelBodyDom,
    onChartPointer,
  } = view;
  const {
    selectedTaskIds,
    selectedTaskId,
    onSelectTask,
    onClearSelection,
    canEditDocument,
  } = selection;
  const {
    onMoveTask,
    onResizeStart,
    onResizeEnd,
    onOpenEdit,
    onTaskContextMenu,
    onBarDragActiveChange,
  } = bars;
  const {
    milestones,
    milestoneBandLayout,
    milestoneBandHeight,
    milestoneLaneHeight,
    milestoneDiamondSize,
    milestoneFontSize,
    onMoveMilestone,
    onOpenMilestone,
    onMilestoneContextMenu,
    milestoneGuideLineIds,
    onToggleMilestoneGuideLine,
    diffMarkedMilestoneId = null,
    diffMarkStrokeWidth = 3,
    onAddMilestoneContextMenu,
  } = milestone;
  const {
    links,
    connections,
    linkSourceId,
    chartLinkKind,
    onLinkTargetClick,
    onLinkContextMenu,
    linkPolylinesRef,
  } = linkProps;
  const {
    bubbles,
    onCommitSpeechBubbleText,
    onCommitSpeechBubbleMove,
    onCommitSpeechBubbleRetarget,
    onCommitSpeechBubbleWidth,
    onDeleteSpeechBubble,
    onSpeechBubbleContextMenu,
    speechBubbleAutoEditId = null,
    onSpeechBubbleAutoEditConsumed,
    selectedBubbleId,
    selectedBubbleIds: selectedBubbleIdsProp,
    selectedTaskIdsForBubbles = [],
    setSelectedBubbleIds,
    clearTaskSelection,
    restoreTaskSelection,
    commandKey = false,
    onSelectedBubbleIdChange,
    speechBubbleRequestEditId = null,
    onSpeechBubbleRequestEditConsumed,
    speechBubbleEditingId = null,
    onSpeechBubbleEditingIdChange,
    hoveredBubbleIdRef,
    onSpeechBubbleTextEditingChange,
    onSpeechBubbleDraggingChange,
    speechBubbleDiscardInProgressRef,
    skipBubbleAutoSelectIdsRef,
    bubbleMeasuredHeightsRef,
    collapsedBubbleIds = new Set(),
    onToggleSpeechBubbleCollapsed,
    bubblesHidden = false,
    bubbleBorderWidth = "standard",
  } = speechBubbles;
  const {
    explanationOverlay = null,
    explainOverlayCategories = [],
    explainOverlayOutline,
    explainOverlayLiveAnchorsRef,
  } = explain;
  const linkMode = linkSourceId != null;
  const selectedBubbleIds = useMemo(
    () =>
      selectedBubbleIdsProp ??
      (selectedBubbleId != null ? [selectedBubbleId] : []),
    [selectedBubbleId, selectedBubbleIdsProp],
  );
  const chart = useMemo(
    () => paletteFor(colorScheme).chart,
    [colorScheme],
  );
  const cssPalette = useMemo(
    () => paletteFor(colorScheme).css,
    [colorScheme],
  );
  const todayDate = useMemo(() => parseDate(today), [today]);
  const { dateFontSize, datePadX, datePadY, dateGap } = useMemo(
    () => timelineDragDateChipMetrics(headerHeight),
    [headerHeight],
  );
  const scale = headerHeight / LAYOUT_HEADER_HEIGHT;
  const chartStageRectsRef = useRef<ChartStageRects>({});
  const chartSpace = useMemo(
    () =>
      createChartSpace({
        origin: timelineStart,
        pxPerDay,
        scrollX,
        scrollY,
        uiScale,
        milestoneBandHeight,
        stageRects: chartStageRectsRef.current,
      }),
    [timelineStart, pxPerDay, scrollX, scrollY, uiScale, milestoneBandHeight],
  );
  const {
    dragPreviews,
    registerDragCancel,
    onDragGeometry,
    dragPreviewOverrides,
    dragObstacles,
  } = useTimelineDragDates({
    visibleRows,
    selectedTaskIds,
    timelineStart,
    xToDate,
    pxPerDay,
    dateToX,
    scrollY,
    rowHeight,
    barHeight,
    bodyHeight,
    onBarDragActiveChange,
  });
  const { milestoneHover, milestoneDateChipHover, onHoverMilestone } =
    useTimelineMilestoneHover({
      milestoneBandLayout,
      milestoneLaneHeight,
      milestoneDiamondSize,
      milestoneFontSize,
      dateToViewportX: chartSpace.dateToViewportX,
    });
  const [milestoneDateDragPreview, setMilestoneDateDragPreview] =
    useState<MilestoneDateDragPreviewState | null>(null);

  useEffect(() => {
    if (linkMode) {
      onHoverMilestone(null);
    }
  }, [linkMode, onHoverMilestone]);

  const milestoneDateChipDrag = useMemo(
    () =>
      milestoneDateDragPreview == null
        ? null
        : resolveMilestoneDateChipDrag({
            originalDateIso: milestoneDateDragPreview.originalDateIso,
            startViewportX: milestoneDateDragPreview.startViewportX,
            currentViewportX: milestoneDateDragPreview.currentViewportX,
            milestoneId: milestoneDateDragPreview.id,
            viewportXToDate: chartSpace.viewportXToDate,
            milestoneBandLayout,
            milestoneLaneHeight,
            milestoneDiamondSize,
          }),
    [
      chartSpace.viewportXToDate,
      milestoneBandLayout,
      milestoneDateDragPreview,
      milestoneDiamondSize,
      milestoneLaneHeight,
    ],
  );

  const milestoneDateChipForOverlay = useMemo(() => {
    if (linkMode) return null;
    if (milestoneDateChipDrag != null) return milestoneDateChipDrag;
    if (milestoneDateDragPreview != null) return null;
    return milestoneDateChipHover;
  }, [
    linkMode,
    milestoneDateChipDrag,
    milestoneDateChipHover,
    milestoneDateDragPreview,
  ]);

  const milestoneHoverForOverlay =
    linkMode || milestoneDateDragPreview != null ? null : milestoneHover;

  const bodyGuideLineMilestones = useMemo(
    () =>
      filterTimelineBodyGuideLineMilestones({
        milestones,
        milestoneGuideLineIds,
        milestoneCenterYById: milestoneBandLayout.centerYById,
      }),
    [milestones, milestoneBandLayout.centerYById, milestoneGuideLineIds],
  );

  const spacePanArmed = useTimelineSpacePanArm();
  const dayRange = useMemo(
    () => visibleDayIndexRange(scrollX, pxPerDay, width, totalDays),
    [pxPerDay, scrollX, totalDays, width],
  );

  const headerContent = useMemo(
    () =>
      buildTimelineChartHeaderContent({
        width,
        headerHeight,
        scale,
        tier,
        timelineStart,
        timelineEnd,
        totalDays,
        scrollX,
        pxPerDay,
        dayStart: dayRange.start,
        dayEnd: dayRange.end,
        dateToX,
        today,
        calendar,
        chart,
        accentColor: cssPalette.accent,
      }),
    [
      calendar,
      cssPalette.accent,
      dateToX,
      dayRange.end,
      dayRange.start,
      headerHeight,
      pxPerDay,
      scale,
      scrollX,
      today,
      totalDays,
      tier,
      timelineEnd,
      timelineStart,
      width,
      chart,
    ],
  );

  const stickyHidden = useMemo(
    () => new Set(sticky.hiddenIndexes),
    [sticky.hiddenIndexes],
  );

  const bgContent = useMemo(
    () =>
      buildTimelineBodyBackgroundContent({
        visibleRows,
        stickyHidden,
        scrollY,
        rowHeight,
        bodyHeight,
        width,
        tier,
        timelineStart,
        timelineEnd,
        totalDays,
        dayStart: dayRange.start,
        dayEnd: dayRange.end,
        dateToX,
        pxPerDay,
        calendar,
        chart,
        rowColors,
        colorScheme,
      }),
    [
      bodyHeight,
      calendar,
      colorScheme,
      dateToX,
      dayRange.end,
      dayRange.start,
      pxPerDay,
      rowHeight,
      rowColors,
      scrollY,
      stickyHidden,
      tier,
      timelineEnd,
      timelineStart,
      totalDays,
      visibleRows,
      width,
      chart,
    ],
  );

  const stickyContent = useMemo(
    () =>
      buildTimelineStickyParentRowContent({
        sticky,
        visibleRows,
        width,
        bodyHeight,
        rowHeight,
        barHeight,
        tier,
        timelineStart,
        timelineEnd,
        totalDays,
        dayStart: dayRange.start,
        dayEnd: dayRange.end,
        dateToX,
        pxPerDay,
        calendar,
        chart,
        SummaryBar: TimelineSummaryBar,
        buildBodyColumnNodes: buildTimelineBodyColumnNodes,
      }),
    [
      barHeight,
      bodyHeight,
      calendar,
      chart,
      dateToX,
      dayRange.end,
      dayRange.start,
      pxPerDay,
      rowHeight,
      sticky,
      tier,
      timelineEnd,
      timelineStart,
      totalDays,
      visibleRows,
      width,
    ],
  );

  const lightningPoints = useMemo(
    () =>
      buildTimelineLightningPolyline({
        visibleRows,
        scrollY,
        rowHeight,
        bodyHeight,
        today,
        todayDate,
        statuses,
        dateToX,
      }),
    [bodyHeight, dateToX, rowHeight, scrollY, statuses, today, todayDate, visibleRows],
  );

  const soleSelectedId =
    selectedTaskIds.size === 1 ? selectedTaskIds.values().next().value : null;
  const selectedRow = visibleRows.find(
    (r) => r.type === "task" && r.task.id === soleSelectedId,
  );
  const multiSelectedRows = visibleRows.filter(
    (r) => r.type === "task" && selectedTaskIds.has(r.task.id),
  );

  const taskAnchors = useMemo(
    () =>
      buildTimelineTaskAnchors({
        visibleRows,
        scrollY,
        rowHeight,
        barHeight,
        pxPerDay,
        dateToX,
        skipRow: isExplanationTrialVisibleRow,
      }),
    [barHeight, dateToX, pxPerDay, rowHeight, scrollY, visibleRows],
  );

  const liveAnchors = useMemo(
    () =>
      applyDragPreviewsToTimelineAnchors({
        taskAnchors,
        dragPreviews,
        visibleRows,
        scrollY,
        rowHeight,
        barHeight,
        pxPerDay,
        dateToX,
      }),
    [
      barHeight,
      dateToX,
      dragPreviews,
      pxPerDay,
      rowHeight,
      scrollY,
      taskAnchors,
      visibleRows,
    ],
  );

  const [bubbleMeasuredHeights, setBubbleMeasuredHeights] = useState<
    ReadonlyMap<ScheduleId, number>
  >(() => new Map());

  const onBubbleHeightMeasured = useCallback(
    (id: ScheduleId, height: number) => {
      setBubbleMeasuredHeights((prev) => {
        if (prev.get(id) === height) return prev;
        const next = new Map(prev);
        next.set(id, height);
        if (bubbleMeasuredHeightsRef) {
          bubbleMeasuredHeightsRef.current = next;
        }
        return next;
      });
    },
    [bubbleMeasuredHeightsRef],
  );

  const {
    explanationActive,
    explanationOverlayGeometry,
    explanationTrialMilestones,
    milestoneIdsWithTrialMove,
    explanationTrialBars,
    explanationTrialPredecessorArcs,
  } = useTimelineExplanationLayers({
    explanationOverlay,
    explainOverlayCategories,
    explainOverlayOutline,
    explainOverlayLiveAnchorsRef,
    visibleRows,
    dateToX,
    pxPerDay,
    scrollY,
    rowHeight,
    barHeight,
    bodyHeight,
    headerHeight,
    width,
    liveAnchors,
    milestones,
    milestoneBandLayout,
    milestoneDiamondSize,
    tier,
    memberCatalog,
    uiScale,
    bubbles,
    sidebarWidth,
    sticky,
    bubbleMeasuredHeights,
    collapsedBubbleIds,
    bubblesHidden,
  });


  const resizeHitAt = useCallback(
    (pos: { x: number; y: number }) =>
      hitTaskResizeEdge(pos, liveAnchors, barHeight),
    [barHeight, liveAnchors],
  );

  const preparedConnectionArcs = useMemo(
    () =>
      prepareTimelineConnectionArcs({
        connections,
        visibleRows,
        scrollY,
        rowHeight,
        barHeight,
        bodyHeight,
        dateToX,
        pxPerDay,
        liveAnchors,
      }),
    [
      barHeight,
      bodyHeight,
      connections,
      dateToX,
      liveAnchors,
      pxPerDay,
      rowHeight,
      scrollY,
      visibleRows,
    ],
  );

  const linkPolylines = useMemo(
    () =>
      buildTimelineLinkPolylines({
        links,
        preparedConnectionArcs,
        liveAnchors,
        visibleRows,
        dragPreviewOverrides,
        barHeight,
      }),
    [
      barHeight,
      dragPreviewOverrides,
      links,
      liveAnchors,
      preparedConnectionArcs,
      visibleRows,
    ],
  );

  useLayoutEffect(() => {
    if (linkPolylinesRef) {
      linkPolylinesRef.current = linkPolylines;
    }
  }, [linkPolylines, linkPolylinesRef]);

  const bandMilestones = useMemo(
    () => milestoneBandLayout.blocks.flatMap((block) => block.milestones),
    [milestoneBandLayout],
  );

  const [sidebarChartBarRetarget, setSidebarChartBarRetarget] = useState<{
    active: boolean;
    highlight: BubbleSnapAnchor | null;
  }>({ active: false, highlight: null });

  const onSidebarChartBarRetargetChange = useCallback(
    (state: {
      active: boolean;
      highlight: BubbleSnapAnchor | null;
    }) => {
      setSidebarChartBarRetarget(state);
    },
    [],
  );

  const rowRetargetCandidates = useMemo(
    () =>
      visibleRowRetargetCandidates({
        rows: visibleRows,
        scrollY,
        viewportHeight: bodyHeight,
        rowHeight,
        hiddenIndexes: sticky.hiddenIndexes,
        stickyDraws: sticky.draws,
        sidebarWidth,
        scale: uiScale ?? 1,
      }),
    [
      bodyHeight,
      rowHeight,
      scrollY,
      sidebarWidth,
      sticky.draws,
      sticky.hiddenIndexes,
      uiScale,
      visibleRows,
    ],
  );

  const sidebarChartBarRetargetCandidates = useMemo(() => {
    const barEnv = chartBarBubbleLayoutEnvFromTimeline({
      rows: visibleRows,
      scrollX,
      scrollY,
      viewportWidth: width,
      viewportHeight: bodyHeight,
      rowHeight,
      barHeight,
      hiddenIndexes: sticky.hiddenIndexes,
      stickyDraws: sticky.draws,
      scale: uiScale ?? 1,
      liveAnchors,
      collapsedBubbleIds,
      bubblesHidden: bubblesHidden ?? false,
      measuredHeightFor: () => Math.max(24 * (uiScale ?? 1), 20 * (uiScale ?? 1)),
    });
    return chartBarRetargetCandidates(barEnv);
  }, [
    barHeight,
    bodyHeight,
    bubblesHidden,
    collapsedBubbleIds,
    liveAnchors,
    rowHeight,
    scrollX,
    scrollY,
    sticky.draws,
    sticky.hiddenIndexes,
    uiScale,
    visibleRows,
    width,
  ]);

  const chartRetargetContext = useMemo(
    () =>
      buildChartBubbleRetargetContext({
        bubbles,
        rows: visibleRows,
        scrollX,
        scrollY,
        viewportWidth: width,
        viewportHeight: bodyHeight,
        rowHeight,
        barHeight,
        hiddenIndexes: sticky.hiddenIndexes,
        stickyDraws: sticky.draws,
        scale: uiScale ?? 1,
        liveAnchors,
        linkPolylines,
        milestones,
        bandLayout: milestoneBandLayout,
        bandVisible: milestoneBandHeight > 0,
        pxPerDay,
        origin: timelineStart,
        diamondSize: milestoneDiamondSize,
        collapsedBubbleIds,
        bubblesHidden: bubblesHidden ?? false,
        bubbleMeasuredHeights,
      }),
    [
      barHeight,
      bodyHeight,
      bubbles,
      bubbleMeasuredHeights,
      bubblesHidden,
      collapsedBubbleIds,
      timelineStart,
      linkPolylines,
      liveAnchors,
      milestoneBandHeight,
      milestoneBandLayout,
      milestoneDiamondSize,
      milestones,
      pxPerDay,
      rowHeight,
      scrollX,
      scrollY,
      sticky.draws,
      sticky.hiddenIndexes,
      uiScale,
      visibleRows,
      width,
    ],
  );

  const {
    panSession,
    panning,
    suppressClickRef,
    beginPan,
    endPan,
    commitLinkScrollPan,
  } = useTimelineChartPan({ onPan });

  const { bodyRef, bandRef, hover, previewEnd } = useTimelinePointer({
    linkMode,
    milestones: bandMilestones,
    milestoneCenterYById: milestoneBandLayout.centerYById,
    milestoneDisplayLabels: milestoneBandLayout.displayLabels,
    dateToViewportX: chartSpace.dateToViewportX,
    chartStageRectsRef,
    milestoneDiamondSize,
    milestoneFontSize,
    liveAnchors,
    linkPolylines,
    barHeight,
    selectedTaskId,
    clipTop: sticky.clipTop,
    onChartPointer,
    panTrackActive: panSession,
  });

  const previewPoints = useMemo(
    () =>
      chartLinkKind === "predecessor"
        ? buildTimelineLinkPreviewPoints({
            linkSourceId,
            previewEnd,
            liveAnchors,
            barHeight,
          })
        : null,
    [barHeight, chartLinkKind, linkSourceId, liveAnchors, previewEnd],
  );

  const { linkBarPointerDown, onBodyMouseDown, linkPressRef } =
    useTimelineLinkGesture({
    linkMode,
    readBodyClientRect: () => bodyRef.current?.getBoundingClientRect() ?? null,
    liveAnchors,
    barHeight,
    selectedTaskId,
    spacePanArmed,
    onLinkTargetClick,
    suppressClickRef,
    beginPan,
    endPan,
    commitLinkScrollPan,
    resizeHitAt,
  });

  const timelineTaskAnchorsTestJson = useMemo(
    () =>
      JSON.stringify(
        [...liveAnchors.entries()].map(([id, anchor]) => ({
          id,
          x: anchor.x,
          y: anchor.y,
          right: anchor.right,
        })),
      ),
    [liveAnchors],
  );

  return (
    <ChartSpaceProvider value={chartSpace}>
      <div className="timeline">
      <TimelineHeaderPanel
        width={width}
        headerHeight={headerHeight}
        headerContent={headerContent}
        linkMode={linkMode}
        explanationActive={explanationActive}
        colorScheme={colorScheme}
        headerHoles={explanationOverlayGeometry?.headerHoles ?? []}
        headerBalloons={explanationOverlayGeometry?.headerBalloons ?? []}
        onWheelHeader={onWheelHeader}
        onAddMilestoneContextMenu={onAddMilestoneContextMenu}
      />
      {milestoneBandHeight > 0 ? (
        <div className="timeline-milestone-band-host" style={{ height: milestoneBandHeight }}>
          <MilestoneBand
            bandLayout={milestoneBandLayout}
            width={width}
            height={milestoneBandHeight}
            laneHeight={milestoneLaneHeight}
            diamondSize={milestoneDiamondSize}
            fontSize={milestoneFontSize}
            linkMode={linkMode}
            containerRef={bandRef}
            onMove={onMoveMilestone}
            onOpenEdit={onOpenMilestone}
            onContextMenu={onMilestoneContextMenu}
            onToggleGuideLine={onToggleMilestoneGuideLine}
            onEmptyContextMenu={onAddMilestoneContextMenu}
            onWheel={onWheelHeader}
            chart={chart}
            onHoverMilestone={onHoverMilestone}
            onDateDragPreview={setMilestoneDateDragPreview}
            milestoneGuideLineIds={milestoneGuideLineIds}
            diffMarkedMilestoneId={diffMarkedMilestoneId}
            diffMarkStrokeWidth={diffMarkStrokeWidth}
            {...buildTimelineMilestoneBandExplanationProps({
              active: explanationActive,
              milestoneHoles: explanationOverlayGeometry?.milestoneHoles,
              colorScheme,
              trialMilestones: explanationTrialMilestones,
              milestoneIdsWithTrialMove,
            })}
            explanationVeil={
              explanationActive ? (
                <ExplanationKonvaVeilLayer
                  width={width}
                  height={milestoneBandHeight}
                  holes={explanationOverlayGeometry?.milestoneHoles ?? []}
                  colorScheme={colorScheme}
                />
              ) : null
            }
          />
          <ChartMilestoneBubbles
            bubbles={bubbles}
            bandLayout={milestoneBandLayout}
            milestones={milestones}
            bandHeight={milestoneBandHeight}
            scrollX={scrollX}
            viewportWidth={width}
            uiScale={uiScale ?? 1}
            pxPerDay={pxPerDay}
            origin={timelineStart}
            diamondSize={milestoneDiamondSize}
            selectedBubbleId={selectedBubbleId}
            selectedBubbleIds={selectedBubbleIds}
            selectedTaskIds={selectedTaskIdsForBubbles}
            setSelectedBubbleIds={setSelectedBubbleIds}
            clearTaskSelection={clearTaskSelection}
            restoreTaskSelection={restoreTaskSelection}
            commandKey={commandKey}
            onSelectedBubbleIdChange={onSelectedBubbleIdChange}
            onBubbleContextMenu={onSpeechBubbleContextMenu}
            collapsedBubbleIds={collapsedBubbleIds}
            onToggleSpeechBubbleCollapsed={onToggleSpeechBubbleCollapsed}
            bubblesHidden={bubblesHidden}
            linkMode={linkMode}
            chartRetargetContext={chartRetargetContext}
            canEditDocument={canEditDocument}
            speechBubbleEditingId={speechBubbleEditingId}
            onCommitSpeechBubbleRetarget={onCommitSpeechBubbleRetarget}
            onCommitSpeechBubbleMove={onCommitSpeechBubbleMove}
            onCommitSpeechBubbleWidth={onCommitSpeechBubbleWidth}
            onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
            rowRetargetCandidates={rowRetargetCandidates}
            onCommitSpeechBubbleText={onCommitSpeechBubbleText}
            requestEditBubbleId={speechBubbleRequestEditId}
            onRequestEditBubbleConsumed={onSpeechBubbleRequestEditConsumed}
            onEditingBubbleIdChange={onSpeechBubbleEditingIdChange}
            bubbleBorderWidth={bubbleBorderWidth}
            hoveredBubbleIdRef={hoveredBubbleIdRef}
            onBubbleHeightMeasured={onBubbleHeightMeasured}
          />
        </div>
      ) : null}
      <TimelineMilestoneExplanationBalloons
        active={explanationActive}
        milestoneBandHeight={milestoneBandHeight}
        headerHeight={headerHeight}
        width={width}
        uiScale={uiScale}
        geometry={explanationOverlayGeometry}
      />
      <MilestoneHoverOverlay
        hover={milestoneHoverForOverlay}
        chartWidth={width}
        fontSize={milestoneFontSize}
        chart={chart}
        bandBackground={cssPalette.milestoneBand}
      />
      <MilestoneDateChipOverlay
        chip={milestoneDateChipForOverlay}
        chartWidth={width}
        fontSize={dateFontSize}
        padX={datePadX}
        padY={datePadY}
        gap={dateGap}
        chart={chart}
      />
      <div
        className={`timeline-body${linkMode ? " linking" : ""}${panning ? " panning" : ""}`}
        ref={bodyRef}
        data-timeline-clip-top={sticky.clipTop}
        data-timeline-scroll-x={String(scrollX)}
        data-timeline-task-anchors={timelineTaskAnchorsTestJson}
      >
        <TimelineChartBodyStage
          width={width}
          bodyHeight={bodyHeight}
          onWheelBody={onWheelBody}
          onBodyMouseDown={onBodyMouseDown}
          endPan={endPan}
          resizeHitAt={resizeHitAt}
          sticky={sticky}
          linkMode={linkMode}
          onAddMilestoneContextMenu={onAddMilestoneContextMenu}
          liveAnchors={liveAnchors}
          barHeight={barHeight}
          selectedTaskId={selectedTaskId}
          linkPolylines={linkPolylines}
          onLinkContextMenu={onLinkContextMenu}
          suppressClickRef={suppressClickRef}
          onClearSelection={onClearSelection}
          bgContent={bgContent}
          hover={hover}
          visibleRows={visibleRows}
          scrollY={scrollY}
          rowHeight={rowHeight}
          cssPalette={cssPalette}
          multiSelectedRows={multiSelectedRows}
          milestones={milestones}
          selectedTaskIds={selectedTaskIds}
          linkSourceId={linkSourceId}
          linkBarPointerDown={linkBarPointerDown}
          onSelectTask={onSelectTask}
          linkPressRef={linkPressRef}
          onOpenEdit={onOpenEdit}
          onTaskContextMenu={onTaskContextMenu}
          onMoveTask={onMoveTask}
          onResizeStart={onResizeStart}
          onResizeEnd={onResizeEnd}
          onDragGeometry={onDragGeometry}
          beginPan={beginPan}
          spacePanArmed={spacePanArmed}
          registerDragCancel={registerDragCancel}
          chart={chart}
          dragPreviews={dragPreviews}
          today={today}
          statuses={statuses}
          memberCatalog={memberCatalog}
          colorScheme={colorScheme}
          tier={tier}
          preparedConnectionArcs={preparedConnectionArcs}
          previewPoints={previewPoints}
          bodyGuideLineMilestones={bodyGuideLineMilestones}
          dateToX={dateToX}
          todayDate={todayDate}
          showLightningLine={showLightningLine}
          lightningPoints={lightningPoints}
          selectedRow={selectedRow}
          stickyContent={stickyContent}
          stickyHidden={stickyHidden}
          dateFontSize={dateFontSize}
          datePadX={datePadX}
          datePadY={datePadY}
          dateGap={dateGap}
          dragObstacles={dragObstacles}
          pxPerDay={pxPerDay}
          explanationActive={explanationActive}
          explanationOverlayGeometry={explanationOverlayGeometry}
          explanationTrialBars={explanationTrialBars}
          explanationTrialPredecessorArcs={explanationTrialPredecessorArcs}
          selectedBubbleIds={selectedBubbleIds}
        />
        <SidebarBubbles
          bubbles={bubbles}
          rows={visibleRows}
          scrollY={scrollY}
          viewportHeight={bodyHeight}
          rowHeight={rowHeight}
          sticky={sticky}
          sidebarWidth={sidebarWidth}
          uiScale={uiScale}
          canEditDocument={canEditDocument}
          onCommitBubbleText={onCommitSpeechBubbleText}
          onCommitBubbleMove={onCommitSpeechBubbleMove}
          onCommitBubbleRetarget={onCommitSpeechBubbleRetarget}
          onCommitBubbleWidth={onCommitSpeechBubbleWidth}
          linkMode={linkMode}
          onDeleteBubble={onDeleteSpeechBubble}
          onBubbleContextMenu={onSpeechBubbleContextMenu}
          autoEditBubbleId={speechBubbleAutoEditId}
          onAutoEditBubbleConsumed={onSpeechBubbleAutoEditConsumed}
          selectedBubbleId={selectedBubbleId}
          selectedBubbleIds={selectedBubbleIds}
          selectedTaskIds={selectedTaskIdsForBubbles}
          setSelectedBubbleIds={setSelectedBubbleIds}
          clearTaskSelection={clearTaskSelection}
          restoreTaskSelection={restoreTaskSelection}
          commandKey={commandKey}
          onSelectedBubbleIdChange={onSelectedBubbleIdChange}
          requestEditBubbleId={speechBubbleRequestEditId}
          onRequestEditBubbleConsumed={onSpeechBubbleRequestEditConsumed}
          onEditingBubbleIdChange={onSpeechBubbleEditingIdChange}
          hoveredBubbleIdRef={hoveredBubbleIdRef}
          onWheel={onWheelBodyDom}
          onTextEditingChange={onSpeechBubbleTextEditingChange}
          onDraggingChange={onSpeechBubbleDraggingChange}
          discardInProgressRef={speechBubbleDiscardInProgressRef}
          skipBubbleAutoSelectIdsRef={skipBubbleAutoSelectIdsRef}
          onBubbleHeightMeasured={onBubbleHeightMeasured}
          collapsedBubbleIds={collapsedBubbleIds}
          onToggleSpeechBubbleCollapsed={onToggleSpeechBubbleCollapsed}
          bubblesHidden={bubblesHidden}
          chartBarRetargetCandidates={sidebarChartBarRetargetCandidates}
          rowRetargetCandidates={rowRetargetCandidates}
          onSidebarChartBarRetargetChange={onSidebarChartBarRetargetChange}
          bubbleBorderWidth={bubbleBorderWidth}
        />
        <SidebarChartBarRetargetOverlay
          active={sidebarChartBarRetarget.active}
          candidates={sidebarChartBarRetargetCandidates}
          highlight={sidebarChartBarRetarget.highlight}
          uiScale={uiScale ?? 1}
        />
        <ChartBarBubbles
          bubbles={bubbles}
          rows={visibleRows}
          scrollX={scrollX}
          scrollY={scrollY}
          viewportWidth={width}
          viewportHeight={bodyHeight}
          rowHeight={rowHeight}
          barHeight={barHeight}
          sticky={sticky}
          uiScale={uiScale}
          liveAnchors={liveAnchors}
          selectedBubbleId={selectedBubbleId}
          selectedBubbleIds={selectedBubbleIds}
          selectedTaskIds={selectedTaskIdsForBubbles}
          setSelectedBubbleIds={setSelectedBubbleIds}
          clearTaskSelection={clearTaskSelection}
          restoreTaskSelection={restoreTaskSelection}
          commandKey={commandKey}
          onSelectedBubbleIdChange={onSelectedBubbleIdChange}
          onBubbleContextMenu={onSpeechBubbleContextMenu}
          collapsedBubbleIds={collapsedBubbleIds}
          onToggleSpeechBubbleCollapsed={onToggleSpeechBubbleCollapsed}
          bubblesHidden={bubblesHidden}
          linkMode={linkMode}
          chartRetargetContext={chartRetargetContext}
          canEditDocument={canEditDocument}
          speechBubbleEditingId={speechBubbleEditingId}
          onCommitSpeechBubbleRetarget={onCommitSpeechBubbleRetarget}
          onCommitSpeechBubbleMove={onCommitSpeechBubbleMove}
          onCommitSpeechBubbleWidth={onCommitSpeechBubbleWidth}
          onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
          rowRetargetCandidates={rowRetargetCandidates}
          onCommitSpeechBubbleText={onCommitSpeechBubbleText}
          requestEditBubbleId={speechBubbleRequestEditId}
          onRequestEditBubbleConsumed={onSpeechBubbleRequestEditConsumed}
          onEditingBubbleIdChange={onSpeechBubbleEditingIdChange}
          bubbleBorderWidth={bubbleBorderWidth}
          hoveredBubbleIdRef={hoveredBubbleIdRef}
          onBubbleHeightMeasured={onBubbleHeightMeasured}
        />
        <ChartLinkBubbles
          bubbles={bubbles}
          linkPolylines={linkPolylines}
          scrollX={scrollX}
          viewportWidth={width}
          viewportHeight={bodyHeight}
          uiScale={uiScale ?? 1}
          selectedBubbleId={selectedBubbleId}
          selectedBubbleIds={selectedBubbleIds}
          selectedTaskIds={selectedTaskIdsForBubbles}
          setSelectedBubbleIds={setSelectedBubbleIds}
          clearTaskSelection={clearTaskSelection}
          restoreTaskSelection={restoreTaskSelection}
          commandKey={commandKey}
          onSelectedBubbleIdChange={onSelectedBubbleIdChange}
          onBubbleContextMenu={onSpeechBubbleContextMenu}
          collapsedBubbleIds={collapsedBubbleIds}
          onToggleSpeechBubbleCollapsed={onToggleSpeechBubbleCollapsed}
          bubblesHidden={bubblesHidden}
          linkMode={linkMode}
          chartRetargetContext={chartRetargetContext}
          canEditDocument={canEditDocument}
          speechBubbleEditingId={speechBubbleEditingId}
          onCommitSpeechBubbleRetarget={onCommitSpeechBubbleRetarget}
          onCommitSpeechBubbleMove={onCommitSpeechBubbleMove}
          onCommitSpeechBubbleWidth={onCommitSpeechBubbleWidth}
          onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
          rowRetargetCandidates={rowRetargetCandidates}
          onCommitSpeechBubbleText={onCommitSpeechBubbleText}
          requestEditBubbleId={speechBubbleRequestEditId}
          onRequestEditBubbleConsumed={onSpeechBubbleRequestEditConsumed}
          onEditingBubbleIdChange={onSpeechBubbleEditingIdChange}
          bubbleBorderWidth={bubbleBorderWidth}
          hoveredBubbleIdRef={hoveredBubbleIdRef}
          onBubbleHeightMeasured={onBubbleHeightMeasured}
        />
        <TimelineBodyExplanationBalloons
          active={explanationActive}
          geometry={explanationOverlayGeometry}
        />
      </div>
    </div>
    </ChartSpaceProvider>
  );
}
