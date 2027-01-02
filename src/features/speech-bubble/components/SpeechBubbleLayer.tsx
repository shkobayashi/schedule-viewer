// 責務: チャート上の吹き出し層として、選択・移動・編集の共通操作をまとめる。

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import type { SpeechBubbleBoxMarker } from "./SpeechBubbleBox";
import { SpeechBubblePaintedBoxes } from "./SpeechBubblePaintedBoxes";
import { SpeechBubbleTails } from "./SpeechBubbleTails";
import type {
  BubbleSnapAnchor,
  ChartBubbleRetargetContext,
} from "../model/chartBubbleRetarget";
import {
  sidebarBubbleDisplayBox,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import { useSpeechBubblePointer } from "../hooks/useSpeechBubblePointer";
import { useSpeechBubbleSelectionGesture } from "../hooks/useSpeechBubbleSelectionGesture";
import {
  isSpeechBubbleDragInteractionLocked,
  speechBubbleDragInteractionLockBubbleId,
} from "../hooks/useSpeechBubbleDragInteractionLock";
import { useSpeechBubbleBoxInteraction } from "../hooks/useSpeechBubbleBoxInteraction";
import { useSpeechBubbleTextEdit } from "../hooks/useSpeechBubbleTextEdit";
import { speechBubblePointerDownDecision } from "../model/speechBubblePointerDown";
import type { BubbleBorderWidth } from "../../settings/model/viewPreferences";
import {
  speechBubbleBorderPx,
  type SpeechBubbleBorderWidthLevel,
} from "../model/speechBubbleBorderWidth";
import { useChartSpace } from "../../../shared/chart-space/components/useChartSpace";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";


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
  retargetStaticCandidates?: readonly BubbleSnapAnchor[];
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
  rowRetargetCandidates?: readonly BubbleSnapAnchor[];
  tailKeyPrefix: string;
  layerVisible?: boolean;
  onCommitSpeechBubbleText?: (bubbleId: ScheduleId, text: string) => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  hoveredBubbleIdRef?: MutableRefObject<ScheduleId | null>;
  bubbleBorderWidth?: BubbleBorderWidth;
  onCommitSpeechBubbleWidth?: (
    bubbleId: ScheduleId,
    width: number,
    dx?: number,
  ) => void;
  onBubbleHeightMeasured?: (bubbleId: ScheduleId, height: number) => void;
};

