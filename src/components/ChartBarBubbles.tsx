import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import { SpeechBubbleBox } from "./SpeechBubbleBox";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../model/types";
import {
  chartBarBubbleLayoutEnvFromTimeline,
  chartBarSpeechBubbles,
  layoutVisibleChartBarBubblePaints,
} from "../model/chartBarBubbleLayout";
import {
  pointerDeltaToUnscaled,
  sidebarBubbleDisplayBox,
  type RowRetargetCandidate,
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
            marker="data-chart-bar-bubble"
            roundBoxOrigin={false}
            collapsedHasSidebarBubbleClass={false}
            emitAttachDataset={true}
            attachSide={bubble.attach.side}
            attachRatio={bubble.attach.ratio}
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
              onPointerDown={(event) => beginMove(bubble, event)}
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
          staticCandidates={chartRetargetContext.bodyStaticCandidates}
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