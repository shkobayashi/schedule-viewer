import { useMemo } from "react";
import { SpeechBubbleLayer, type SpeechBubbleKindResolver } from "./SpeechBubbleLayer";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../model/types";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  chartLinkSpeechBubbles,
  layoutVisibleChartLinkBubblePaints,
} from "../model/chartLinkBubbleLayout";
import type { RowRetargetCandidate } from "../model/bubbleLayout";
import type { TimelineLinkPolyline } from "../model/timelineLinkPolylines";
import type { ScheduleId, SpeechBubble } from "../model/types";

const CHART_LINK_BUBBLE_HOST = {
  overlayClassName: "chart-link-bubbles-overlay",
  marker: "data-chart-link-bubble" as const,
  roundBoxOrigin: true,
  collapsedHasSidebarBubbleClass: false,
  emitAttachDataset: false,
  allowMove: false,
  allowResize: false,
  allowTextEdit: false,
};

type ChartLinkBubblesProps = {
  bubbles: readonly SpeechBubble[] | undefined;
  linkPolylines: readonly TimelineLinkPolyline[];
  scrollX: number;
  viewportWidth: number;
  viewportHeight: number;
  uiScale: number;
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
  onSpeechBubbleDraggingChange?: (dragging: boolean) => void;
  rowRetargetCandidates?: readonly RowRetargetCandidate[];
};

export function ChartLinkBubbles({
  bubbles,
  linkPolylines,
  scrollX,
  viewportWidth,
  viewportHeight,
  uiScale,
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
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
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
      onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
      rowRetargetCandidates={rowRetargetCandidates}
      tailKeyPrefix="chart-link-tail-"
    />
  );
}