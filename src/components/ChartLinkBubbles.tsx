import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from "react";
import { useChartSpeechBubbleInlineEdit } from "./chartSpeechBubbleInlineEdit";
import { ChartBubbleRetargetChrome } from "./ChartBubbleRetargetChrome";
import type { ChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import type { BubbleAttach } from "../model/types";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  chartLinkSpeechBubbles,
  layoutVisibleChartLinkBubblePaints,
} from "../model/chartLinkBubbleLayout";
import {
  sidebarBubbleDisplayBox,
  type RowRetargetCandidate,
  type SidebarBubblePaintLayout,
} from "../model/bubbleLayout";
import {
  speechBubbleChromeStyle,
  speechBubbleCollapsedMarkerLayoutStyle,
  speechBubbleTextAlignStyle,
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
  requestEditBubbleId?: ScheduleId | null;
  onRequestEditBubbleConsumed?: () => void;
  onSpeechBubbleEditingIdChange?: (bubbleId: ScheduleId | null) => void;
  onCommitSpeechBubbleText?: (bubbleId: ScheduleId, text: string) => void;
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
  requestEditBubbleId = null,
  onRequestEditBubbleConsumed,
  onSpeechBubbleEditingIdChange,
  onCommitSpeechBubbleText,
  onCommitSpeechBubbleRetarget,
  onSpeechBubbleDraggingChange,
  rowRetargetCandidates = [],
}: ChartLinkBubblesProps) {
  const heightByIdRef = useRef(new Map<ScheduleId, number>());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [, bumpMeasure] = useState(0);

  const list = useMemo(() => chartLinkSpeechBubbles(bubbles), [bubbles]);
  const bubbleIds = useMemo(
    () => new Set(list.map((bubble) => bubble.id)),
    [list],
  );
  const inlineEdit = useChartSpeechBubbleInlineEdit({
    list,
    bubbleIds,
    canEditDocument,
    requestEditBubbleId,
    onRequestEditBubbleConsumed,
    onEditingBubbleIdChange: onSpeechBubbleEditingIdChange,
    onCommitBubbleText: onCommitSpeechBubbleText ?? (() => {}),
  });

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
          canEditDocument,
          editingBubbleId: inlineEdit.editingBubbleId,
          draftText: inlineEdit.draftText,
          setDraftText: inlineEdit.setDraftText,
          editTextareaRef: inlineEdit.editTextareaRef,
          escapeRestoreTextRef: inlineEdit.escapeRestoreTextRef,
          commitEdit: inlineEdit.commitEdit,
          onEditKeyDown: inlineEdit.onEditKeyDown,
          startEdit: inlineEdit.startEdit,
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
  onSelect: (id: ScheduleId) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  onToggleSpeechBubbleCollapsed?: (bubbleId: ScheduleId) => void;
  remeasure: (id: ScheduleId, height: number) => void;
  linkMode: boolean;
  canEditDocument: boolean;
  editingBubbleId: ScheduleId | null;
  draftText: string;
  setDraftText: (value: string) => void;
  editTextareaRef: RefObject<HTMLTextAreaElement | null>;
  escapeRestoreTextRef: MutableRefObject<string | null>;
  commitEdit: (bubbleId: ScheduleId) => void;
  onEditKeyDown: (
    bubbleId: ScheduleId,
    event: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => void;
  startEdit: (bubble: SpeechBubble) => void;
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
          ...speechBubbleCollapsedMarkerLayoutStyle,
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
  const alignStyle = speechBubbleTextAlignStyle(bubble);
  const bodyFillStyle =
    chrome.backgroundColor != null
      ? { backgroundColor: chrome.backgroundColor }
      : undefined;
  const editing = params.editingBubbleId === bubble.id;
  const shellTypography = {
    fontSize: textTypography.fontSize,
    fontWeight: textTypography.fontWeight,
    lineHeight: textTypography.lineHeight,
    ...(chrome.color != null ? { color: chrome.color } : {}),
  };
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
        ...shellTypography,
      }}
      onPointerDown={(event) => {
        if (params.linkMode) return;
        event.stopPropagation();
        params.onSelect(bubble.id);
      }}
      onDoubleClick={(event) => {
        if (params.linkMode || !params.canEditDocument) return;
        event.stopPropagation();
        params.startEdit(bubble);
      }}
      onContextMenu={(event) => {
        if (params.linkMode) return;
        event.preventDefault();
        event.stopPropagation();
        params.onSelect(bubble.id);
        params.onBubbleContextMenu(bubble.id, event.clientX, event.clientY);
      }}
    >
      {editing ? (
        <textarea
          ref={params.editTextareaRef}
          className="sidebar-bubble-textarea"
          value={params.draftText}
          autoFocus
          rows={1}
          style={{ ...shellTypography, ...alignStyle, ...bodyFillStyle }}
          onChange={(event) => params.setDraftText(event.target.value)}
          onBlur={() => params.commitEdit(bubble.id)}
          onKeyDown={(event) => params.onEditKeyDown(bubble.id, event)}
          onKeyUp={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            params.escapeRestoreTextRef.current = params.draftText;
            event.stopPropagation();
          }}
        />
      ) : (
        <div
          className="sidebar-bubble-body"
          ref={(node) => {
            if (node == null) return;
            params.remeasure(bubble.id, node.getBoundingClientRect().height);
          }}
          onDoubleClick={(event) => {
            if (params.linkMode || !params.canEditDocument) return;
            event.stopPropagation();
            params.startEdit(bubble);
          }}
          style={{ ...alignStyle, ...bodyFillStyle }}
        >
          {bubble.text}
        </div>
      )}
      {editing ? null : (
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
      )}
    </div>
  );
}