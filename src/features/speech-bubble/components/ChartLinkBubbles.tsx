import { useMemo, type MutableRefObject } from "react";
import { SpeechBubbleLayer, type SpeechBubbleKindResolver } from "./SpeechBubbleLayer";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../../../model/types";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  chartLinkSpeechBubbles,
  layoutVisibleChartLinkBubblePaints,
} from "../model/chartLinkBubbleLayout";
import type { BubbleSnapAnchor } from "../model/bubbleSnapAnchor";
import type { TimelineLinkPolyline } from "../../../model/timelineLinkPolylines";
import type { BubbleBorderWidth } from "../../../model/viewPreferences";
import type { ScheduleId, SpeechBubble } from "../../../model/types";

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

type ChartLinkBubblesProps = {
  bubbles: readonly SpeechBubble[] | undefined;
  linkPolylines: readonly TimelineLinkPolyline[];
  scrollX: number;
  viewportWidth: number;
  viewportHeight: number;
  uiScale: number;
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
}: ChartLinkBubblesProps) {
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
    <SpeechBubbleLayer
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
    />
  );
}