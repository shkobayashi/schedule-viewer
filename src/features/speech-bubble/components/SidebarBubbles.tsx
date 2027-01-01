// 責務: 左一覧の吹き出しの並び、位置、削除、自動選択、破棄、ホイール、Enter を受け持つ。

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import { SpeechBubblePaintedBoxes } from "./SpeechBubblePaintedBoxes";
import { SpeechBubbleTails } from "./SpeechBubbleTails";
import { type BubbleSnapAnchor } from "../model/chartBubbleRetarget";
import {
  layoutVisibleSidebarBubblePaints,
  sidebarBubbleDisplayBox,
  sidebarBubbleLayoutEnvForVisibleRows,
  visibleRowId,
  visibleRowRetargetCandidates,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  speechBubbleBorderPx,
  type SpeechBubbleBorderWidthLevel,
} from "../model/speechBubbleBorderWidth";
import type { StickyLayout } from "../../row/model/stickyRows";
import { useSpeechBubblePointer } from "../hooks/useSpeechBubblePointer";
import { useSpeechBubbleSelectionGesture } from "../hooks/useSpeechBubbleSelectionGesture";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
} from "../model/speechBubbleSelection";
import { captureSpeechBubbleSelectionAtPress } from "../hooks/useSpeechBubbleDragEscape";
import {
  isSpeechBubbleDragInteractionLocked,
  speechBubbleDragInteractionLockBubbleId,
} from "../hooks/useSpeechBubbleDragInteractionLock";
import { useSpeechBubbleBoxInteraction } from "../hooks/useSpeechBubbleBoxInteraction";
import { useSidebarBubbleRetarget } from "../hooks/useSidebarBubbleRetarget";
import { useSpeechBubbleTextEdit } from "../hooks/useSpeechBubbleTextEdit";
import { speechBubblePointerDownDecision } from "../model/speechBubblePointerDown";
import type { BubbleBorderWidth } from "../../settings/model/viewPreferences";
import type {
  BubbleAttach,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

const EMPTY_BUBBLES: readonly SpeechBubble[] = [];

type SidebarBubblesProps = {
  bubbles: readonly SpeechBubble[] | undefined;
  rows: readonly VisibleRow[];
  scrollY: number;
  viewportHeight: number;
  rowHeight: number;
  sticky: StickyLayout;
  sidebarWidth: number;
  uiScale: number;
  canEditDocument: boolean;
  onCommitBubbleText: (bubbleId: ScheduleId, text: string) => void;
  onCommitBubbleMove: (
    bubbleId: ScheduleId,
    dx: number,
    dy: number,
    touchOrder: boolean,
  ) => void;
  onCommitBubbleRetarget: (
    bubbleId: ScheduleId,
    target: SpeechBubble["target"],
    attach: BubbleAttach,
    dx: number,
    dy: number,
  ) => void;
  onCommitBubbleWidth: (
    bubbleId: ScheduleId,
    width: number,
    dx?: number,
  ) => void;
  onDeleteBubble: (bubbleId: ScheduleId) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  autoEditBubbleId?: ScheduleId | null;
  onAutoEditBubbleConsumed?: () => void;
  selectedBubbleId: ScheduleId | null;
  selectedBubbleIds?: readonly ScheduleId[];
  selectedTaskIds?: readonly ScheduleId[];
  setSelectedBubbleIds?: (bubbleIds: ScheduleId[]) => void;
  clearTaskSelection?: () => void;
  restoreTaskSelection?: (ids: readonly ScheduleId[]) => void;
  commandKey?: boolean;
  onSelectedBubbleIdChange: (bubbleId: ScheduleId | null) => void;
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onEditingBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  hoveredBubbleIdRef?: MutableRefObject<ScheduleId | null>;
  onWheel: (event: WheelEvent) => void;
  onTextEditingChange?: (editing: boolean) => void;
  onDraggingChange?: (dragging: boolean) => void;
  discardInProgressRef?: MutableRefObject<(() => void) | null>;
  skipBubbleAutoSelectIdsRef?: MutableRefObject<ReadonlySet<ScheduleId>>;
  onBubbleHeightMeasured?: (bubbleId: ScheduleId, height: number) => void;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  bubblesHidden?: boolean;
  linkMode?: boolean;
  chartBarRetargetCandidates?: readonly BubbleSnapAnchor[];
  rowRetargetCandidates: ReturnType<typeof visibleRowRetargetCandidates>;
  onSidebarChartBarRetargetChange?: (state: {
    active: boolean;
    highlight: BubbleSnapAnchor | null;
  }) => void;
  bubbleBorderWidth?: BubbleBorderWidth;
};

export function SidebarBubbles({
  bubbles,
  rows,
  scrollY,
  viewportHeight,
  rowHeight,
  sticky,
  sidebarWidth,
  uiScale,
  canEditDocument,
  onCommitBubbleText,
  onCommitBubbleMove,
  onCommitBubbleRetarget,
  onCommitBubbleWidth,
  onDeleteBubble,
  onBubbleContextMenu,
  autoEditBubbleId = null,
  onAutoEditBubbleConsumed,
  selectedBubbleId,
  selectedBubbleIds: selectedBubbleIdsProp,
  selectedTaskIds = [],
  setSelectedBubbleIds: setSelectedBubbleIdsProp,
  clearTaskSelection = () => undefined,
  restoreTaskSelection = () => undefined,
  commandKey = false,
  onSelectedBubbleIdChange,
  requestEditBubbleId = null,
  onRequestEditBubbleConsumed,
  onEditingBubbleIdChange,
  hoveredBubbleIdRef,
  onWheel,
  onTextEditingChange,
  onDraggingChange,
  discardInProgressRef,
  skipBubbleAutoSelectIdsRef,
  onBubbleHeightMeasured,
  collapsedBubbleIds = new Set(),
  onToggleSpeechBubbleCollapsed,
  bubblesHidden = false,
  linkMode = false,
  chartBarRetargetCandidates = [],
  rowRetargetCandidates,
  onSidebarChartBarRetargetChange,
  bubbleBorderWidth = "standard",
}: SidebarBubblesProps) {
  const borderPx = useMemo(
    () =>
      speechBubbleBorderPx(
        bubbleBorderWidth as SpeechBubbleBorderWidthLevel,
        uiScale,
      ),
    [bubbleBorderWidth, uiScale],
  );
  const [hoveredBubbleId, setHoveredBubbleId] = useState<ScheduleId | null>(
    null,
  );
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const paintLayoutsRef = useRef<SidebarBubblePaintLayout[]>([]);
  const heightByIdRef = useRef<Map<ScheduleId, number>>(new Map());
  const [, bumpMeasure] = useState(0);
  const onSelectedBubbleIdChangeRef = useRef(onSelectedBubbleIdChange);
  onSelectedBubbleIdChangeRef.current = onSelectedBubbleIdChange;
  const selectBubble = useCallback((bubbleId: ScheduleId | null) => {
    onSelectedBubbleIdChangeRef.current(bubbleId);
  }, []);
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
      onSelectedBubbleIdChangeRef.current(ids.length === 1 ? ids[0]! : null);
    },
    [setSelectedBubbleIdsProp],
  );
  const selectionGesture = useSpeechBubbleSelectionGesture({
    linkMode,
    selectedBubbleIds,
    selectedTaskIds,
    commandKey,
    setSelectedBubbleIds,
    clearTaskSelection,
  });
  const textEditCancelRef = useRef<(() => void) | null>(null);
  const paintLayoutMapRef = useRef(
    new Map<ScheduleId, SidebarBubblePaintLayout>(),
  );
  const clearInProgressBoxDragRef = useRef<(() => void) | null>(null);

  const list = useMemo(
    () => bubbles ?? EMPTY_BUBBLES,
    [bubbles],
  );

  const bubbleLayoutEnv = useMemo(
    () =>
      sidebarBubbleLayoutEnvForVisibleRows(rows, {
        collapsedBubbleIds,
        bubblesHidden,
        scrollY,
        viewportHeight,
        rowHeight,
        hiddenIndexes: sticky.hiddenIndexes,
        stickyDraws: sticky.draws,
        sidebarWidth,
        scale: uiScale,
        measuredHeightFor: (bubble) =>
          heightByIdRef.current.get(bubble.id) ??
          Math.max(24 * uiScale, 20 * uiScale),
      }),
    [
      bubblesHidden,
      collapsedBubbleIds,
      rowHeight,
      rows,
      scrollY,
      sidebarWidth,
      sticky.draws,
      sticky.hiddenIndexes,
      uiScale,
      viewportHeight,
    ],
  );

  const findBubbleForEdit = useCallback(
    (bubbleId: ScheduleId) =>
      paintLayoutsRef.current.find((layout) => layout.bubble.id === bubbleId)
        ?.bubble,
    [],
  );

  const textEdit = useSpeechBubbleTextEdit({
    canEditDocument,
    documentBubbles: bubbles,
    findBubbleForEdit,
    onCommitBubbleText,
    selectBubble,
    selectedBubbleId,
    hoveredBubbleId,
    hoveredBubbleIdRef,
    autoEditBubbleId,
    onAutoEditBubbleConsumed,
    requestEditBubbleId,
    onRequestEditBubbleConsumed,
    onEditingBubbleIdChange,
    onTextEditingChange,
    enableEnterShortcut: true,
    collapsedBubbleIds,
    onToggleSpeechBubbleCollapsed,
    selectedBubbleIds,
    selectedTaskIds,
    clearTaskSelection,
  });

  useEffect(() => {
    textEditCancelRef.current = textEdit.cancelEdit;
  }, [textEdit.cancelEdit]);

  const { editingBubbleId, startEdit } = textEdit;

  const readOverlayRect = useCallback(() => {
    const overlay = overlayRef.current;
    if (overlay == null) return null;
    const rect = overlay.getBoundingClientRect();
    return { left: rect.left, top: rect.top };
  }, []);

  const {
    dragRef,
    pendingRetargetRef,
    retargetActive,
    retargetHighlight,
    retargetPreviewEnd,
    retargetBubbleCandidates,
    beginRetarget,
    clearRetargetLiveState,
    getAdditionalDragEscapeSnapshot,
    cancelRetargetDragEscape,
    onRetargetPointerMoveExtra,
    finishRetargetDrag,
    cancelRetargetWithoutCommit,
    clearPendingForPointer,
  } = useSidebarBubbleRetarget({
    readOverlayRect,
    paintLayoutMapRef,
    list,
    uiScale,
    canEditDocument,
    linkMode,
    editingBubbleId,
    collapsedBubbleIds,
    rowRetargetCandidates,
    chartBarRetargetCandidates,
    setSelectedBubbleIds,
    restoreTaskSelection,
    onCommitBubbleRetarget,
    onDraggingChange,
    onSidebarChartBarRetargetChange,
  });

  const {
    liveDxDy,
    liveWidth,
    beginMove,
    beginResizeHit,
    captureRegionFromTarget,
    clearInProgressBoxDrag,
  } = useSpeechBubbleBoxInteraction({
    allowMove: true,
    allowResize: true,
    list,
    uiScale,
    selectedBubbleIds,
    selectedTaskIds,
    setSelectedBubbleIds,
    restoreTaskSelection,
    selectionGesture,
    canEditDocument,
    linkMode,
    effectiveEditingId: editingBubbleId,
    collapsedBubbleIds,
    onCommitSpeechBubbleMove: onCommitBubbleMove,
    onCommitSpeechBubbleWidth: onCommitBubbleWidth,
    onSpeechBubbleDraggingChange: onDraggingChange,
    listenMouseFallback: true,
    refreshLockOnFinish: true,
    getAdditionalDragEscapeSnapshot,
    onCancelAdditionalDragEscape: cancelRetargetDragEscape,
    onPointerMoveExtra: onRetargetPointerMoveExtra,
    onPointerUpExtra: (pointerId) => {
      clearPendingForPointer(pointerId);
      finishRetargetDrag(pointerId);
    },
    onPointerUpExtraMouse: () => {
      finishRetargetDrag();
    },
    onPointerCancelExtra: cancelRetargetWithoutCommit,
    mouseFallbackPointerId: () => dragRef.current?.pointerId ?? null,
  });

  clearInProgressBoxDragRef.current = clearInProgressBoxDrag;

  const paintLayoutMap = useMemo(() => {
    const adjusted = list.map((bubble) => ({
      ...bubble,
      dx: liveDxDy?.id === bubble.id ? liveDxDy.dx : bubble.dx,
      dy: liveDxDy?.id === bubble.id ? liveDxDy.dy : bubble.dy,
      width: liveWidth?.id === bubble.id ? liveWidth.width : bubble.width,
    }));
    return layoutVisibleSidebarBubblePaints(adjusted, bubbleLayoutEnv);
  }, [bubbleLayoutEnv, list, liveDxDy, liveWidth]);

  const paintLayouts = useMemo(
    () => [...paintLayoutMap.values()],
    [paintLayoutMap],
  );

  paintLayoutsRef.current = paintLayouts;
  paintLayoutMapRef.current = paintLayoutMap;

  const cancelInProgress = useCallback(() => {
    textEditCancelRef.current?.();
    clearInProgressBoxDragRef.current?.();
    if (dragRef.current != null) {
      dragRef.current = null;
      clearRetargetLiveState();
      onDraggingChange?.(false);
    }
  }, [clearRetargetLiveState, dragRef, onDraggingChange]);

  useEffect(() => {
    if (discardInProgressRef == null) return;
    discardInProgressRef.current = cancelInProgress;
    return () => {
      discardInProgressRef.current = null;
    };
  }, [cancelInProgress, discardInProgressRef]);

  const setHoveredBubbleIdUnlessLocked = useCallback(
    (bubbleId: ScheduleId) => {
      if (
        isSpeechBubbleDragInteractionLocked() &&
        bubbleId !== speechBubbleDragInteractionLockBubbleId()
      ) {
        return;
      }
      setHoveredBubbleId(bubbleId);
      if (hoveredBubbleIdRef != null) {
        hoveredBubbleIdRef.current = bubbleId;
      }
    },
    [hoveredBubbleIdRef],
  );

  const clearHoveredBubbleIdOnLeave = useCallback(
    (bubbleId: ScheduleId) => {
      setHoveredBubbleId((current) => {
        if (current !== bubbleId) return current;
        if (
          hoveredBubbleIdRef != null &&
          hoveredBubbleIdRef.current === bubbleId
        ) {
          hoveredBubbleIdRef.current = null;
        }
        return null;
      });
    },
    [hoveredBubbleIdRef],
  );

  const remeasureBubble = useCallback((id: ScheduleId, height: number) => {
    const prev = heightByIdRef.current.get(id);
    if (prev === height) return;
    heightByIdRef.current.set(id, height);
    onBubbleHeightMeasured?.(id, height);
    bumpMeasure((value) => value + 1);
  }, [onBubbleHeightMeasured]);

  useEffect(() => {
    if (selectedBubbleId == null || editingBubbleId != null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]') != null) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onDeleteBubble(selectedBubbleId);
      selectBubble(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [editingBubbleId, onDeleteBubble, selectBubble, selectedBubbleId]);

  const clearBubbleSelection = useCallback(() => {
    selectBubble(null);
  }, [selectBubble]);
  useSpeechBubblePointer({
    hasBubbleSelection: selectedBubbleIds.length > 0,
    clearSelection: clearBubbleSelection,
  });

  useEffect(() => {
    if (selectedBubbleId == null) return;
    if (!list.some((bubble) => bubble.id === selectedBubbleId)) {
      selectBubble(null);
    }
  }, [list, selectBubble, selectedBubbleId]);

  useEffect(() => {
    if (editingBubbleId == null) return;
    if (findBubbleForEdit(editingBubbleId) == null) {
      textEdit.cancelEdit();
    }
  }, [editingBubbleId, findBubbleForEdit, textEdit]);

  const rowIdsKey = useMemo(
    () => rows.map((row) => visibleRowId(row)).join("\0"),
    [rows],
  );
  const prevRowIdsKeyRef = useRef<string | null>(null);
  const prevBubbleIdsRef = useRef<ReadonlySet<ScheduleId>>(new Set());
  useEffect(() => {
    const currentIds = new Set(list.map((bubble) => bubble.id));
    const prevIds = prevBubbleIdsRef.current;
    const added = list
      .map((bubble) => bubble.id)
      .filter((id) => !prevIds.has(id));
    const removed = [...prevIds].filter((id) => !currentIds.has(id));

    const skipBefore = skipBubbleAutoSelectIdsRef?.current;
    const rowKeysUnchanged =
      rows.length > 0 && prevRowIdsKeyRef.current === rowIdsKey;
    const shouldAutoSelect =
      rowKeysUnchanged &&
      added.length === 1 &&
      removed.length === 0 &&
      !skipBefore?.has(added[0]!);

    if (skipBubbleAutoSelectIdsRef) {
      const next = new Set(skipBefore ?? []);
      let changed = false;
      for (const id of added) {
        if (next.delete(id)) changed = true;
      }
      for (const id of skipBefore ?? []) {
        if (!currentIds.has(id) && next.delete(id)) changed = true;
      }
      if (changed) skipBubbleAutoSelectIdsRef.current = next;
    }

    if (prevRowIdsKeyRef.current !== rowIdsKey) {
      prevRowIdsKeyRef.current = rowIdsKey;
    }
    prevBubbleIdsRef.current = currentIds;

    if (shouldAutoSelect) {
      selectBubble(added[0]!);
    }
  }, [list, rowIdsKey, rows.length, selectBubble, skipBubbleAutoSelectIdsRef]);

  const collapseBubbleFromToggle = (bubbleId: ScheduleId) => {
    onToggleSpeechBubbleCollapsed?.(bubbleId);
  };

  if (bubblesHidden || list.length === 0) return null;

  const soleSelectedBubble = soleSelectedBubbleId(selectedBubbleIds);
  const selectedLayout =
    soleSelectedBubble != null
      ? paintLayouts.find((layout) => layout.bubble.id === soleSelectedBubble) ??
        null
      : null;
  const selectedCollapsed =
    soleSelectedBubble != null &&
    collapsedBubbleIds.has(soleSelectedBubble);
  const showRetargetHandle =
    canEditDocument &&
    !linkMode &&
    editingBubbleId == null &&
    selectedLayout != null &&
    singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds);

  return (
    <div
      ref={overlayRef}
      className="sidebar-bubbles-overlay"
      onWheel={(event) => onWheel(event.nativeEvent)}
    >
      <SpeechBubbleTails
        paintLayouts={paintLayouts}
        collapsedBubbleIds={collapsedBubbleIds}
        keyPrefix="tail-"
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
        marker={null}
        roundBoxOrigin={false}
        collapsedHasSidebarBubbleClass={true}
        emitAttachDataset={false}
        linkMode={linkMode}
        editingBubbleIdForBox={editingBubbleId}
        canEditDocument={canEditDocument}
        allowMove={true}
        allowResize={true}
        borderPxBox={borderPx.box}
        resolveShowResizeHits={() => canEditDocument && !linkMode}
        onBodyCapture={(event, bubble, region) => {
          captureRegionFromTarget(
            event as ReactPointerEvent<HTMLElement>,
            bubble.id,
            region,
          );
        }}
        showCollapseToggle={(editing) => !editing}
        onToggleCollapsed={collapseBubbleFromToggle}
        onSelect={selectBubble}
        onStartEdit={(bubble) => startEdit(bubble)}
        onBubbleContextMenu={onBubbleContextMenu}
        onResizeHitPointerDown={(bubble, event) =>
          beginResizeHit(bubble, event as ReactPointerEvent<HTMLElement>)
        }
        beginMove={(bubble, event) =>
          beginMove(bubble, event as ReactPointerEvent<HTMLElement>)
        }
        collapsedMarkerProps={(bubbleId) => ({
          onPointerEnter: () => setHoveredBubbleIdUnlessLocked(bubbleId),
          onPointerLeave: () => clearHoveredBubbleIdOnLeave(bubbleId),
        })}
        expandedShellProps={(bubble, collapsed, selected) => ({
          onPointerDown: (event) => {
            event.stopPropagation();
            const decision = speechBubblePointerDownDecision({
              target: event.target,
              button: event.button,
              bubbleId: bubble.id,
              editingBubbleId,
              linkMode,
              canEditDocument,
              bubbleCollapsed: collapsed,
              bubbleSelected: selected,
              allowMove: true,
              allowResize: true,
              listener: "shell",
            });
            if (decision.kind === "capture") {
              captureRegionFromTarget(event, bubble.id, decision.region);
            }
          },
          onPointerEnter: () => setHoveredBubbleIdUnlessLocked(bubble.id),
          onPointerLeave: () => clearHoveredBubbleIdOnLeave(bubble.id),
        })}
        textEdit={textEdit}
        isBubbleEditing={(bubbleId) => editingBubbleId === bubbleId}
        onMeasureHeight={remeasureBubble}
      />
      <ChartBubbleRetargetChrome
        overlayRef={overlayRef}
        paints={paintLayouts}
        allChartPaints={new Map()}
        staticCandidates={[]}
        rowRetargetCandidates={rowRetargetCandidates}
        bubbles={list}
        selectedBubbleId={selectedBubbleId}
        collapsedBubbleIds={collapsedBubbleIds}
        uiScale={uiScale}
        tailPreviewStrokeWidth={borderPx.tail}
        canEditDocument={canEditDocument}
        linkMode={linkMode}
        bubblesHidden={bubblesHidden}
        speechBubbleEditingId={editingBubbleId}
        onCommitRetarget={onCommitBubbleRetarget}
        onTailHitPointerDown={(layout, event) => {
          if (!canEditDocument || editingBubbleId != null || linkMode) return;
          const { bubble } = layout;
          const collapsed = collapsedBubbleIds.has(bubble.id);
          if (collapsed) return;
          if (event.button !== 0) return;
          const wasSelectedAtDown = selectedBubbleIds.includes(bubble.id);
          selectionGesture.captureOnPointerDown(
            event,
            bubble.id,
            "tail",
            wasSelectedAtDown,
          );
          if ("setPointerCapture" in event.currentTarget) {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (wasSelectedAtDown) {
            if (
              !singleBubbleActionAllowed(selectedBubbleIds, selectedTaskIds)
            ) {
              return;
            }
            beginRetarget(
              bubble,
              layout,
              collapsed,
              event,
              captureSpeechBubbleSelectionAtPress(
                selectedBubbleIds,
                selectedTaskIds,
              ),
              wasSelectedAtDown,
            );
            return;
          }
          pendingRetargetRef.current = {
            bubble,
            layout,
            collapsed,
            pointerId: event.pointerId,
            wasSelectedAtDown,
            selectionAtPress: captureSpeechBubbleSelectionAtPress(
              selectedBubbleIds,
              selectedTaskIds,
            ),
          };
        }}
        selectedBubbleIds={selectedBubbleIds}
        selectedTaskIds={selectedTaskIds}
        commandKey={commandKey}
        setSelectedBubbleIds={setSelectedBubbleIds}
        clearTaskSelection={clearTaskSelection}
        restoreTaskSelection={restoreTaskSelection}
        onSelectBubble={selectBubble}
        sidebarControlled={{
          showRetargetHandle,
          retargetActive,
          retargetHighlight,
          retargetPreviewEnd,
          rowCandidates: rowRetargetCandidates,
          bubbleCandidates: retargetBubbleCandidates,
          selectedLayout,
          selectedCollapsed,
          onBeginRetarget: (event) => {
            if (selectedLayout == null) return;
            beginRetarget(
              selectedLayout.bubble,
              selectedLayout,
              selectedCollapsed,
              event,
              captureSpeechBubbleSelectionAtPress(
                selectedBubbleIds,
                selectedTaskIds,
              ),
              true,
            );
          },
        }}
      />
    </div>
  );
}