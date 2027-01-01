// 責務: 画面橋の控えから読み取り用の欄を組み立てる。
import type { RefObject } from "react";
import type { CalendarDocument } from "../../../core/catalog/calendarTypes";
import type { ColorSchemePreference } from "../../settings/model/colorScheme";
import type { ResolvedColorScheme } from "../../../shared/design/palette";
import type { DisplayScalePreference } from "../../settings/model/uiScale";
import type { RowDensity, SidebarColumnsPreference } from "../../settings/model/viewPreferences";
import type { ColorItem } from "../../../core/catalog/colorCatalog";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import type { TaskBarAnchor } from "../../bar/model/chartTextMetrics";
import type {
  BuildMcpExplanationOverlayInput,
  ExplanationOverlayState,
} from "../../explain/model/explainOverlay";
import type { ExplanationViewState } from "../../explain/model/explainView";
import { buildTaskBarAnchorsForOverlay } from "../../explain/model/explainOverlayLayout";
import type { StickyDraw } from "../../row/model/stickyRows";
import type { McpViewportForReadTools } from "./mcpVisible";
import type { McpViewForReadToolsInput } from "./screenContext";
import {
  buildFilteredTasksPayload,
  buildSelectedTaskPayload,
  buildSelectedTasksPayload,
  buildSelectedBubblesPayload,
} from "./screenContext";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  OutlineRoot,
  ScheduleId,
  ScheduleLevelDef,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

/** Rust `BridgeRequest` と同じ形（webview へ届くペイロード）。 */
export type McpScreenRequest = {
  id: string;
  generation: number;
  tool: string;
  arguments: unknown;
};

export type McpScreenBridgeViewportSnap = {
  viewStart: Date;
  viewTotalDays: number;
  scrollX: number;
  pxPerDay: number;
  chartWidth: number;
  scrollY: number;
  rowHeight: number;
  bodyHeight: number;
  visibleRows: VisibleRow[];
};

export function mcpViewportFromBridgeSnap(
  snap: McpScreenBridgeViewportSnap,
): McpViewportForReadTools {
  return {
    timelineStart: snap.viewStart,
    totalDays: snap.viewTotalDays,
    scrollX: snap.scrollX,
    pxPerDay: snap.pxPerDay,
    chartWidth: snap.chartWidth,
    scrollY: snap.scrollY,
    rowHeight: snap.rowHeight,
    bodyHeight: snap.bodyHeight,
    visibleRows: snap.visibleRows,
  };
}

export type McpScreenBridgeViewSnap = {
  collapsed: ReadonlySet<string>;
  userCollapsed: ReadonlySet<string>;
  explanationView: ExplanationViewState | null;
  displayScalePreference: DisplayScalePreference;
  effectiveUiScale: number;
  rowDensity: RowDensity;
  showLightningLine: boolean;
  bubblesHidden: boolean;
  sidebarColumns: SidebarColumnsPreference;
  colorSchemePreference: ColorSchemePreference;
  resolvedColorScheme: ResolvedColorScheme;
  calendar: CalendarDocument | null;
  categories: Category[];
  outline?: OutlineRoot | undefined;
  milestoneGuideLineIds: ReadonlySet<ScheduleId>;
  milestoneGuideCenterYById: ReadonlyMap<ScheduleId, number>;
};

export function mcpViewFieldsFromBridgeSnap(
  snap: McpScreenBridgeViewSnap & {
    bubbles?: readonly SpeechBubble[];
    collapsedBubbleIds?: ReadonlySet<ScheduleId>;
    userCollapsedBubbleIds?: ReadonlySet<ScheduleId>;
  },
): Pick<
  McpViewForReadToolsInput,
  | "collapsed"
  | "userCollapsed"
  | "explanationView"
  | "displayScalePreference"
  | "effectiveUiScale"
  | "rowDensity"
  | "showLightningLine"
  | "bubblesHidden"
  | "sidebarColumns"
  | "colorSchemePreference"
  | "resolvedColorScheme"
  | "calendar"
  | "categories"
  | "outline"
  | "milestoneGuideLineIds"
  | "milestoneGuideCenterYById"
  | "bubbles"
  | "collapsedBubbleIds"
  | "userCollapsedBubbleIds"
