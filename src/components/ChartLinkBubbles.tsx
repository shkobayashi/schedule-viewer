import { useCallback, useMemo, useRef, useState } from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../model/types";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  chartLinkSpeechBubbles,
  layoutVisibleChartLinkBubblePaints,
} from "../model/chartLinkBubbleLayout";
import {
  bubbleBorderWidthCss,
  type BubbleBorderWidthStep,
} from "../model/bubbleBorderWidth";
import {
  sidebarBubbleDisplayBox,
  type RowRetargetCandidate,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import type { TimelineLinkPolyline } from "../model/timelineLinkPolylines";
import type { ScheduleId, SpeechBubble } from "../model/types";

type ChartLinkBubblesProps = {
  bubbles: readonly SpeechBubble[] | undefined;
  linkPolylines: readonly TimelineLinkPolyline[];
  scrollX: number;
  viewportWidth: number;
  viewportHeight: number;
  uiScale: number;
  bubbleBorderWidth?: BubbleBorderWidthStep;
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

export function ChartLinkBubbles({
  bubbles,
  linkPolylines,
  scrollX,
  viewportWidth,
  viewportHeight,
  uiScale,
  bubbleBorderWidth = "normal",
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
}: ChartLinkBubblesProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [, bumpMeasure] = useState(0);

  const list = useMemo(() => chartLinkSpeechBubbles(bubbles), [bubbles]);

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
        measuredHeightFor: (bubble) =>
          heightByIdRef.current.get(bubble.id) ??
          Math.max(24 * uiScale, 20 * uiScale),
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

  const paintLayouts = useMemo(() => {
    const map = layoutVisibleChartLinkBubblePaints(list, layoutEnv);
    return [...map.values()];
  }, [layoutEnv, list]);

  const selectBubble = useCallback(
    (bubbleId: ScheduleId) => {
      onSelectedBubbleIdChange(bubbleId);
    },
    [onSelectedBubbleIdChange],
  );

  if (bubblesHidden || paintLayouts.length === 0) return null;

  const bubbleBorderCss = bubbleBorderWidthCss(bubbleBorderWidth, uiScale);

  return (
    <div
      ref={overlayRef}
      className="chart-link-bubbles-overlay"
      aria-hidden={linkMode}
    >
      <svg className="sidebar-bubbles-tails" aria-hidden>
        {paintLayouts.map((layout) => {
          if (collapsedBubbleIds.has(layout.bubble.id)) return null;
          return (
            <line
              key={`chart-link-tail-${layout.bubble.id}`}
              x1={layout.anchorPoint.x}
              y1={layout.anchorPoint.y}
              x2={layout.tailEnd.x}
              y2={layout.tailEnd.y}
              className="sidebar-bubble-tail"
              style={{ strokeWidth: bubbleBorderCss.strokeWidth }}
            />
          );
        })}
      </svg>
      {paintLayouts.map((layout) =>
        renderBubbleShell({
          layout,
          collapsed: collapsedBubbleIds.has(layout.bubble.id),
          selected: selectedBubbleId === layout.bubble.id,
          uiScale,
          boxBorderWidth: bubbleBorderCss.borderWidth,
          onSelect: selectBubble,
          onBubbleContextMenu,
          onToggleSpeechBubbleCollapsed,
          remeasure: (id, height) => {
            const prev = heightByIdRef.current.get(id);
            if (prev === height) return;
            heightByIdRef.current.set(id, height);
            bumpMeasure((value) => value + 1);
          },
          linkMode,
        }),
      )}
      {chartRetargetContext != null && onCommitSpeechBubbleRetarget != null ? (
        <ChartBubbleRetargetChrome
          overlayRef={overlayRef}
          paints={paintLayouts}
          allChartPaints={chartRetargetContext.allChartPaints}
          staticCandidates={chartRetargetContext.bodyStaticCandidates}
          rowRetargetCandidates={rowRetargetCandidates}
          bubbles={bubbles}
          selectedBubbleId={selectedBubbleId}
          collapsedBubbleIds={collapsedBubbleIds}
          uiScale={uiScale}
          bubbleBorderWidth={bubbleBorderWidth}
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

function renderBubbleShell(params: {
  layout: SidebarBubblePaintLayout;
  collapsed: boolean;
  selected: boolean;
  uiScale: number;
  boxBorderWidth: string;
  onSelect: (id: ScheduleId) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  remeasure: (id: ScheduleId, height: number) => void;
  linkMode: boolean;
}) {
  const { layout, collapsed, selected, uiScale } = params;
  const bubble = layout.bubble;
  const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
  const boxLeft = Math.round(displayBox.left);
  const boxTop = Math.round(displayBox.top);
  const chrome = speechBubbleChromeStyle(bubble);

  if (collapsed) {
    return (
      <button
        key={bubble.id}
        type="button"
        data-bubble-id={bubble.id}
        data-chart-link-bubble=""
        title={bubble.text}
        tabIndex={-1}
        className={`sidebar-bubble-toggle sidebar-bubble-collapsed-marker${
          selected ? " selected" : ""
        }`}
        style={{
          left: boxLeft,
          top: boxTop,
          width: displayBox.width,
          height: displayBox.height,
          borderStyle: "solid",
          borderColor: "var(--border)",
          borderWidth: "1px",
          ...chrome,
        }}
        aria-expanded={false}
        aria-label="吹き出しを展開"
        onClick={(event) => {
          event.stopPropagation();
          params.onToggleSpeechBubbleCollapsed?.(bubble.id);
        }}
        onContextMenu={(event) => {
          if (params.linkMode) return;
          event.preventDefault();
          event.stopPropagation();
          params.onSelect(bubble.id);
          params.onBubbleContextMenu(bubble.id, event.clientX, event.clientY);
        }}
      >
        +
      </button>
    );
  }

  const textTypography = speechBubbleTextTypography(bubble, uiScale);
  return (
    <div
      key={bubble.id}
      data-bubble-id={bubble.id}
      data-chart-link-bubble=""
      className={`sidebar-bubble${selected ? " selected" : ""}${
        chrome.backgroundColor != null ? " sidebar-bubble--custom-fill" : ""
      }`}
      style={{
        left: boxLeft,
        top: boxTop,
        width: displayBox.width,
        borderStyle: "solid",
        borderColor: "var(--border)",
        borderWidth: params.boxBorderWidth,
        fontSize: textTypography.fontSize,
        fontWeight: textTypography.fontWeight,
        lineHeight: textTypography.lineHeight,
        ...(chrome.color != null ? { color: chrome.color } : {}),
      }}
      onPointerDown={(event) => {
        if (params.linkMode) return;
        event.stopPropagation();
        params.onSelect(bubble.id);
      }}
      onContextMenu={(event) => {
        if (params.linkMode) return;
        event.preventDefault();
        event.stopPropagation();
        params.onSelect(bubble.id);
        params.onBubbleContextMenu(bubble.id, event.clientX, event.clientY);
      }}
    >
      <div
        className="sidebar-bubble-body"
        ref={(node) => {
          if (node == null) return;
          params.remeasure(bubble.id, node.getBoundingClientRect().height);
        }}
        style={
          chrome.backgroundColor != null
            ? { backgroundColor: chrome.backgroundColor }
            : undefined
        }
      >
        {bubble.text}
      </div>
      <button
        type="button"
        className="sidebar-bubble-toggle"
        tabIndex={-1}
        aria-expanded={true}
        aria-label="吹き出しを畳む"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          params.onToggleSpeechBubbleCollapsed?.(bubble.id);
        }}
      >
        {"\u2212"}
      </button>
    </div>
  );
}