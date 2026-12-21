import { useMemo, type MutableRefObject } from "react";
import { SpeechBubbleLayer, type SpeechBubbleKindResolver } from "./SpeechBubbleLayer";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../../../model/types";
import {
  chartMilestoneBubbleLayoutEnvFromBand,
  chartMilestoneSpeechBubbles,
  layoutVisibleChartMilestoneBubblePaints,
} from "../model/chartMilestoneBubbleLayout";
import type { BubbleSnapAnchor } from "../model/bubbleSnapAnchor";
import type { MilestoneBandLayout } from "../../../model/milestones";
import type { BubbleBorderWidth } from "../../../model/viewPreferences";
import type { Milestone, ScheduleId, SpeechBubble } from "../../../model/types";

const CHART_MILESTONE_BUBBLE_HOST = {
  overlayClassName: "chart-milestone-bubbles-overlay",
  marker: "data-chart-milestone-bubble" as const,
  roundBoxOrigin: false,
  collapsedHasSidebarBubbleClass: false,
  emitAttachDataset: false,
  allowMove: true,
  allowResize: true,
  allowTextEdit: true,
};

type ChartMilestoneBubblesProps = {
  bubbles: readonly SpeechBubble[] | undefined;
  bandLayout: MilestoneBandLayout;
  milestones: readonly Milestone[];
  bandHeight: number;
  scrollX: number;
  viewportWidth: number;
  uiScale: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  diamondSize: number;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  setSelectedBubbleIds?: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection?: () => void;
  restoreTaskSelection?: (ids: readonly ScheduleId[]) => void;
  commandKey?: boolean;
  onSelectedBubbleIdChange: (bubbleId: ScheduleId | null) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  linkMode?: boolean;
  chartRetargetContext?: ChartBubbleRetargetContext | null;
  canEditDocument?: boolean;
  speechBubbleEditingId?: ScheduleId | null;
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
  onCommitSpeechBubbleWidth?: (
    bubbleId: ScheduleId,
    width: number,
    dx?: number,
  ) => void;
  onSpeechBubbleDraggingChange?: (dragging: boolean) => void;
  rowRetargetCandidates?: readonly BubbleSnapAnchor[];
  onCommitSpeechBubbleText?: (bubbleId: ScheduleId, text: string) => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  hoveredBubbleIdRef?: MutableRefObject<ScheduleId | null>;
  bubbleBorderWidth?: BubbleBorderWidth;
};

export function ChartMilestoneBubbles({
  bubbles,
  bandLayout,
  milestones,
  bandHeight,
  scrollX,
  viewportWidth,
  uiScale,
  pxPerDay,
  dateToX,
  diamondSize,
  selectedBubbleId,
  selectedBubbleIds,
  selectedTaskIds,
  setSelectedBubbleIds,
  clearTaskSelection,
  restoreTaskSelection,
  commandKey,
  onSelectedBubbleIdChange,
  onBubbleContextMenu,
  onToggleSpeechBubbleCollapsed,
  collapsedBubbleIds = new Set(),
  bubblesHidden = false,
  linkMode = false,
  chartRetargetContext = null,
  canEditDocument = false,
  speechBubbleEditingId = null,
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onCommitSpeechBubbleWidth,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
  onCommitSpeechBubbleText,
  requestEditBubbleId = null,
  onRequestEditBubbleConsumed,
  onEditingBubbleIdChange,
  hoveredBubbleIdRef,
  bubbleBorderWidth = "standard",
}: ChartMilestoneBubblesProps) {
  const layoutEnv = useMemo(
    () =>
      chartMilestoneBubbleLayoutEnvFromBand({
        bandLayout,
        milestones,
        scrollX,
        viewportWidth,
        scale: uiScale,
        pxPerDay,
        dateToX,
        diamondSize,
        collapsedBubbleIds,
        bubblesHidden,
        bandVisible: bandHeight > 0,
        measuredHeightFor: () => Math.max(24 * uiScale, 20 * uiScale),
      }),
    [
      bandHeight,
      bandLayout,
      bubblesHidden,
      collapsedBubbleIds,
      dateToX,
      diamondSize,
      milestones,
      pxPerDay,
      scrollX,
      uiScale,
      viewportWidth,
    ],
  );

  const resolver = useMemo((): SpeechBubbleKindResolver => {
    return {
      select: chartMilestoneSpeechBubbles,
      layout: (bubbleList, measuredHeightFor) => {
        const env = {
          ...layoutEnv,
          measuredHeightFor,
        };
        const map = layoutVisibleChartMilestoneBubblePaints(bubbleList, env);
        return [...map.values()];
      },
    };
  }, [layoutEnv]);

  return (
    <SpeechBubbleLayer
      host={CHART_MILESTONE_BUBBLE_HOST}
      resolver={resolver}
      bubbles={bubbles}
      uiScale={uiScale}
      selectedBubbleId={selectedBubbleId}
      selectedBubbleIds={selectedBubbleIds}
      selectedTaskIds={selectedTaskIds}
      setSelectedBubbleIds={setSelectedBubbleIds}
      clearTaskSelection={clearTaskSelection}
      restoreTaskSelection={restoreTaskSelection}
      commandKey={commandKey}
      onSelectedBubbleIdChange={onSelectedBubbleIdChange}
      onBubbleContextMenu={onBubbleContextMenu}
      onToggleSpeechBubbleCollapsed={onToggleSpeechBubbleCollapsed}
      collapsedBubbleIds={collapsedBubbleIds}
      bubblesHidden={bubblesHidden}
      linkMode={linkMode}
      chartRetargetContext={chartRetargetContext}
      retargetStaticCandidates={
        chartRetargetContext?.bandStaticCandidates ?? []
      }
      canEditDocument={canEditDocument}
      speechBubbleEditingId={speechBubbleEditingId}
      onCommitSpeechBubbleRetarget={onCommitSpeechBubbleRetarget}
      onCommitSpeechBubbleMove={onCommitSpeechBubbleMove}
      onCommitSpeechBubbleWidth={onCommitSpeechBubbleWidth}
      onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
      rowRetargetCandidates={rowRetargetCandidates}
      tailKeyPrefix="chart-ms-tail-"
      layerVisible={bandHeight > 0}
      onCommitSpeechBubbleText={onCommitSpeechBubbleText}
      requestEditBubbleId={requestEditBubbleId}
      onRequestEditBubbleConsumed={onRequestEditBubbleConsumed}
      onEditingBubbleIdChange={onEditingBubbleIdChange}
      hoveredBubbleIdRef={hoveredBubbleIdRef}
      bubbleBorderWidth={bubbleBorderWidth}
    />
  );
}