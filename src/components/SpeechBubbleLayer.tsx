import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import {
  SpeechBubbleBox,
  SpeechBubbleText,
  type SpeechBubbleBoxMarker,
} from "./SpeechBubbleBox";
import { SpeechBubbleTails } from "./SpeechBubbleTails";
import type {
  ChartBubbleRetargetCandidate,
  ChartBubbleRetargetContext,
} from "../model/chartBubbleRetarget";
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
import { useSpeechBubblePointer } from "../hooks/useSpeechBubblePointer";
import {
  isSelectableBubbleRegion,
  useSpeechBubbleSelectionGesture,
} from "../hooks/useSpeechBubbleSelectionGesture";
import { useSpeechBubbleTextEdit } from "../hooks/useSpeechBubbleTextEdit";
import {
  BUBBLE_MOVE_THRESHOLD_PX,
  hitTest,
} from "../model/speechBubbleGesture";
import type { BubbleBorderWidth } from "../model/viewPreferences";
import {
  speechBubbleBorderPx,
  type SpeechBubbleBorderWidthLevel,
} from "../model/speechBubbleBorderWidth";
import type { BubbleAttach, ScheduleId, SpeechBubble } from "../model/types";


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

export type SpeechBubbleHost = {
  overlayClassName: string;
  marker: SpeechBubbleBoxMarker;
  roundBoxOrigin: boolean;
  collapsedHasSidebarBubbleClass: boolean;
  emitAttachDataset: boolean;
  allowMove: boolean;
  allowResize: boolean;
  allowTextEdit: boolean;
};

export type SpeechBubbleKindResolver = {
  select: (bubbles: readonly SpeechBubble[] | undefined) => SpeechBubble[];
  layout: (
    bubbles: readonly SpeechBubble[],
    measuredHeightFor: (bubble: SpeechBubble) => number,
  ) => SidebarBubblePaintLayout[];
};

type SpeechBubbleLayerProps = {
  host: SpeechBubbleHost;
  resolver: SpeechBubbleKindResolver;
  bubbles: readonly SpeechBubble[] | undefined;
  uiScale: number;
  selectedBubbleId: ScheduleId | null;
  onSelectedBubbleIdChange: (bubbleId: ScheduleId | null) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  bubblesHidden?: boolean;
  linkMode?: boolean;
  chartRetargetContext?: ChartBubbleRetargetContext | null;
  retargetStaticCandidates?: readonly ChartBubbleRetargetCandidate[];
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
  tailKeyPrefix: string;
  layerVisible?: boolean;
  onCommitSpeechBubbleText?: (bubbleId: ScheduleId, text: string) => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  bubbleBorderWidth?: BubbleBorderWidth;
};

