// 責務: 尾の付け替え当たりと候補を描く。チャート上のドラッグ配線は hooks/useChartBubbleRetargetDrag.ts が受け持つ。

import { useCallback, useMemo, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { EXPLANATION_OVERLAY_CAPTURE_ATTR } from "../../mcp/model/captureMainForMcp";
import {
  bubbleRetargetHitSize,
  bubbleRetargetTailHitStrokeWidth,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  CHART_BUBBLE_RETARGET_CANDIDATE_SIZE_BASE,
  CHART_BUBBLE_RETARGET_HANDLE_SIZE_BASE,
  chartRetargetCandidateStyle,
  chartRetargetHandleStyle,
  isChartSpeechBubbleTarget,
  rootChartSpeechBubbleTarget,
  type BubbleSnapAnchor,
  type SidebarRetargetSnapHighlight,
} from "../model/chartBubbleRetarget";
import { speechBubblesById } from "../model/bubbleGraph";
import { noteSpeechBubblePointerGesture } from "../model/speechBubblePointerTrace";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
} from "../model/speechBubbleSelection";
import { useChartBubbleRetargetDrag } from "../hooks/useChartBubbleRetargetDrag";
import type { ChartStageRects } from "../../../shared/chart-space/model/chartDateScale";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

function chartRetargetCandidateStyleWithRound(
  x: number,
  y: number,
  uiScale: number,
  round = true,
): { left: number; top: number; width: number; height: number } {
  const size = CHART_BUBBLE_RETARGET_CANDIDATE_SIZE_BASE * uiScale;
  const left = x - size / 2;
  const top = y - size / 2;
  return {
    left: round ? Math.round(left) : left,
    top: round ? Math.round(top) : top,
    width: size,
    height: size,
  };
}

function chartRetargetHandleStyleWithRound(
  anchorPoint: { x: number; y: number },
  uiScale: number,
  round = true,
): { left: number; top: number; width: number; height: number } {
  const size = CHART_BUBBLE_RETARGET_HANDLE_SIZE_BASE * uiScale;
  const left = anchorPoint.x - size / 2;
  const top = anchorPoint.y - size / 2;
  return {
    left: round ? Math.round(left) : left,
    top: round ? Math.round(top) : top,
    width: size,
    height: size,
  };
}

export type SidebarControlledBubbleRetarget = {
  showRetargetHandle: boolean;
  retargetActive: boolean;
  retargetHighlight: SidebarRetargetSnapHighlight | null;
  retargetPreviewEnd: { x: number; y: number } | null;
  rowCandidates: readonly BubbleSnapAnchor[];
  bubbleCandidates: readonly BubbleSnapAnchor[];
  selectedLayout: SidebarBubblePaintLayout | null;
  selectedCollapsed: boolean;
  onBeginRetarget: (event: ReactPointerEvent<Element>) => void;
};

type ChartBubbleRetargetChromeProps = {
  overlayRef: RefObject<HTMLDivElement | null>;
  overlayClassName?: string;
  stageRects?: ChartStageRects;
  paints: readonly SidebarBubblePaintLayout[];
  allChartPaints: ReadonlyMap<ScheduleId, SidebarBubblePaintLayout>;
  staticCandidates: readonly BubbleSnapAnchor[];
  rowRetargetCandidates: readonly BubbleSnapAnchor[];
  bubbles: readonly SpeechBubble[] | undefined;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  setSelectedBubbleIds?: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection?: () => void;
  restoreTaskSelection?: (ids: readonly ScheduleId[]) => void;
  commandKey?: boolean;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  uiScale: number;
  tailPreviewStrokeWidth?: number;
  canEditDocument: boolean;
  linkMode: boolean;
  bubblesHidden: boolean;
  speechBubbleEditingId: ScheduleId | null;
  onCommitRetarget: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onDraggingChange?: (dragging: boolean) => void;
  sidebarControlled?: SidebarControlledBubbleRetarget;
  onTailHitPointerDown?: (
    layout: SidebarBubblePaintLayout,
    event: ReactPointerEvent<Element>,
  ) => void;
  onSelectBubble?: (bubbleId: ScheduleId | null) => void;
};

