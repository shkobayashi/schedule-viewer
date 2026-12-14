import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../model/types";
import {
  chartBarBubbleLayoutEnvFromTimeline,
  chartBarSpeechBubbles,
  layoutVisibleChartBarBubblePaints,
} from "../model/chartBarBubbleLayout";
import {
  bubbleBorderWidthCss,
  type BubbleBorderWidthStep,
} from "../model/bubbleBorderWidth";
import {
  pointerDeltaToUnscaled,
  sidebarBubbleDisplayBox,
  type RowRetargetCandidate,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import type { TimelineLiveAnchor } from "../model/timelineLiveAnchors";
import type { StickyLayout } from "../model/stickyRows";
import type { ScheduleId, SpeechBubble, VisibleRow } from "../model/types";

const BUBBLE_MOVE_THRESHOLD_PX = 3;

type MoveDrag = {
  bubbleId: ScheduleId;
  pointerId: number;
  startX: number;
  startY: number;
  startDx: number;
  startDy: number;
  nextDx: number;
  nextDy: number;
  moved: boolean;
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
  bubbleBorderWidth?: BubbleBorderWidthStep;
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
  bubbleBorderWidth = "normal",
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
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
}: ChartBarBubblesProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const moveDragRef = useRef<MoveDrag | null>(null);
  const [, bumpMeasure] = useState(0);
  const [liveDxDy, setLiveDxDy] = useState<{
    id: ScheduleId;
    dx: number;
    dy: number;
  } | null>(null);

  const list = useMemo(() => chartBarSpeechBubbles(bubbles), [bubbles]);
  const layoutList = useMemo(
    () =>
      list.map((bubble) => ({
        ...bubble,
        dx: liveDxDy?.id === bubble.id ? liveDxDy.dx : bubble.dx,
        dy: liveDxDy?.id === bubble.id ? liveDxDy.dy : bubble.dy,
      })),
    [list, liveDxDy],
  );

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
        measuredHeightFor: (bubble) =>
          heightByIdRef.current.get(bubble.id) ??
          Math.max(24 * uiScale, 20 * uiScale),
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

  const paintLayouts = useMemo(() => {
    const map = layoutVisibleChartBarBubblePaints(layoutList, layoutEnv);
    return [...map.values()];
  }, [layoutEnv, layoutList]);

  const selectBubble = useCallback(
    (bubbleId: ScheduleId) => {
      onSelectedBubbleIdChange(bubbleId);
    },
    [onSelectedBubbleIdChange],
  );

  const finishMoveDrag = useCallback(
    (pointerId?: number) => {
      const drag = moveDragRef.current;
      if (drag == null) return;
      if (pointerId != null && drag.pointerId !== pointerId) return;
      moveDragRef.current = null;
      onSpeechBubbleDraggingChange?.(false);
      const bubble = list.find((item) => item.id === drag.bubbleId);
      if (bubble == null || onCommitSpeechBubbleMove == null) {
        setLiveDxDy(null);
        return;
      }
      const touchOrder =
        drag.moved || list[list.length - 1]?.id !== bubble.id;
      if (drag.moved) {
        onCommitSpeechBubbleMove(
          bubble.id,
          drag.nextDx,
          drag.nextDy,
          touchOrder,
        );
      } else if (touchOrder) {
        onCommitSpeechBubbleMove(bubble.id, bubble.dx, bubble.dy, true);
      }
      setLiveDxDy(null);
    },
    [list, onCommitSpeechBubbleMove, onSpeechBubbleDraggingChange],
  );

  const applyMovePointer = useCallback(
    (clientX: number, clientY: number, pointerId: number) => {
      const drag = moveDragRef.current;
      if (drag == null || drag.pointerId !== pointerId) return;
      const deltaX = clientX - drag.startX;
      const deltaY = clientY - drag.startY;
      if (
        !drag.moved &&
        Math.hypot(deltaX, deltaY) >= BUBBLE_MOVE_THRESHOLD_PX
      ) {
        drag.moved = true;
      }
      const nextDx =
        drag.startDx + pointerDeltaToUnscaled(deltaX, uiScale);
      const nextDy =
        drag.startDy + pointerDeltaToUnscaled(deltaY, uiScale);
      drag.nextDx = nextDx;
      drag.nextDy = nextDy;
      if (drag.moved) {
        setLiveDxDy({ id: drag.bubbleId, dx: nextDx, dy: nextDy });
      }
    },
    [uiScale],
  );

  const beginMove = useCallback(
    (bubble: SpeechBubble, event: ReactPointerEvent<HTMLElement>) => {
      if (collapsedBubbleIds.has(bubble.id)) return;
      if (!canEditDocument || speechBubbleEditingId != null) return;
      if (onCommitSpeechBubbleMove == null) return;
      if (event.button !== 0) return;
      event.stopPropagation();
      selectBubble(bubble.id);
      const startDx =
        liveDxDy?.id === bubble.id ? liveDxDy.dx : bubble.dx;
      const startDy =
        liveDxDy?.id === bubble.id ? liveDxDy.dy : bubble.dy;
      moveDragRef.current = {
        bubbleId: bubble.id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startDx,
        startDy,
        nextDx: startDx,
        nextDy: startDy,
        moved: false,
      };
      onSpeechBubbleDraggingChange?.(true);
      if ("setPointerCapture" in event.currentTarget) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    },
    [
      canEditDocument,
      collapsedBubbleIds,
      liveDxDy,
      onCommitSpeechBubbleMove,
      onSpeechBubbleDraggingChange,
      selectBubble,
      speechBubbleEditingId,
    ],
  );

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      applyMovePointer(event.clientX, event.clientY, event.pointerId);
    };
    const onPointerUp = (event: PointerEvent) => {
      finishMoveDrag(event.pointerId);
    };
    const onPointerCancel = (event: PointerEvent) => {
      finishMoveDrag(event.pointerId);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
    };
  }, [applyMovePointer, finishMoveDrag]);

  if (bubblesHidden || paintLayouts.length === 0) return null;

  const bubbleBorderCss = bubbleBorderWidthCss(bubbleBorderWidth, uiScale);

  return (
    <div
      ref={overlayRef}
      className="chart-bar-bubbles-overlay"
      aria-hidden={linkMode}
    >
      <svg className="sidebar-bubbles-tails" aria-hidden>
        {paintLayouts.map((layout) => {
          if (collapsedBubbleIds.has(layout.bubble.id)) return null;
          return (
            <line
              key={`chart-tail-${layout.bubble.id}`}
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
          onBeginMove: beginMove,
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
  onBeginMove?: (
    bubble: SpeechBubble,
    event: ReactPointerEvent<HTMLElement>,
  ) => void;
  remeasure: (id: ScheduleId, height: number) => void;
  linkMode: boolean;
}) {
  const { layout, collapsed, selected, uiScale } = params;
  const bubble = layout.bubble;
  const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
  const chrome = speechBubbleChromeStyle(bubble);

  if (collapsed) {
    return (
      <button
        key={bubble.id}
        type="button"
        data-bubble-id={bubble.id}
        data-chart-bar-bubble=""
        data-attach-side={bubble.attach.side}
        data-attach-ratio={String(bubble.attach.ratio)}
        title={bubble.text}
        tabIndex={-1}
        className={`sidebar-bubble-toggle sidebar-bubble-collapsed-marker${
          selected ? " selected" : ""
        }`}
        style={{
          left: displayBox.left,
          top: displayBox.top,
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
      data-chart-bar-bubble=""
      data-attach-side={bubble.attach.side}
      data-attach-ratio={String(bubble.attach.ratio)}
      className={`sidebar-bubble${selected ? " selected" : ""}${
        chrome.backgroundColor != null ? " sidebar-bubble--custom-fill" : ""
      }`}
      style={{
        left: displayBox.left,
        top: displayBox.top,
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
        onPointerDown={(event) => params.onBeginMove?.(bubble, event)}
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