> {
  return {
    collapsed: snap.collapsed,
    userCollapsed: snap.userCollapsed,
    explanationView: snap.explanationView,
    displayScalePreference: snap.displayScalePreference,
    effectiveUiScale: snap.effectiveUiScale,
    rowDensity: snap.rowDensity,
    showLightningLine: snap.showLightningLine,
    bubblesHidden: snap.bubblesHidden,
    sidebarColumns: snap.sidebarColumns,
    colorSchemePreference: snap.colorSchemePreference,
    resolvedColorScheme: snap.resolvedColorScheme,
    calendar: snap.calendar,
    categories: snap.categories,
    outline: snap.outline,
    milestoneGuideLineIds: snap.milestoneGuideLineIds,
    milestoneGuideCenterYById: snap.milestoneGuideCenterYById,
    bubbles: snap.bubbles,
    collapsedBubbleIds: snap.collapsedBubbleIds ?? new Set(),
    userCollapsedBubbleIds:
      snap.userCollapsedBubbleIds ?? snap.collapsedBubbleIds ?? new Set(),
  };
}

export type McpScreenBridgeOverlayGeometrySnap = McpScreenBridgeViewportSnap & {
  barHeight: number;
  dateToX: (d: Date) => number;
  bubbles?: readonly SpeechBubble[];
  sidebarWidth?: number;
  stickyHiddenIndexes?: readonly number[];
  stickyDraws?: readonly StickyDraw[];
  effectiveUiScale?: number;
  bubbleMeasuredHeights?: ReadonlyMap<ScheduleId, number>;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
};

export function mcpExplanationOverlayBuildFromSnap(
  snap: McpScreenBridgeOverlayGeometrySnap,
  liveAnchorsFromChart: ReadonlyMap<ScheduleId, TaskBarAnchor> | null | undefined,
): Omit<BuildMcpExplanationOverlayInput, "overlay"> {
  return {
    visibleRows: snap.visibleRows,
    pxPerDay: snap.pxPerDay,
    scrollX: snap.scrollX,
    scrollY: snap.scrollY,
    rowHeight: snap.rowHeight,
    bodyHeight: snap.bodyHeight,
    chartWidth: snap.chartWidth,
    timelineStart: snap.viewStart,
      liveAnchors:
        liveAnchorsFromChart ??
        buildTaskBarAnchorsForOverlay({
          visibleRows: snap.visibleRows,
          scrollY: snap.scrollY,
          rowHeight: snap.rowHeight,
          barHeight: snap.barHeight,
          dateToX: snap.dateToX,
          pxPerDay: snap.pxPerDay,
        }),
    bubbles: snap.bubbles,
    sidebarWidth: snap.sidebarWidth,
    stickyHiddenIndexes: snap.stickyHiddenIndexes,
    stickyDraws: snap.stickyDraws,
    displayScale: snap.effectiveUiScale,
    bubbleMeasuredHeights: snap.bubbleMeasuredHeights,
    collapsedBubbleIds: snap.collapsedBubbleIds,
    bubblesHidden: snap.bubblesHidden,
  };
}

export type McpScreenBridgeReadPayloadSnap = McpScreenBridgeViewSnap &
  McpScreenBridgeOverlayGeometrySnap & {
    explanationOverlay: ExplanationOverlayState | null;
  };

export type McpReadPayloadFieldsFromSnap = Pick<
  McpViewForReadToolsInput,
  keyof ReturnType<typeof mcpViewFieldsFromBridgeSnap>
> & {
  explanationOverlay: ExplanationOverlayState | null;
  explanationOverlayBuild: Omit<BuildMcpExplanationOverlayInput, "overlay">;
  viewport: McpViewportForReadTools;
};

export function mcpReadPayloadFieldsFromSnap(
  snap: McpScreenBridgeReadPayloadSnap,
  liveAnchorsFromChart: ReadonlyMap<ScheduleId, TaskBarAnchor> | null | undefined,
): McpReadPayloadFieldsFromSnap {
  return {
    ...mcpViewFieldsFromBridgeSnap(snap),
    explanationOverlay: snap.explanationOverlay,
    explanationOverlayBuild: mcpExplanationOverlayBuildFromSnap(
      snap,
      liveAnchorsFromChart,
    ),
    viewport: mcpViewportFromBridgeSnap(snap),
  };
}

