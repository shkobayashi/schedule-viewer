// 責務: 前後線と繋がり線の吹き出しについて、表示座標の錨を受け取り線専用の位置計算とデータを共通層へ渡す。

import { useMemo } from "react";
import { useChartSpace } from "../../../shared/chart-space/components/useChartSpace";
import type { SpeechBubbleKindResolver } from "./SpeechBubbleLayer";
import {
  ChartSpeechBubbleLayer,
  type ChartSpeechBubbleHostInteractionProps,
} from "./chartSpeechBubbleHostProps";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  chartLinkSpeechBubbles,
  layoutVisibleChartLinkBubblePaints,
} from "../model/chartLinkBubbleLayout";
import type { TimelineLinkPolyline } from "../../dependency-line/model/timelineLinkPolylines";

const CHART_LINK_BUBBLE_HOST = {
  overlayClassName: "chart-link-bubbles-overlay",
  marker: "data-chart-link-bubble" as const,
  roundBoxOrigin: true,
  collapsedHasSidebarBubbleClass: false,
  emitAttachDataset: false,
  allowMove: true,
  allowResize: true,
  allowTextEdit: true,
};

type ChartLinkBubblesProps = ChartSpeechBubbleHostInteractionProps & {
  linkPolylines: readonly TimelineLinkPolyline[];
  scrollX: number;
  viewportWidth: number;
  viewportHeight: number;
};

export function ChartLinkBubbles({
  bubbles,
  linkPolylines,
  scrollX,
  viewportWidth,
  viewportHeight,
  uiScale,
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
}: ChartLinkBubblesProps) {
  useChartSpace();
  // linkPolylines の points の x はチャート表示座標（scrollX 適用済み）。日付×pxPerDay や scrollX の引き算で x を作り直さない。
  const layoutEnv = useMemo(
    () =>
      chartLinkBubbleLayoutEnvFromTimeline({
        linkPolylines,
        scrollX,
        viewportWidth,
        viewportHeight,
        scale: uiScale,
        collapsedBubbleIds,
        bubblesHidden,
        measuredHeightFor: () => Math.max(24 * uiScale, 20 * uiScale),
      }),
    [
      bubblesHidden,
      collapsedBubbleIds,
      linkPolylines,
      scrollX,
      uiScale,
      viewportHeight,
      viewportWidth,
    ],
  );

  const resolver = useMemo((): SpeechBubbleKindResolver => {
    return {
      select: chartLinkSpeechBubbles,
      layout: (bubbleList, measuredHeightFor) => {
        const env = {
          ...layoutEnv,
          measuredHeightFor,
        };
        const map = layoutVisibleChartLinkBubblePaints(bubbleList, env);
        return [...map.values()];
      },
    };
  }, [layoutEnv]);

  return (
    <ChartSpeechBubbleLayer
      host={CHART_LINK_BUBBLE_HOST}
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
        chartRetargetContext?.bodyStaticCandidates ?? []
      }
      canEditDocument={canEditDocument}
      speechBubbleEditingId={speechBubbleEditingId}
      onCommitSpeechBubbleRetarget={onCommitSpeechBubbleRetarget}
      onCommitSpeechBubbleMove={onCommitSpeechBubbleMove}
      onCommitSpeechBubbleWidth={onCommitSpeechBubbleWidth}
      onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
      rowRetargetCandidates={rowRetargetCandidates}
      tailKeyPrefix="chart-link-tail-"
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