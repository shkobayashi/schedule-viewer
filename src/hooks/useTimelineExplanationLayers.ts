import { useMemo, type MutableRefObject } from "react";
import { duplicateMemberNamesFromCatalog } from "../model/assigneeDisplay";
import {
  explanationOverlayActive,
  type ExplanationOverlayState,
} from "../features/explain/model/explainOverlay";
import {
  buildExplanationOverlayGeometry,
  type ExplanationOverlayGeometry,
} from "../features/explain/model/explainOverlayLayout";
import {
  buildExplanationTrialBarLayouts,
  buildExplanationTrialMilestoneLayouts,
  buildExplanationTrialPredecessorArcs,
  type ExplanationTrialBarLayout,
  type ExplanationTrialMilestoneLayout,
  type ExplanationTrialPredecessorArc,
} from "../features/explain/model/explainOverlayPatterns";
import type { MilestoneBandLayout } from "../features/milestone/model/milestoneBandLayout";
import { assignExplainOverlayLiveAnchorsRef } from "../features/explain/model/timelineExplainLiveAnchorsRef";
import type { TimelineLiveAnchor } from "../model/timelineLiveAnchors";
import { milestoneIdsWithTrialMoveFromLayouts } from "../features/explain/model/timelineExplanationTrialIds";
import type { Member, MemberId } from "../core/catalog/memberTypes";
import type { StickyLayout } from "../features/row/model/stickyRows";
import type {
  Category,
  Milestone,
  OutlineRoot,
  ScheduleId,
  SpeechBubble,
} from "../core/schedule/types";
import type { VisibleRow } from "../model/types";

type UseTimelineExplanationLayersOptions = {
  explanationOverlay?: ExplanationOverlayState | null;
  explainOverlayCategories?: Category[];
  explainOverlayOutline?: OutlineRoot;
  explainOverlayLiveAnchorsRef?: MutableRefObject<
    Map<ScheduleId, import("../model/chartTextMetrics").TaskBarAnchor>
  > | null;
  visibleRows: readonly VisibleRow[];
  dateToX: (d: Date) => number;
  pxPerDay: number;
  scrollY: number;
  rowHeight: number;
  barHeight: number;
  bodyHeight: number;
  headerHeight: number;
  width: number;
  liveAnchors: ReadonlyMap<ScheduleId, TimelineLiveAnchor>;
  milestones: Milestone[];
  milestoneBandLayout: MilestoneBandLayout;
  milestoneDiamondSize: number;
  tier: "day" | "week" | "month";
  memberCatalog: Map<MemberId, Member> | null;
  uiScale?: number;
  bubbles?: readonly SpeechBubble[];
  sidebarWidth?: number;
  sticky?: StickyLayout;
  bubbleMeasuredHeights?: ReadonlyMap<ScheduleId, number>;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
};