export type McpScreenBridgeTaskCatalogSnap = {
  categories: Category[];
  outline?: OutlineRoot | undefined;
  title: string;
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  statuses: readonly StatusItem[];
  colors: readonly ColorItem[] | null;
  mcpMembers: readonly Member[];
  levels?: ScheduleLevelDef[] | null;
  fields?: readonly ScheduleFieldDef[] | undefined;
};

export type McpSelectedTaskPayloadInput = Parameters<
  typeof buildSelectedTaskPayload
>[0];

export type McpSelectedTasksPayloadInput = Parameters<
  typeof buildSelectedTasksPayload
>[0];

export type McpFilteredTasksPayloadInput = Parameters<
  typeof buildFilteredTasksPayload
>[0];

export type McpScreenBridgeSelectedTaskSnap = McpScreenBridgeReadPayloadSnap &
  McpScreenBridgeTaskCatalogSnap & {
    filters: ScheduleFilters;
    today: string;
    memberMap: Map<MemberId, Member> | null;
    lineageIds: ReadonlySet<ScheduleId> | null;
    selectedTaskId: ScheduleId | null;
  };

export function mcpSelectedTaskPayloadInputFromSnap(
  snap: McpScreenBridgeSelectedTaskSnap,
  liveAnchorsFromChart: ReadonlyMap<ScheduleId, TaskBarAnchor> | null | undefined,
): McpSelectedTaskPayloadInput {
  return {
    ...mcpReadPayloadFieldsFromSnap(snap, liveAnchorsFromChart),
    categories: snap.categories,
    outline: snap.outline,
    title: snap.title,
    milestoneGroups: snap.milestoneGroups,
    milestones: snap.milestones,
    filters: snap.filters,
    today: snap.today,
    memberCatalog: snap.memberMap,
    lineageIds: snap.lineageIds,
    selectedTaskId: snap.selectedTaskId,
    statuses: snap.statuses,
    colors: snap.colors,
    mcpMembers: snap.mcpMembers,
    levels: snap.levels,
    fields: snap.fields,
  };
}

export type McpScreenBridgeSelectedTasksSnap = McpScreenBridgeReadPayloadSnap &
  McpScreenBridgeTaskCatalogSnap & {
    selectedTaskIds: readonly ScheduleId[];
  };

export function mcpSelectedTasksPayloadInputFromSnap(
  snap: McpScreenBridgeSelectedTasksSnap,
  liveAnchorsFromChart: ReadonlyMap<ScheduleId, TaskBarAnchor> | null | undefined,
): McpSelectedTasksPayloadInput {
  return {
    ...mcpReadPayloadFieldsFromSnap(snap, liveAnchorsFromChart),
    categories: snap.categories,
    outline: snap.outline,
    title: snap.title,
    milestoneGroups: snap.milestoneGroups,
    milestones: snap.milestones,
    selectedTaskIds: snap.selectedTaskIds,
    statuses: snap.statuses,
    colors: snap.colors,
    mcpMembers: snap.mcpMembers,
    levels: snap.levels,
    fields: snap.fields,
  };
}

export type McpSelectedBubblesPayloadInput = Parameters<
  typeof buildSelectedBubblesPayload
>[0];

export type McpScreenBridgeSelectedBubblesSnap = McpScreenBridgeViewportSnap & {
  categories: Category[];
  outline?: OutlineRoot | undefined;
  bubbles: readonly SpeechBubble[] | undefined;
  selectedBubbleIds: readonly ScheduleId[];
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  effectiveUiScale: number;
  barHeight: number;
  milestoneBandLayout?: import("../../milestone/model/milestoneBandLayout").MilestoneBandLayout;
  bandMilestones?: readonly Milestone[];
  milestoneBandHeight?: number;
  milestoneDiamondSize?: number;
  stickyHiddenIndexes?: readonly number[];
  stickyDraws?: readonly StickyDraw[];
  bubbleMeasuredHeights?: ReadonlyMap<ScheduleId, number>;
  linkPolylinesRef?: RefObject<
    readonly import("../../dependency-line/model/timelineLinkPolylines").TimelineLinkPolyline[]
  >;
};

