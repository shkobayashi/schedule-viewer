import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import { SpeechBubbleBox, type SpeechBubbleBoxMarker } from "./SpeechBubbleBox";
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
import type { BubbleAttach, ScheduleId, SpeechBubble } from "../model/types";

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
  speechBubbleEditDraftText?: string;
  onSpeechBubbleEditDraftChange?: (text: string) => void;
  speechBubbleEditEscapeRestoreRef?: MutableRefObject<string>;
  onCommitSpeechBubbleTextEdit?: (bubbleId: ScheduleId) => void;
  onCancelSpeechBubbleTextEdit?: () => void;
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
  speechBubbleEditDraftText = "",
  onSpeechBubbleEditDraftChange,
  speechBubbleEditEscapeRestoreRef,
  onCommitSpeechBubbleTextEdit,
  onCancelSpeechBubbleTextEdit,
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
  tailKeyPrefix,
  layerVisible = true,
}: SpeechBubbleLayerProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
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

  const selectBubble = useCallback(
    (bubbleId: ScheduleId) => {
      onSelectedBubbleIdChange(bubbleId);
    },
    [onSelectedBubbleIdChange],
  );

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
    [host.allowMove, uiScale],
  );

  const beginMove = useCallback(
    (bubble: SpeechBubble, event: ReactPointerEvent<HTMLElement>) => {
      if (!host.allowMove) return;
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
      host.allowMove,
      liveDxDy,
      onCommitSpeechBubbleMove,
      onSpeechBubbleDraggingChange,
      selectBubble,
      speechBubbleEditingId,
    ],
  );

  useEffect(() => {
    if (!host.allowMove) return;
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

  useLayoutEffect(() => {
    if (speechBubbleEditingId == null) return;
    const el = editTextareaRef.current;
    if (el == null) return;
    el.focus();
    el.select();
  }, [speechBubbleEditingId]);

  const onEditKeyDown = useCallback(
    (bubbleId: ScheduleId, event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        onCancelSpeechBubbleTextEdit?.();
        return;
      }
      if (event.key !== "Enter") return;
      const native = event.nativeEvent;
      if (native.isComposing || native.keyCode === 229) {
        return;
      }
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        onCommitSpeechBubbleTextEdit?.(bubbleId);
        return;
      }
      if (event.shiftKey) return;
      event.preventDefault();
      onCommitSpeechBubbleTextEdit?.(bubbleId);
    },
    [onCancelSpeechBubbleTextEdit, onCommitSpeechBubbleTextEdit],
  );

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
      />
      {paintLayouts.map((layout) => {
        const bubble = layout.bubble;
        const collapsed = collapsedBubbleIds.has(bubble.id);
        const displayBox = sidebarBubbleDisplayBox(layout, collapsed, uiScale);
        const chrome = speechBubbleChromeStyle(bubble);
        const textTypography = speechBubbleTextTypography(bubble, uiScale);
        const editing =
          !collapsed &&
          speechBubbleEditingId === bubble.id &&
          onCommitSpeechBubbleTextEdit != null;
        const bodyTypography = {
          fontSize: textTypography.fontSize,
          fontWeight: textTypography.fontWeight,
          lineHeight: textTypography.lineHeight,
          ...(textTypography.textAlign != null
            ? { textAlign: textTypography.textAlign }
            : {}),
        };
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
            shellTypography={{
              fontSize: textTypography.fontSize,
              fontWeight: textTypography.fontWeight,
              lineHeight: textTypography.lineHeight,
              ...(textTypography.textAlign != null
                ? { textAlign: textTypography.textAlign }
                : {}),
            }}
            hasCustomFill={chrome.backgroundColor != null}
            shellColor={chrome.color ?? undefined}
            onToggleCollapsed={(id) => onToggleSpeechBubbleCollapsed?.(id)}
            onSelect={selectBubble}
            onBubbleContextMenu={onBubbleContextMenu}
          >
            {editing ? (
              <textarea
                ref={editTextareaRef}
                className="sidebar-bubble-textarea"
                value={speechBubbleEditDraftText}
                autoFocus
                rows={1}
                style={{
                  ...bodyTypography,
                  ...(chrome.backgroundColor != null
                    ? { backgroundColor: chrome.backgroundColor }
                    : {}),
                  ...(chrome.color != null ? { color: chrome.color } : {}),
                }}
                onChange={(event) =>
                  onSpeechBubbleEditDraftChange?.(event.target.value)
                }
                onBlur={() => onCommitSpeechBubbleTextEdit?.(bubble.id)}
                onKeyDown={(event) => onEditKeyDown(bubble.id, event)}
                onKeyUp={(event) => event.stopPropagation()}
                onPointerDown={(event) => {
                  if (speechBubbleEditEscapeRestoreRef != null) {
                    speechBubbleEditEscapeRestoreRef.current =
                      speechBubbleEditDraftText;
                  }
                  event.stopPropagation();
                }}
              />
            ) : (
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
                onPointerDown={
                  host.allowMove
                    ? (event) => beginMove(bubble, event)
                    : undefined
                }
                style={{
                  ...bodyTypography,
                  ...(chrome.backgroundColor != null
                    ? { backgroundColor: chrome.backgroundColor }
                    : {}),
                }}
              >
                {bubble.text}
              </div>
            )}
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