export function ChartBubbleRetargetChrome({
  overlayRef: _overlayRef,
  overlayClassName,
  stageRects,
  paints,
  allChartPaints,
  staticCandidates,
  rowRetargetCandidates,
  bubbles,
  selectedBubbleId,
  selectedBubbleIds: selectedBubbleIdsProp,
  selectedTaskIds = [],
  setSelectedBubbleIds: setSelectedBubbleIdsProp,
  clearTaskSelection = () => undefined,
  restoreTaskSelection = () => undefined,
  commandKey = false,
  collapsedBubbleIds,
  uiScale,
  tailPreviewStrokeWidth = 1.5,
  canEditDocument,
  linkMode,
  bubblesHidden,
  speechBubbleEditingId,
  onCommitRetarget,
  onDraggingChange,
  sidebarControlled,
  onTailHitPointerDown,
  onSelectBubble,
}: ChartBubbleRetargetChromeProps) {
  void _overlayRef;
  const selectedBubbleIds = useMemo(
    () =>
      selectedBubbleIdsProp ??
      (selectedBubbleId != null ? [selectedBubbleId] : []),
    [selectedBubbleId, selectedBubbleIdsProp],
  );
  const setSelectedBubbleIds = useCallback(
    (ids: ScheduleId[]) => {
      if (setSelectedBubbleIdsProp != null) {
        setSelectedBubbleIdsProp(ids);
        return;
      }
      onSelectBubble?.(ids.length === 1 ? ids[0]! : null);
    },
    [onSelectBubble, setSelectedBubbleIdsProp],
  );
  const soleSelectedId = soleSelectedBubbleId(selectedBubbleIds);

  const paintList = paints;
  const list = useMemo(() => bubbles ?? [], [bubbles]);

  const selectedLayout =
    soleSelectedId != null
      ? paintList.find((layout) => layout.bubble.id === soleSelectedId) ?? null
      : null;
  const selectedBubble =
    soleSelectedId != null
      ? list.find((item) => item.id === soleSelectedId) ?? null
      : null;
  const selectedCollapsed =
    soleSelectedId != null && collapsedBubbleIds.has(soleSelectedId);

  const selectedIsChartRoot = (() => {
    if (selectedBubble == null) return false;
    const root = rootChartSpeechBubbleTarget(
      selectedBubble,
      speechBubblesById(list),
    );
    return root != null && isChartSpeechBubbleTarget(root);
  })();

  const showRetargetHandle =
    canEditDocument &&
    !linkMode &&
    !bubblesHidden &&
    speechBubbleEditingId == null &&
    selectedLayout != null &&
    selectedIsChartRoot &&
    singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds);

  const chartDrag = useChartBubbleRetargetDrag({
    overlayClassName,
    stageRects,
    sidebarControlled,
    allChartPaints,
    staticCandidates,
    rowRetargetCandidates,
    list,
    selectedBubbleIds,
    selectedTaskIds,
    setSelectedBubbleIds,
    clearTaskSelection,
    restoreTaskSelection,
    commandKey,
    collapsedBubbleIds,
    uiScale,
    canEditDocument,
    linkMode,
    bubblesHidden,
    speechBubbleEditingId,
    onCommitRetarget,
    onDraggingChange,
    onTailHitPointerDown,
    renderShowRetargetHandle: showRetargetHandle,
  });

  const renderShowRetargetHandle =
    sidebarControlled?.showRetargetHandle ?? showRetargetHandle;
  const renderRetargetActive =
    sidebarControlled?.retargetActive ?? chartDrag.retargetActive;
  const renderRetargetHighlight =
    sidebarControlled?.retargetHighlight ?? chartDrag.retargetHighlight;
  const renderRetargetPreviewEnd =
    sidebarControlled?.retargetPreviewEnd ?? chartDrag.retargetPreviewEnd;
  const renderSelectedLayout =
    sidebarControlled?.selectedLayout ?? selectedLayout;
  const renderSelectedCollapsed =
    sidebarControlled?.selectedCollapsed ?? selectedCollapsed;
  const onRetargetPointerDown =
    sidebarControlled?.onBeginRetarget ?? null;

  const renderRowCandidateYOffset =
    sidebarControlled == null && renderRetargetActive
      ? chartDrag.renderRowCandidateYOffset
      : 0;

  const handleStyle =
    renderSelectedLayout != null
      ? sidebarControlled != null
        ? chartRetargetHandleStyleWithRound(
            renderSelectedLayout.anchorPoint,
            uiScale,
            false,
          )
        : chartRetargetHandleStyle(renderSelectedLayout.anchorPoint, uiScale)
      : null;

  const beginRetargetFromPointer = (event: ReactPointerEvent<Element>) => {
    if (event.button === 0 && renderSelectedLayout != null) {
      noteSpeechBubblePointerGesture(
        "press",
        event,
        renderSelectedLayout.bubble.id,
        "tail",
      );
    }
    if (onRetargetPointerDown != null) {
      onRetargetPointerDown(event);
      return;
    }
    if (renderSelectedLayout == null) return;
    chartDrag.beginRetargetFromPointer(
      renderSelectedLayout,
      renderSelectedCollapsed,
      event,
    );
  };

  const tailHitStrokeWidthForBubble = (bubbleId: ScheduleId) =>
    selectedBubbleIds.includes(bubbleId) &&
    (renderShowRetargetHandle || renderRetargetActive)
      ? bubbleRetargetTailHitStrokeWidth(uiScale)
      : tailPreviewStrokeWidth;

  const showExpandedTailHits = !bubblesHidden && !linkMode;

  const onTailLinePointerDown = (
    layout: SidebarBubblePaintLayout,
    event: ReactPointerEvent<Element>,
  ) => {
    chartDrag.onTailLinePointerDown(layout, event);
  };

  const rowShown = chartDrag.rowShown;
  const staticShown = chartDrag.staticShown;
  const bubbleNearShown = chartDrag.bubbleNearShown;
  const retargetHighlight = chartDrag.retargetHighlight;

  return (
    <>
      {showExpandedTailHits ? (
        <svg className="sidebar-bubble-retarget-interaction" aria-hidden>
          {paintList.map((layout) => {
            if (collapsedBubbleIds.has(layout.bubble.id)) return null;
            return (
              <line
                key={`tail-hit-${layout.bubble.id}`}
                className="sidebar-bubble-tail-hit"
                data-bubble-id={layout.bubble.id}
                x1={layout.anchorPoint.x}
                y1={layout.anchorPoint.y}
                x2={layout.tailEnd.x}
                y2={layout.tailEnd.y}
                strokeWidth={tailHitStrokeWidthForBubble(layout.bubble.id)}
                vectorEffect="non-scaling-stroke"
                style={{ pointerEvents: "stroke", userSelect: "none" }}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                onPointerDown={(event) => onTailLinePointerDown(layout, event)}
              />
            );
          })}
        </svg>
      ) : null}
      {sidebarControlled != null && renderRetargetActive
        ? sidebarControlled.rowCandidates.map((anchor) => {
            const active =
              renderRetargetHighlight != null &&
              renderRetargetHighlight.key === anchor.key;
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={chartRetargetCandidateStyleWithRound(
                  anchor.x,
                  anchor.y,
                  uiScale,
                  false,
                )}
              />
            );
          })
        : null}
      {sidebarControlled != null && renderRetargetActive
        ? sidebarControlled.bubbleCandidates.map((anchor) => (
            <div
              key={anchor.key}
              className={`sidebar-bubble-retarget-candidate${
                renderRetargetHighlight != null &&
                renderRetargetHighlight.key === anchor.key
                  ? " active"
                  : ""
              }`}
              {...anchor.dataset}
              {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
              style={chartRetargetCandidateStyleWithRound(
                anchor.x,
                anchor.y,
                uiScale,
                false,
              )}
            />
          ))
        : null}
      {sidebarControlled == null && renderRetargetActive
        ? rowShown.map((anchor) => {
            const active =
              retargetHighlight != null && retargetHighlight.key === anchor.key;
            const pos = chartRetargetCandidateStyle(
              anchor.x,
              anchor.y + renderRowCandidateYOffset,
              uiScale,
            );
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={pos}
              />
            );
          })
        : null}
      {sidebarControlled == null && renderRetargetActive
        ? staticShown.map((anchor) => {
            const active =
              retargetHighlight != null && retargetHighlight.key === anchor.key;
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={chartRetargetCandidateStyle(
                  anchor.x,
                  anchor.y,
                  uiScale,
                )}
              />
            );
          })
        : null}
      {sidebarControlled == null && renderRetargetActive
        ? bubbleNearShown.map((anchor) => {
            const active =
              retargetHighlight != null && retargetHighlight.key === anchor.key;
            return (
              <div
                key={anchor.key}
                className={`sidebar-bubble-retarget-candidate${
                  active ? " active" : ""
                }`}
                {...anchor.dataset}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
                style={chartRetargetCandidateStyle(
                  anchor.x,
                  anchor.y,
                  uiScale,
                )}
              />
            );
          })
        : null}
      {renderShowRetargetHandle &&
      renderSelectedLayout != null &&
      handleStyle != null ? (
        <>
          <svg className="sidebar-bubble-retarget-interaction" aria-hidden>
            {renderRetargetActive &&
            renderRetargetPreviewEnd != null &&
            !renderSelectedCollapsed ? (
              <line
                className="sidebar-bubble-tail-preview"
                x1={renderRetargetPreviewEnd.x}
                y1={renderRetargetPreviewEnd.y}
                x2={renderSelectedLayout.tailEnd.x}
                y2={renderSelectedLayout.tailEnd.y}
                strokeWidth={tailPreviewStrokeWidth}
                style={{ strokeWidth: `${tailPreviewStrokeWidth}px` }}
                {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
              />
            ) : null}
          </svg>
          <div
            className="sidebar-bubble-retarget-hit"
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
            style={{
              left:
                renderSelectedLayout.anchorPoint.x -
                bubbleRetargetHitSize(uiScale) / 2,
              top:
                renderSelectedLayout.anchorPoint.y -
                bubbleRetargetHitSize(uiScale) / 2,
              width: bubbleRetargetHitSize(uiScale),
              height: bubbleRetargetHitSize(uiScale),
            }}
            onPointerDown={beginRetargetFromPointer}
          />
          <div
            className="sidebar-bubble-retarget-handle"
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
            style={handleStyle}
            onPointerDown={beginRetargetFromPointer}
          />
        </>
      ) : null}
      {renderRetargetActive &&
      renderSelectedLayout != null &&
      renderRetargetPreviewEnd != null &&
      !renderSelectedCollapsed &&
      !renderShowRetargetHandle ? (
        <svg className="sidebar-bubble-retarget-interaction" aria-hidden>
          <line
            className="sidebar-bubble-tail-preview"
            x1={renderRetargetPreviewEnd.x}
            y1={renderRetargetPreviewEnd.y}
            x2={renderSelectedLayout.tailEnd.x}
            y2={renderSelectedLayout.tailEnd.y}
            strokeWidth={tailPreviewStrokeWidth}
            style={{ strokeWidth: `${tailPreviewStrokeWidth}px` }}
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
          />
        </svg>
      ) : null}
    </>
  );
}