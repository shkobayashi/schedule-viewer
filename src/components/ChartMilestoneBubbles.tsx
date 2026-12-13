import { useCallback, useMemo, useRef, useState } from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import { SpeechBubbleBox } from "./SpeechBubbleBox";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../model/types";
import {
  chartMilestoneBubbleLayoutEnvFromBand,
  chartMilestoneSpeechBubbles,
  layoutVisibleChartMilestoneBubblePaints,
} from "../model/chartMilestoneBubbleLayout";
import {
  sidebarBubbleDisplayBox,
  type RowRetargetCandidate,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import type { MilestoneBandLayout } from "../model/milestones";
import type { Milestone, ScheduleId, SpeechBubble } from "../model/types";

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
  onSpeechBubbleDraggingChange?: (dragging: boolean) => void;
  rowRetargetCandidates?: readonly RowRetargetCandidate[];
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
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
}: ChartMilestoneBubblesProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [, bumpMeasure] = useState(0);

  const list = useMemo(() => chartMilestoneSpeechBubbles(bubbles), [bubbles]);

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
        measuredHeightFor: (bubble) =>
          heightByIdRef.current.get(bubble.id) ??
          Math.max(24 * uiScale, 20 * uiScale),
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

  const paintLayouts = useMemo(() => {
    const map = layoutVisibleChartMilestoneBubblePaints(list, layoutEnv);
    return [...map.values()];
  }, [layoutEnv, list]);

  const selectBubble = useCallback(
    (bubbleId: ScheduleId) => {
      onSelectedBubbleIdChange(bubbleId);
    },
    [onSelectedBubbleIdChange],
  );

  if (bubblesHidden || bandHeight <= 0 || paintLayouts.length === 0) {
    return null;
  }

  return (
    <div
      ref={overlayRef}
      className="chart-milestone-bubbles-overlay"
      aria-hidden={linkMode}
    >
      <svg className="sidebar-bubbles-tails" aria-hidden>
        {paintLayouts.map((layout) => {
          if (collapsedBubbleIds.has(layout.bubble.id)) return null;
          return (
            <line
              key={`chart-ms-tail-${layout.bubble.id}`}
              x1={layout.anchorPoint.x}
              y1={layout.anchorPoint.y}
              x2={layout.tailEnd.x}
              y2={layout.tailEnd.y}
              className="sidebar-bubble-tail"
            />
          );
        })}
      </svg>
      {paintLayouts.map((layout) => {
        const bubble = layout.bubble;
        const collapsed = collapsedBubbleIds.has(bubble.id);
        const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
        const chrome = speechBubbleChromeStyle(bubble);
        const textTypography = speechBubbleTextTypography(bubble, uiScale);
        return (
          <SpeechBubbleBox
            key={bubble.id}
            bubbleId={bubble.id}
            bubbleText={bubble.text}
            collapsed={collapsed}
            selected={selectedBubbleId === bubble.id}
            boxLeft={displayBox.left}
            boxTop={displayBox.top}
            boxWidth={displayBox.width}
            boxHeight={displayBox.height}
            chromeStyle={chrome}
            marker="data-chart-milestone-bubble"
            roundBoxOrigin={false}
            collapsedHasSidebarBubbleClass={false}
            emitAttachDataset={false}
            linkMode={linkMode}
            shellTypography={{
              fontSize: textTypography.fontSize,
              fontWeight: textTypography.fontWeight,
              lineHeight: textTypography.lineHeight,
            }}
            hasCustomFill={chrome.backgroundColor != null}
            shellColor={chrome.color ?? undefined}
            onToggleCollapsed={(id) => onToggleSpeechBubbleCollapsed?.(id)}
            onSelect={selectBubble}
            onBubbleContextMenu={onBubbleContextMenu}
          >
            <div
              className="sidebar-bubble-body"
              ref={(node) => {
                if (node == null) return;
                const height = node.getBoundingClientRect().height;
                const prev = heightByIdRef.current.get(bubble.id);
                if (prev === height) return;
                heightByIdRef.current.set(bubble.id, height);
                bumpMeasure((value) => value + 1);
              }}
              style={
                chrome.backgroundColor != null
                  ? { backgroundColor: chrome.backgroundColor }
                  : undefined
              }
            >
              {bubble.text}
            </div>
          </SpeechBubbleBox>
        );
      })}
      {chartRetargetContext != null && onCommitSpeechBubbleRetarget != null ? (
        <ChartBubbleRetargetChrome
          overlayRef={overlayRef}
          paints={paintLayouts}
          allChartPaints={chartRetargetContext.allChartPaints}
          staticCandidates={chartRetargetContext.bandStaticCandidates}
          rowRetargetCandidates={rowRetargetCandidates}
          bubbles={bubbles}
          selectedBubbleId={selectedBubbleId}
          collapsedBubbleIds={collapsedBubbleIds}
          uiScale={uiScale}
          canEditDocument={canEditDocument}
          linkMode={linkMode}
          bubblesHidden={bubblesHidden}
          speechBubbleEditingId={speechBubbleEditingId}
          onCommitRetarget={onCommitSpeechBubbleRetarget}
          onDraggingChange={onSpeechBubbleDraggingChange}
        />
      ) : null}
    </div>
  );
}