export function SpeechBubbleLayer({
  host,
  resolver,
  bubbles,
  uiScale,
  selectedBubbleId,
  onSelectedBubbleIdChange,
  onBubbleContextMenu,
  onToggleSpeechBubbleCollapsed,
  collapsedBubbleIds = new Set(),
  bubblesHidden = false,
  linkMode = false,
  chartRetargetContext = null,
  retargetStaticCandidates = [],
  canEditDocument = false,
  speechBubbleEditingId = null,
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
  tailKeyPrefix,
  layerVisible = true,
  onCommitSpeechBubbleText,
  requestEditBubbleId = null,
  onRequestEditBubbleConsumed,
  onEditingBubbleIdChange,
  bubbleBorderWidth = "standard",
}: SpeechBubbleLayerProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const moveDragRef = useRef<MoveDrag | null>(null);
  const [, bumpMeasure] = useState(0);
  const [liveDxDy, setLiveDxDy] = useState<{
    id: ScheduleId;
    dx: number;
    dy: number;
  } | null>(null);

  const measuredHeightFor = useCallback(
    (bubble: SpeechBubble) =>
      heightByIdRef.current.get(bubble.id) ??
      Math.max(24 * uiScale, 20 * uiScale),
    [uiScale],
  );

  const list = useMemo(() => resolver.select(bubbles), [bubbles, resolver]);

  const borderPx = useMemo(
    () =>
      speechBubbleBorderPx(
        bubbleBorderWidth as SpeechBubbleBorderWidthLevel,
        uiScale,
      ),
    [bubbleBorderWidth, uiScale],
  );

  const layoutList = useMemo(() => {
    if (!host.allowMove || liveDxDy == null) return list;
    return list.map((bubble) =>
      liveDxDy.id === bubble.id
        ? { ...bubble, dx: liveDxDy.dx, dy: liveDxDy.dy }
        : bubble,
    );
  }, [host.allowMove, list, liveDxDy]);

  const paintLayouts = useMemo(
    () => resolver.layout(layoutList, measuredHeightFor),
    [layoutList, measuredHeightFor, resolver],
  );

  const findBubbleForEdit = useCallback(
    (bubbleId: ScheduleId) =>
      paintLayouts.find((layout) => layout.bubble.id === bubbleId)?.bubble,
    [paintLayouts],
  );

  const textEdit = useSpeechBubbleTextEdit({
    canEditDocument: host.allowTextEdit && canEditDocument,
    documentBubbles: bubbles,
    findBubbleForEdit,
    onCommitBubbleText: onCommitSpeechBubbleText ?? (() => {}),
    selectBubble: (bubbleId) => onSelectedBubbleIdChange(bubbleId),
    selectedBubbleId,
    requestEditBubbleId: host.allowTextEdit ? requestEditBubbleId : null,
    onRequestEditBubbleConsumed: host.allowTextEdit
      ? onRequestEditBubbleConsumed
      : undefined,
    onEditingBubbleIdChange: host.allowTextEdit
      ? onEditingBubbleIdChange
      : undefined,
  });

  const localEditingId = host.allowTextEdit ? textEdit.editingBubbleId : null;
  const effectiveEditingId = speechBubbleEditingId ?? localEditingId;

  const selectBubble = useCallback(
    (bubbleId: ScheduleId) => {
      onSelectedBubbleIdChange(bubbleId);
    },
    [onSelectedBubbleIdChange],
  );
  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode,
    selectBubble,
  });

  const captureRegionFromTarget = useCallback(
    (
      event: ReactPointerEvent<HTMLElement>,
      bubbleId: ScheduleId,
      fallback: "edge" | "body" | "text",
    ) => {
      const hit = hitTest({ target: event.target });
      const region =
        hit.kind === "hit" &&
        hit.bubbleId === bubbleId &&
        isSelectableBubbleRegion(hit.region)
          ? hit.region
          : fallback;
      selectionGesture.captureOnPointerDown(
        event,
        bubbleId,
        region,
        selectedBubbleId === bubbleId,
      );
    },
    [selectedBubbleId, selectionGesture],
  );

  const clearBubbleSelection = useCallback(() => {
    onSelectedBubbleIdChange(null);
  }, [onSelectedBubbleIdChange]);
  useSpeechBubblePointer({
    selectedBubbleId,
    clearSelection: clearBubbleSelection,
  });

  const finishMoveDrag = useCallback(
    (pointerId?: number) => {
      if (!host.allowMove) return;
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
    [
      host.allowMove,
      list,
      onCommitSpeechBubbleMove,
      onSpeechBubbleDraggingChange,
    ],
  );

  const applyMovePointer = useCallback(
    (clientX: number, clientY: number, pointerId: number) => {
      selectionGesture.applyMoveSelection(clientX, clientY, pointerId);
      if (!host.allowMove) return;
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
    [host.allowMove, selectionGesture, uiScale],
  );

  const beginMove = useCallback(
    (bubble: SpeechBubble, event: ReactPointerEvent<HTMLElement>) => {
      if (!host.allowMove) return;
      if (collapsedBubbleIds.has(bubble.id)) return;
      if (!canEditDocument || effectiveEditingId != null) return;
      if (onCommitSpeechBubbleMove == null) return;
      if (event.button !== 0) return;
      event.stopPropagation();
      captureRegionFromTarget(event, bubble.id, "body");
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
      host.allowMove,
      liveDxDy,
      onCommitSpeechBubbleMove,
      onSpeechBubbleDraggingChange,
      captureRegionFromTarget,
      effectiveEditingId,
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
  }, [applyMovePointer, finishMoveDrag, host.allowMove]);

  if (
    !layerVisible ||
    bubblesHidden ||
    paintLayouts.length === 0
  ) {
    return null;
  }

  return (
    <div
      ref={overlayRef}
      className={host.overlayClassName}
      aria-hidden={linkMode}
    >
      <SpeechBubbleTails
        paintLayouts={paintLayouts}
        collapsedBubbleIds={collapsedBubbleIds}
        keyPrefix={tailKeyPrefix}
        tailStrokeWidth={borderPx.tail}
      />
      {paintLayouts.map((layout) => {
        const bubble = layout.bubble;
        const collapsed = collapsedBubbleIds.has(bubble.id);
        const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
        const chrome = speechBubbleChromeStyle(bubble);
        const textTypography = speechBubbleTextTypography(bubble, uiScale);
        const editing =
          host.allowTextEdit && textEdit.editingBubbleId === bubble.id;
        const shellTypography = {
          fontSize: textTypography.fontSize,
          fontWeight: textTypography.fontWeight,
          lineHeight: textTypography.lineHeight,
          ...(textTypography.textAlign != null
            ? { textAlign: textTypography.textAlign }
            : {}),
        };
        const shellStyle = {
          ...(chrome.color != null ? { color: chrome.color } : {}),
          ...shellTypography,
        };
        const bodyFillStyle =
          chrome.backgroundColor != null
            ? { backgroundColor: chrome.backgroundColor }
            : undefined;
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
            marker={host.marker}
            roundBoxOrigin={host.roundBoxOrigin}
            collapsedHasSidebarBubbleClass={host.collapsedHasSidebarBubbleClass}
            emitAttachDataset={host.emitAttachDataset}
            attachSide={host.emitAttachDataset ? bubble.attach.side : undefined}
            attachRatio={
              host.emitAttachDataset ? bubble.attach.ratio : undefined
            }
            linkMode={linkMode}
            shellTypography={shellTypography}
            hasCustomFill={chrome.backgroundColor != null}
            shellColor={chrome.color ?? undefined}
            onToggleCollapsed={(id) => onToggleSpeechBubbleCollapsed?.(id)}
            onSelect={selectBubble}
            onBubbleContextMenu={onBubbleContextMenu}
            showCollapseToggle={host.allowTextEdit ? !editing : true}
            expandedShellProps={
              host.allowTextEdit
                ? {
                    onPointerDown: (event) => {
                      event.stopPropagation();
                      if (event.target !== event.currentTarget) return;
                      if (collapsedBubbleIds.has(bubble.id)) return;
                      if (!canEditDocument || effectiveEditingId != null) return;
                      if (event.button !== 0) return;
                      captureRegionFromTarget(event, bubble.id, "edge");
                    },
                    onClick: (event) => {
                      event.stopPropagation();
                      if (!linkMode) {
                        selectBubble(bubble.id);
                      }
                    },
                    onDoubleClick: (event) => {
                      event.stopPropagation();
                      textEdit.startEdit(bubble);
                    },
                    onContextMenu: (event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      selectBubble(bubble.id);
                      onBubbleContextMenu(bubble.id, event.clientX, event.clientY);
                    },
                  }
                : undefined
            }
            expandedBorderTopWidthPx={borderPx.box}
          >
            <SpeechBubbleText
              bubbleId={bubble.id}
              text={bubble.text}
              editing={editing}
              draftText={textEdit.draftText}
              shellStyle={shellStyle}
              bodyFillStyle={bodyFillStyle}
              textTypography={shellTypography}
              uiScale={uiScale}
              layoutWidth={layout.box.width}
              editTextareaRef={textEdit.editTextareaRef}
              onDraftTextChange={textEdit.setDraftText}
              onCommitEdit={textEdit.commitEdit}
              onEditKeyDown={textEdit.onEditKeyDown}
              onTextareaPointerDown={textEdit.bindTextareaPointerDown}
              onMeasure={(height) => {
                const prev = heightByIdRef.current.get(bubble.id);
                if (prev === height) return;
                heightByIdRef.current.set(bubble.id, height);
                bumpMeasure((value) => value + 1);
              }}
              onBodyPointerDown={
                host.allowMove
                  ? (event) => beginMove(bubble, event)
                  : (event) => {
                      if (linkMode) return;
                      event.stopPropagation();
                      captureRegionFromTarget(event, bubble.id, "body");
                    }
              }
            />
          </SpeechBubbleBox>
        );
      })}
      {chartRetargetContext != null && onCommitSpeechBubbleRetarget != null ? (
        <ChartBubbleRetargetChrome
          overlayRef={overlayRef}
          paints={paintLayouts}
          allChartPaints={chartRetargetContext.allChartPaints}
          staticCandidates={retargetStaticCandidates}
          rowRetargetCandidates={rowRetargetCandidates}
          bubbles={bubbles}
          selectedBubbleId={selectedBubbleId}
          collapsedBubbleIds={collapsedBubbleIds}
          uiScale={uiScale}
          tailPreviewStrokeWidth={borderPx.tail}
          canEditDocument={canEditDocument}
          linkMode={linkMode}
          bubblesHidden={bubblesHidden}
          speechBubbleEditingId={speechBubbleEditingId}
          onCommitRetarget={onCommitSpeechBubbleRetarget}
          onDraggingChange={onSpeechBubbleDraggingChange}
          onSelectBubble={selectBubble}
        />
      ) : null}
    </div>
  );
}