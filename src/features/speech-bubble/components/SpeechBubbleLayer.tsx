import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import {
  SpeechBubbleBox,
  SpeechBubbleText,
  type SpeechBubbleBoxMarker,
} from "./SpeechBubbleBox";
import { SpeechBubbleTails } from "./SpeechBubbleTails";
import type {
  BubbleSnapAnchor,
  ChartBubbleRetargetContext,
} from "../model/chartBubbleRetarget";
import {
  sidebarBubbleDisplayBox,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import { useSpeechBubblePointer } from "../hooks/useSpeechBubblePointer";
import { useSpeechBubbleSelectionGesture } from "../hooks/useSpeechBubbleSelectionGesture";
import {
  isSpeechBubbleDragInteractionLocked,
  speechBubbleDragInteractionLockBubbleId,
} from "../hooks/useSpeechBubbleDragInteractionLock";
import { useSpeechBubbleBoxInteraction } from "../hooks/useSpeechBubbleBoxInteraction";
import { useSpeechBubbleTextEdit } from "../hooks/useSpeechBubbleTextEdit";
import { speechBubblePointerDownDecision } from "../model/speechBubblePointerDown";
import type { BubbleBorderWidth } from "../../../model/viewPreferences";
import {
  speechBubbleBorderPx,
  type SpeechBubbleBorderWidthLevel,
} from "../model/speechBubbleBorderWidth";
import type { BubbleAttach, ScheduleId, SpeechBubble } from "../../../model/types";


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
}: SpeechBubbleLayerProps) {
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
        return (
          <SpeechBubbleBox
            key={bubble.id}
            bubbleId={bubble.id}
            bubbleText={bubble.text}
            collapsed={collapsed}
            selected={selectedBubbleIds.includes(bubble.id)}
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
            editingBubbleId={effectiveEditingId}
            shellTypography={shellTypography}
            shellColor={chrome.color ?? undefined}
            onToggleCollapsed={(id) => onToggleSpeechBubbleCollapsed?.(id)}
            onSelect={selectBubble}
            onStartEdit={
              host.allowTextEdit ? () => textEdit.startEdit(bubble) : undefined
            }
            onBubbleContextMenu={onBubbleContextMenu}
            showCollapseToggle={host.allowTextEdit ? !editing : true}
            collapsedMarkerProps={
              hoveredBubbleIdRef != null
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
            expandedShellProps={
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
                        bubbleSelected: selectedBubbleIds.includes(bubble.id),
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
            expandedBorderTopWidthPx={borderPx.box}
            showResizeHits={
              host.allowResize &&
              canEditDocument &&
              !linkMode &&
              !collapsed
            }
            uiScale={uiScale}
            resizeHitBorderBoxPx={borderPx.box}
            onResizeHitPointerDown={(event) => beginResizeHit(bubble, event)}
          >
            <SpeechBubbleText
              bubbleId={bubble.id}
              text={bubble.text}
              editing={editing}
              draftText={textEdit.draftText}
              shellStyle={shellStyle}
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
              onBodyPointerDown={(event) => {
                const decision = speechBubblePointerDownDecision({
                  target: event.target,
                  button: event.button,
                  bubbleId: bubble.id,
                  editingBubbleId: effectiveEditingId,
                  linkMode,
                  canEditDocument,
                  bubbleCollapsed: collapsed,
                  bubbleSelected: selectedBubbleIds.includes(bubble.id),
                  allowMove: host.allowMove,
                  allowResize: host.allowResize,
                  listener: "body",
                });
                if (decision.kind === "ignore") {
                  if (decision.stopPropagation) {
                    event.stopPropagation();
                  }
                  return;
                }
                if (decision.kind === "move") {
                  beginMove(bubble, event);
                  return;
                }
                if (decision.kind === "capture") {
                  if (linkMode) return;
                  event.stopPropagation();
                  captureRegionFromTarget(event, bubble.id, decision.region);
                }
              }}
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