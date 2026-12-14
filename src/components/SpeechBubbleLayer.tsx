import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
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
  onCommitBubbleText?: (bubbleId: ScheduleId, text: string) => void;
  onSpeechBubbleEditingEnd?: () => void;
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
  onCommitBubbleText,
  onSpeechBubbleEditingEnd,
  onCommitSpeechBubbleRetarget,
  onCommitSpeechBubbleMove,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
  tailKeyPrefix,
  layerVisible = true,
}: SpeechBubbleLayerProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const [editDraft, setEditDraft] = useState("");
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const escapeRestoreTextRef = useRef("");

  useEffect(() => {
    if (!host.allowTextEdit || speechBubbleEditingId == null) return;
    const bubble = resolver
      .select(bubbles ?? [])
      .find((item) => item.id === speechBubbleEditingId);
    if (bubble == null) return;
    setEditDraft(bubble.text);
    escapeRestoreTextRef.current = bubble.text;
  }, [bubbles, host.allowTextEdit, resolver, speechBubbleEditingId]);

  useLayoutEffect(() => {
    if (!host.allowTextEdit || speechBubbleEditingId == null) return;
    const el = editTextareaRef.current;
    if (el == null) return;
    el.focus();
    el.select();
  }, [host.allowTextEdit, speechBubbleEditingId]);

  const commitChartEdit = useCallback(
    (bubbleId: ScheduleId, bubbleText: string) => {
      if (onCommitBubbleText == null) return;
      const trimmed = editDraft;
      if (trimmed.trim().length === 0) {
        setEditDraft(bubbleText);
        return;
      }
      if (trimmed !== bubbleText) {
        onCommitBubbleText(bubbleId, trimmed);
      }
    },
    [editDraft, onCommitBubbleText],
  );

  const finishChartEdit = useCallback(
    (bubbleId: ScheduleId, bubbleText: string) => {
      commitChartEdit(bubbleId, bubbleText);
      onSpeechBubbleEditingEnd?.();
    },
    [commitChartEdit, onSpeechBubbleEditingEnd],
  );

  const onChartEditKeyDown = useCallback(
    (bubbleId: ScheduleId, bubbleText: string, event: ReactKeyboardEvent) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        setEditDraft(escapeRestoreTextRef.current);
        onSpeechBubbleEditingEnd?.();
        return;
      }
      if (event.key === "Enter" && !event.shiftKey) {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        finishChartEdit(bubbleId, bubbleText);
      }
    },
    [finishChartEdit, onSpeechBubbleEditingEnd],
  );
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
          host.allowTextEdit && speechBubbleEditingId === bubble.id && !collapsed;
        const shellTypography = {
          fontSize: textTypography.fontSize,
          fontWeight: textTypography.fontWeight,
          lineHeight: textTypography.lineHeight,
          ...(textTypography.textAlign != null
            ? { textAlign: textTypography.textAlign }
            : {}),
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
          >
            {editing ? (
              <textarea
                ref={
                  speechBubbleEditingId === bubble.id ? editTextareaRef : undefined
                }
                className="sidebar-bubble-textarea"
                value={editDraft}
                autoFocus
                rows={1}
                style={{ ...shellTypography, ...bodyFillStyle }}
                onChange={(event) => setEditDraft(event.target.value)}
                onBlur={() => finishChartEdit(bubble.id, bubble.text)}
                onKeyDown={(event) =>
                  onChartEditKeyDown(bubble.id, bubble.text, event)
                }
                onKeyUp={(event) => event.stopPropagation()}
                onPointerDown={(event) => {
                  escapeRestoreTextRef.current = editDraft;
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
                style={{ ...shellTypography, ...bodyFillStyle }}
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