export function useTimelineExplanationLayers({
  explanationOverlay = null,
  explainOverlayCategories = [],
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
  uiScale = 1,
  bubbles = [],
  sidebarWidth = 0,
  sticky,
  bubbleMeasuredHeights,
  collapsedBubbleIds = new Set(),
  bubblesHidden = false,
}: UseTimelineExplanationLayersOptions): {
  explanationActive: boolean;
  explanationOverlayGeometry: ExplanationOverlayGeometry | null;
  explanationTrialMilestones: ExplanationTrialMilestoneLayout[];
  milestoneIdsWithTrialMove: Set<ScheduleId>;
  explanationTrialBars: ExplanationTrialBarLayout[];
  explanationTrialPredecessorArcs: ExplanationTrialPredecessorArc[];
} {
  if (explainOverlayLiveAnchorsRef != null) {
    assignExplainOverlayLiveAnchorsRef(
      explainOverlayLiveAnchorsRef,
      liveAnchors,
    );
  }

  const explanationOverlayGeometry = useMemo(() => {
    if (!explanationOverlayActive(explanationOverlay)) return null;
    return buildExplanationOverlayGeometry({
      marks: explanationOverlay.marks,
      patterns: explanationOverlay.patterns,
      categories: explainOverlayCategories,
      outline: explainOverlayOutline,
      visibleRows,
      dateToX,
      pxPerDay,
      scrollY,
      rowHeight,
      barHeight,
      bodyHeight,
      headerHeight,
      timelineWidth: width,
      liveAnchors,
      milestones,
      milestoneCenterYById: milestoneBandLayout.centerYById,
      milestoneBandLayout,
      milestoneDiamondSize,
      tier,
      memberCatalog,
      assigneeDuplicateNames: duplicateMemberNamesFromCatalog(memberCatalog),
      displayScale: uiScale,
      bubbles,
      sidebarWidth,
      stickyHiddenIndexes: sticky?.hiddenIndexes ?? [],
      stickyDraws: sticky?.draws ?? [],
      bubbleMeasuredHeights,
      collapsedBubbleIds,
      bubblesHidden,
    });
  }, [
    barHeight,
    bodyHeight,
    dateToX,
    explanationOverlay,
    explainOverlayCategories,
    explainOverlayOutline,
    headerHeight,
    liveAnchors,
    milestoneBandLayout,
    milestoneDiamondSize,
    milestones,
    memberCatalog,
    pxPerDay,
    rowHeight,
    scrollY,
    tier,
    uiScale,
    bubbles,
    bubbleMeasuredHeights,
    collapsedBubbleIds,
    bubblesHidden,
    sidebarWidth,
    sticky?.draws,
    sticky?.hiddenIndexes,
    visibleRows,
    width,
  ]);

  const explanationTrialMilestones = useMemo(() => {
    if (!explanationOverlayActive(explanationOverlay)) return [];
    if (explanationOverlay.patterns.length === 0) return [];
    return buildExplanationTrialMilestoneLayouts({
      patterns: explanationOverlay.patterns,
      milestones,
      milestoneCenterYById: milestoneBandLayout.centerYById,
      diamondSize: milestoneDiamondSize,
      dateToX,
    });
  }, [
    dateToX,
    explanationOverlay,
    milestoneBandLayout.centerYById,
    milestoneDiamondSize,
    milestones,
  ]);

  const milestoneIdsWithTrialMove = useMemo(
    () => milestoneIdsWithTrialMoveFromLayouts(explanationTrialMilestones),
    [explanationTrialMilestones],
  );

  const explanationTrialBars = useMemo(() => {
    if (!explanationOverlayActive(explanationOverlay)) return [];
    if (explanationOverlay.patterns.length === 0) return [];
    return buildExplanationTrialBarLayouts({
      patterns: explanationOverlay.patterns,
      visibleRows,
      categories: explainOverlayCategories,
      outline: explainOverlayOutline,
      scrollY,
      rowHeight,
      barHeight,
      pxPerDay,
      dateToX,
    });
  }, [
    barHeight,
    dateToX,
    explainOverlayCategories,
    explainOverlayOutline,
    explanationOverlay,
    pxPerDay,
    rowHeight,
    scrollY,
    visibleRows,
  ]);

  const explanationTrialPredecessorArcs = useMemo(() => {
    if (!explanationOverlayActive(explanationOverlay)) return [];
    if (explanationOverlay.patterns.length === 0) return [];
    return buildExplanationTrialPredecessorArcs({
      patterns: explanationOverlay.patterns,
      visibleRows,
      categories: explainOverlayCategories,
      outline: explainOverlayOutline,
      scrollY,
      rowHeight,
      barHeight,
      pxPerDay,
      dateToX,
      liveAnchors,
    });
  }, [
    barHeight,
    dateToX,
    explainOverlayCategories,
    explainOverlayOutline,
    explanationOverlay,
    liveAnchors,
    pxPerDay,
    rowHeight,
    scrollY,
    visibleRows,
  ]);

  const explanationActive = explanationOverlayActive(explanationOverlay);

  return {
    explanationActive,
    explanationOverlayGeometry,
    explanationTrialMilestones,
    milestoneIdsWithTrialMove,
    explanationTrialBars,
    explanationTrialPredecessorArcs,
  };
}
