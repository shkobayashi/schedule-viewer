import { useMemo } from "react";
import { SpeechBubbleLayer, type SpeechBubbleKindResolver } from "./SpeechBubbleLayer";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../model/types";
import {
  chartBarBubbleLayoutEnvFromTimeline,
  chartBarSpeechBubbles,
  layoutVisibleChartBarBubblePaints,
} from "../model/chartBarBubbleLayout";
import type { RowRetargetCandidate } from "../model/bubbleLayout";
import type { TimelineLiveAnchor } from "../model/timelineLiveAnchors";
import type { StickyLayout } from "../model/stickyRows";
import type { ScheduleId, SpeechBubble, VisibleRow } from "../model/types";

const CHART_BAR_BUBBLE_HOST = {
  overlayClassName: "chart-bar-bubbles-overlay",
  marker: "data-chart-bar-bubble" as const,
  roundBoxOrigin: false,
  collapsedHasSidebarBubbleClass: false,
  emitAttachDataset: true,
  allowMove: true,
  allowResize: false,
  allowTextEdit: false,
};

type ChartBarBubblesProps = {
  bubbles: readonly SpeechBubble[] | undefined;
  rows: readonly VisibleRow[];
  scrollX: number;
  scrollY: number;
  viewportWidth: number;
  viewportHeight: number;
  rowHeight: number;
  barHeight: number;
  sticky: StickyLayout;
  uiScale: number;
  liveAnchors: ReadonlyMap<ScheduleId, TimelineLiveAnchor>;
  selectedBubbleId: ScheduleId | null;
  onSelectedBubbleIdChange: (bubbleId: ScheduleId | null) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  linkMode?: boolean;
  chartRetargetContext?: ChartBubbleRetargetContext | null;
  canEditDocument?: boolean;
  speechBubbleEditingId?: ScheduleId | null;
  speechBubbleEditDraftText?: string;
  onSpeechBubbleEditDraftChange?: (text: string) => void;
  speechBubbleEditEscapeRestoreRef?: import("react").MutableRefObject<string>;
  onCommitSpeechBubbleTextEdit?: (bubbleId: ScheduleId) => void;
  onCancelSpeechBubbleTextEdit?: () => void;
  onCommitSpeechBubbleRetarget?: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onCommitSpeechBubbleMove?: (
    bubbleId: ScheduleId,
    dx: number,
    dy: number,
    touchOrder: boolean,
  ) => void;
  onSpeechBubbleDraggingChange?: (dragging: boolean) => void;
  rowRetargetCandidates?: readonly RowRetargetCandidate[];
};

export function ChartBarBubbles({
  bubbles,
  rows,
  scrollX,
  scrollY,
  viewportWidth,
  viewportHeight,
  rowHeight,
  barHeight,
  sticky,
  uiScale,
  liveAnchors,
  selectedBubbleId,
  onSelectedBubbleIdChange,
  onBubbleContextMenu,
  onToggleSpeechBubbleCollapsed,
  collapsedBubbleIds = new Set(),
  bubblesHidden = false,
  linkMode = false,
  chartRetargetContext = null,
  canEditDocument = false,
  speechBubbleEditingId = null,
  speechBubbleEditDraftText = "",
  onSpeechBubbleEditDraftChange,
  speechBubbleEditEscapeRestoreRef,
  onCommitSpeechBubbleTextEdit,
  onCancelSpeechBubbleTextEdit,
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
}: ChartBarBubblesProps) {
  const layoutEnv = useMemo(
    () =>
      chartBarBubbleLayoutEnvFromTimeline({
        rows,
        scrollX,
        scrollY,
        viewportWidth,
        viewportHeight,
        rowHeight,
        barHeight,
        hiddenIndexes: sticky.hiddenIndexes,
        stickyDraws: sticky.draws,
        scale: uiScale,
        liveAnchors,
        collapsedBubbleIds,
        bubblesHidden,
        measuredHeightFor: () => Math.max(24 * uiScale, 20 * uiScale),
      }),
    [
      barHeight,
      bubblesHidden,
      collapsedBubbleIds,
      liveAnchors,
      rowHeight,
      rows,
      scrollX,
      scrollY,
      sticky.draws,
      sticky.hiddenIndexes,
      uiScale,
      viewportHeight,
      viewportWidth,
    ],
  );

  const resolver = useMemo((): SpeechBubbleKindResolver => {
    return {
      select: chartBarSpeechBubbles,
      layout: (bubbleList, measuredHeightFor) => {
        const env = {
          ...layoutEnv,
          measuredHeightFor,
        };
        const map = layoutVisibleChartBarBubblePaints(bubbleList, env);
        return [...map.values()];
      },
    };
  }, [layoutEnv]);

  return (
    <SpeechBubbleLayer
      host={CHART_BAR_BUBBLE_HOST}
      resolver={resolver}
      bubbles={bubbles}
      uiScale={uiScale}
      selectedBubbleId={selectedBubbleId}
      onSelectedBubbleIdChange={onSelectedBubbleIdChange}
      onBubbleContextMenu={onBubbleContextMenu}
      onToggleSpeechBubbleCollapsed={onToggleSpeechBubbleCollapsed}
      collapsedBubbleIds={collapsedBubbleIds}
      bubblesHidden={bubblesHidden}
      linkMode={linkMode}
      chartRetargetContext={chartRetargetContext}
      retargetStaticCandidates={
        chartRetargetContext?.bodyStaticCandidates ?? []
      }
      canEditDocument={canEditDocument}
      speechBubbleEditingId={speechBubbleEditingId}
      speechBubbleEditDraftText={speechBubbleEditDraftText}
      onSpeechBubbleEditDraftChange={onSpeechBubbleEditDraftChange}
      speechBubbleEditEscapeRestoreRef={speechBubbleEditEscapeRestoreRef}
      onCommitSpeechBubbleTextEdit={onCommitSpeechBubbleTextEdit}
      onCancelSpeechBubbleTextEdit={onCancelSpeechBubbleTextEdit}
      onCommitSpeechBubbleRetarget={onCommitSpeechBubbleRetarget}
      onCommitSpeechBubbleMove={onCommitSpeechBubbleMove}
      onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
      rowRetargetCandidates={rowRetargetCandidates}
      tailKeyPrefix="chart-tail-"
    />
  );
}