export function SpeechBubbleLayer({
  host,
  resolver,
  bubbles,
  uiScale,
  selectedBubbleId,
  selectedBubbleIds: selectedBubbleIdsProp,
  selectedTaskIds = [],
  setSelectedBubbleIds: setSelectedBubbleIdsProp,
  clearTaskSelection = () => undefined,
  restoreTaskSelection = () => undefined,
  commandKey = false,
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
  hoveredBubbleIdRef,
  bubbleBorderWidth = "standard",
  onCommitSpeechBubbleWidth,
  onBubbleHeightMeasured,
}: SpeechBubbleLayerProps) {
  const { stageRects } = useChartSpace();
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [, bumpMeasure] = useState(0);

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
      onSelectedBubbleIdChange(ids.length === 1 ? ids[0]! : null);
    },
    [onSelectedBubbleIdChange, setSelectedBubbleIdsProp],
  );
  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode,
    selectedBubbleIds,
    selectedTaskIds,
    commandKey,
    setSelectedBubbleIds,
    clearTaskSelection,
  });

  const paintLayoutsRef = useRef<SidebarBubblePaintLayout[]>([]);

  const findBubbleForEdit = useCallback(
    (bubbleId: ScheduleId) =>
      paintLayoutsRef.current.find((layout) => layout.bubble.id === bubbleId)
        ?.bubble,
    [],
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
    selectedBubbleIds,
    selectedTaskIds,
    clearTaskSelection,
  });

  const localEditingId = host.allowTextEdit ? textEdit.editingBubbleId : null;
  const effectiveEditingId = speechBubbleEditingId ?? localEditingId;

  const {
    liveDxDy,
    liveWidth,
    beginMove,
    beginResizeHit,
    captureRegionFromTarget,
  } = useSpeechBubbleBoxInteraction({
    allowMove: host.allowMove,
    allowResize: host.allowResize,
    list,
    uiScale,
    selectedBubbleIds,
    selectedTaskIds,
    setSelectedBubbleIds,
    restoreTaskSelection,
    selectionGesture,
    canEditDocument,
    linkMode,
    effectiveEditingId,
    collapsedBubbleIds,
    onCommitSpeechBubbleMove,
    onCommitSpeechBubbleWidth,
    onSpeechBubbleDraggingChange,
  });

  const layoutList = useMemo(() => {
    if (liveDxDy == null && liveWidth == null) return list;
    return list.map((bubble) => {
      let next = bubble;
      if (liveDxDy?.id === bubble.id) {
        next = { ...next, dx: liveDxDy.dx, dy: liveDxDy.dy };
      }
      if (liveWidth?.id === bubble.id) {
        next = { ...next, width: liveWidth.width };
      }
      return next;
    });
  }, [list, liveDxDy, liveWidth]);

  const paintLayouts = useMemo(
    () => resolver.layout(layoutList, measuredHeightFor),
    [layoutList, measuredHeightFor, resolver],
  );
  paintLayoutsRef.current = paintLayouts;

  const selectBubble = useCallback(
    (bubbleId: ScheduleId | null) => {
      onSelectedBubbleIdChange(bubbleId);
    },
    [onSelectedBubbleIdChange],
  );

  const writeHoveredBubbleIdUnlessLocked = useCallback(
    (bubbleId: ScheduleId) => {
      if (hoveredBubbleIdRef == null) return;
      if (
        isSpeechBubbleDragInteractionLocked() &&
        bubbleId !== speechBubbleDragInteractionLockBubbleId()
      ) {
        return;
      }
      hoveredBubbleIdRef.current = bubbleId;
    },
    [hoveredBubbleIdRef],
  );

  const clearBubbleSelection = useCallback(() => {
    onSelectedBubbleIdChange(null);
  }, [onSelectedBubbleIdChange]);
  useSpeechBubblePointer({
    hasBubbleSelection: selectedBubbleIds.length > 0,
    clearSelection: clearBubbleSelection,
  });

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
      <SpeechBubblePaintedBoxes
        paintLayouts={paintLayouts}
        resolveDisplayBox={(layout, collapsed) =>
          sidebarBubbleDisplayBox(layout, collapsed, uiScale)
        }
        collapsedBubbleIds={collapsedBubbleIds}
        uiScale={uiScale}
        selectedBubbleIds={selectedBubbleIds}
        marker={host.marker}
        roundBoxOrigin={host.roundBoxOrigin}
        collapsedHasSidebarBubbleClass={host.collapsedHasSidebarBubbleClass}
        emitAttachDataset={host.emitAttachDataset}
        linkMode={linkMode}
        editingBubbleIdForBox={effectiveEditingId}
        canEditDocument={canEditDocument}
        allowMove={host.allowMove}
        allowResize={host.allowResize}
        borderPxBox={borderPx.box}
        resolveShowResizeHits={(collapsed) =>
          host.allowResize && canEditDocument && !linkMode && !collapsed
        }
        onBodyCapture={(event, bubble, region) => {
          if (linkMode) return;
          event.stopPropagation();
          captureRegionFromTarget(
            event as ReactPointerEvent<HTMLElement>,
            bubble.id,
            region,
          );
        }}
        showCollapseToggle={(editing) =>
          host.allowTextEdit ? !editing : true
        }
        onToggleCollapsed={(id) => onToggleSpeechBubbleCollapsed?.(id)}
        onSelect={selectBubble}
        onStartEdit={
          host.allowTextEdit ? (bubble) => textEdit.startEdit(bubble) : undefined
        }
        onBubbleContextMenu={onBubbleContextMenu}
        onResizeHitPointerDown={(bubble, event) =>
          beginResizeHit(bubble, event as React.PointerEvent<HTMLElement>)
        }
        beginMove={(bubble, event) =>
          beginMove(bubble, event as ReactPointerEvent<HTMLElement>)
        }
        collapsedMarkerProps={
          hoveredBubbleIdRef != null
            ? (bubbleId) => ({
                onPointerEnter: () =>
                  writeHoveredBubbleIdUnlessLocked(bubbleId),
                onPointerLeave: () => {
                  if (hoveredBubbleIdRef.current === bubbleId) {
                    hoveredBubbleIdRef.current = null;
                  }
                },
              })
            : undefined
        }
        expandedShellProps={(bubble, collapsed, selected) =>
          host.allowTextEdit
            ? {
                onPointerDown: (event) => {
                  event.stopPropagation();
                  const decision = speechBubblePointerDownDecision({
                    target: event.target,
                    button: event.button,
                    bubbleId: bubble.id,
                    editingBubbleId: effectiveEditingId,
                    linkMode,
                    canEditDocument,
                    bubbleCollapsed: collapsed,
                    bubbleSelected: selected,
                    allowMove: host.allowMove,
                    allowResize: host.allowResize,
                    listener: "shell",
                  });
                  if (decision.kind === "capture") {
                    captureRegionFromTarget(event, bubble.id, decision.region);
                  }
                },
                onPointerEnter: () =>
                  writeHoveredBubbleIdUnlessLocked(bubble.id),
                onPointerLeave: () => {
                  if (hoveredBubbleIdRef?.current === bubble.id) {
                    hoveredBubbleIdRef.current = null;
                  }
                },
              }
            : hoveredBubbleIdRef != null
              ? {
                  onPointerEnter: () =>
                    writeHoveredBubbleIdUnlessLocked(bubble.id),
                  onPointerLeave: () => {
                    if (hoveredBubbleIdRef.current === bubble.id) {
                      hoveredBubbleIdRef.current = null;
                    }
                  },
                }
              : undefined
        }
        textEdit={textEdit}
        isBubbleEditing={(bubbleId) =>
          host.allowTextEdit && textEdit.editingBubbleId === bubbleId
        }
        onMeasureHeight={(bubbleId, height) => {
          const prev = heightByIdRef.current.get(bubbleId);
          if (prev === height) return;
          heightByIdRef.current.set(bubbleId, height);
          onBubbleHeightMeasured?.(bubbleId, height);
          bumpMeasure((value) => value + 1);
        }}
      />
      {chartRetargetContext != null && onCommitSpeechBubbleRetarget != null ? (
        <ChartBubbleRetargetChrome
          overlayRef={overlayRef}
          overlayClassName={host.overlayClassName}
          stageRects={stageRects}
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
          selectedBubbleIds={selectedBubbleIds}
          selectedTaskIds={selectedTaskIds}
          setSelectedBubbleIds={setSelectedBubbleIds}
          clearTaskSelection={clearTaskSelection}
          restoreTaskSelection={restoreTaskSelection}
          commandKey={commandKey}
          onSelectBubble={selectBubble}
        />
      ) : null}
    </div>
  );
}