export function mcpSelectedBubblesPayloadInputFromSnap(
  snap: McpScreenBridgeSelectedBubblesSnap,
): McpSelectedBubblesPayloadInput {
  return {
    categories: snap.categories,
    outline: snap.outline,
    bubbles: snap.bubbles,
    selectedBubbleIds: snap.selectedBubbleIds,
    visibleRows: snap.visibleRows,
    collapsedBubbleIds: snap.collapsedBubbleIds,
    chartBarVisibility: {
      visibleRows: snap.visibleRows,
      scrollX: snap.scrollX,
      scrollY: snap.scrollY,
      viewportWidth: snap.chartWidth,
      viewportHeight: snap.bodyHeight,
      rowHeight: snap.rowHeight,
      barHeight: snap.barHeight,
      pxPerDay: snap.pxPerDay,
      viewStart: snap.viewStart,
      effectiveUiScale: snap.effectiveUiScale,
      stickyHiddenIndexes: snap.stickyHiddenIndexes,
      stickyDraws: snap.stickyDraws,
      bubblesHidden: snap.bubblesHidden,
      collapsedBubbleIds: snap.collapsedBubbleIds,
      bubbleMeasuredHeights: snap.bubbleMeasuredHeights,
    },
    chartMilestoneVisibility:
      snap.milestoneBandLayout != null &&
      snap.bandMilestones != null &&
      snap.milestoneDiamondSize != null
        ? {
            milestoneBandLayout: snap.milestoneBandLayout,
            milestones: snap.bandMilestones,
            milestoneBandHeight: snap.milestoneBandHeight ?? 0,
            scrollX: snap.scrollX,
            viewportWidth: snap.chartWidth,
            pxPerDay: snap.pxPerDay,
            viewStart: snap.viewStart,
            effectiveUiScale: snap.effectiveUiScale,
            milestoneDiamondSize: snap.milestoneDiamondSize,
            bubblesHidden: snap.bubblesHidden,
            collapsedBubbleIds: snap.collapsedBubbleIds,
            bubbleMeasuredHeights: snap.bubbleMeasuredHeights,
          }
        : undefined,
    chartLinkVisibility: {
      linkPolylines: snap.linkPolylinesRef?.current ?? [],
      scrollX: snap.scrollX,
      viewportWidth: snap.chartWidth,
      viewportHeight: snap.bodyHeight,
      effectiveUiScale: snap.effectiveUiScale,
      bubblesHidden: snap.bubblesHidden,
      collapsedBubbleIds: snap.collapsedBubbleIds,
      bubbleMeasuredHeights: snap.bubbleMeasuredHeights,
    },
  };
}

export type McpScreenBridgeFilteredTasksSnap = McpScreenBridgeReadPayloadSnap &
  McpScreenBridgeTaskCatalogSnap & {
    filters: ScheduleFilters;
    lineageTaskId: ScheduleId | null;
    lineageIncludesConnections: boolean;
    hiddenMilestoneGroupIds: ScheduleId[];
    hiddenMilestoneIds: ScheduleId[];
    today: string;
    memberMap: Map<MemberId, Member> | null;
    lineageIds: ReadonlySet<ScheduleId> | null;
  };

export function mcpFilteredTasksPayloadInputFromSnap(
  snap: McpScreenBridgeFilteredTasksSnap,
  liveAnchorsFromChart: ReadonlyMap<ScheduleId, TaskBarAnchor> | null | undefined,
): McpFilteredTasksPayloadInput {
  return {
    ...mcpReadPayloadFieldsFromSnap(snap, liveAnchorsFromChart),
    categories: snap.categories,
    outline: snap.outline,
    title: snap.title,
    filters: snap.filters,
    lineageTaskId: snap.lineageTaskId,
    lineageIncludesConnections: snap.lineageIncludesConnections,
    hiddenMilestoneGroupIds: snap.hiddenMilestoneGroupIds,
    hiddenMilestoneIds: snap.hiddenMilestoneIds,
    milestoneGroups: snap.milestoneGroups,
    milestones: snap.milestones,
    today: snap.today,
    memberCatalog: snap.memberMap,
    lineageIds: snap.lineageIds,
    statuses: snap.statuses,
    colors: snap.colors,
    mcpMembers: snap.mcpMembers,
    levels: snap.levels,
    fields: snap.fields,
  };
}
