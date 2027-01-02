// 責務: 棒・菱形・繋がりのホストが共通で使う操作 props を層へ渡す。

import type { MutableRefObject } from "react";
import {
  SpeechBubbleLayer,
  type SpeechBubbleHost,
  type SpeechBubbleKindResolver,
} from "./SpeechBubbleLayer";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleSnapAnchor } from "../model/bubbleSnapAnchor";
import type { BubbleBorderWidth } from "../../settings/model/viewPreferences";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

/** 棒・菱形・繋がりのチャートホストが共通で受け取る操作系 props。 */
export type ChartSpeechBubbleHostInteractionProps = {
  bubbles: readonly SpeechBubble[] | undefined;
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
  onBubbleHeightMeasured?: (bubbleId: ScheduleId, height: number) => void;
};

export type ChartSpeechBubbleLayerProps = ChartSpeechBubbleHostInteractionProps & {
  host: SpeechBubbleHost;
  resolver: SpeechBubbleKindResolver;
  tailKeyPrefix: string;
  retargetStaticCandidates?: readonly BubbleSnapAnchor[];
  layerVisible?: boolean;
};

/** チャート各ホストから `SpeechBubbleLayer` へ共通の操作 props を渡す。 */
export function ChartSpeechBubbleLayer({
  host,
  resolver,
  tailKeyPrefix,
  retargetStaticCandidates,
  layerVisible,
  bubbles,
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
  collapsedBubbleIds,
  bubblesHidden,
  linkMode,
  chartRetargetContext,
  canEditDocument,
  speechBubbleEditingId,
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onCommitSpeechBubbleWidth,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates,
  onCommitSpeechBubbleText,
  requestEditBubbleId,
  onRequestEditBubbleConsumed,
  onEditingBubbleIdChange,
  hoveredBubbleIdRef,
  bubbleBorderWidth,
  onBubbleHeightMeasured,
}: ChartSpeechBubbleLayerProps) {
  return (
    <SpeechBubbleLayer
      host={host}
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
      retargetStaticCandidates={retargetStaticCandidates}
      canEditDocument={canEditDocument}
      speechBubbleEditingId={speechBubbleEditingId}
      onCommitSpeechBubbleRetarget={onCommitSpeechBubbleRetarget}
      onCommitSpeechBubbleMove={onCommitSpeechBubbleMove}
      onCommitSpeechBubbleWidth={onCommitSpeechBubbleWidth}
      onSpeechBubbleDraggingChange={onSpeechBubbleDraggingChange}
      rowRetargetCandidates={rowRetargetCandidates}
      tailKeyPrefix={tailKeyPrefix}
      layerVisible={layerVisible}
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