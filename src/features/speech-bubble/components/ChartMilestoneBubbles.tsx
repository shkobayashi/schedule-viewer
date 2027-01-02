// 責務: マイルストン菱形の吹き出しについて、横位置を ChartSpace の dateToViewportX から取り、菱形専用の位置計算とデータを共通層へ渡す。

import { useMemo } from "react";
import { useChartSpace } from "../../../shared/chart-space/components/useChartSpace";
import type { SpeechBubbleKindResolver } from "./SpeechBubbleLayer";
import {
  ChartSpeechBubbleLayer,
  type ChartSpeechBubbleHostInteractionProps,
} from "./chartSpeechBubbleHostProps";
import {
  chartMilestoneBubbleLayoutEnvFromBand,
  chartMilestoneSpeechBubbles,
  layoutVisibleChartMilestoneBubblePaints,
} from "../model/chartMilestoneBubbleLayout";
import type { MilestoneBandLayout } from "../../milestone/model/milestoneBandLayout";
import type { Milestone } from "../../../core/schedule/types";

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

type ChartMilestoneBubblesProps = ChartSpeechBubbleHostInteractionProps & {
  bandLayout: MilestoneBandLayout;
  milestones: readonly Milestone[];
  bandHeight: number;
  scrollX: number;
  viewportWidth: number;
  pxPerDay: number;
  origin: Date;
  diamondSize: number;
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
  origin,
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
  onBubbleHeightMeasured,
}: ChartMilestoneBubblesProps) {
  const { dateToViewportX } = useChartSpace();
  const layoutEnv = useMemo(
    () =>
      chartMilestoneBubbleLayoutEnvFromBand({
        bandLayout,
        milestones,
        scrollX,
        viewportWidth,
        scale: uiScale,
        pxPerDay,
        origin,
        dateToViewportX,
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
      dateToViewportX,
      diamondSize,
      milestones,
      origin,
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
    <ChartSpeechBubbleLayer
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
      onBubbleHeightMeasured={onBubbleHeightMeasured}
    />
  );
}