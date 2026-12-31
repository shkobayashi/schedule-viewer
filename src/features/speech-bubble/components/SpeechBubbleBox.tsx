// 責務: 吹き出し1つの本文、畳み、装飾、辺と角の当たりを描く。

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { EXPLANATION_OVERLAY_CAPTURE_ATTR } from "../../mcp/model/captureMainForMcp";
import {
  BUBBLE_MOVE_THRESHOLD_PX,
  hitTest,
  speechBubbleCornerHitInlineStyle,
  speechBubbleEdgeHitInlineStyle,
} from "../model/speechBubbleGesture";
import {
  speechBubbleClickDecision,
  speechBubbleClickTextRange,
} from "../model/speechBubbleClick";
import {
  speechBubbleCollapseToggleDecision,
  type SpeechBubbleCollapseToggleDecision,
} from "../model/speechBubbleCollapseToggle";
import { speechBubbleContextMenuDecision } from "../model/speechBubbleContextMenu";
import {
  speechBubblePointerModifiers,
  speechBubbleSelectionAction,
} from "../model/speechBubbleSelection";
import type { ScheduleId } from "../../../core/schedule/types";

export type SpeechBubbleBoxMarker =
  | "data-chart-bar-bubble"
  | "data-chart-milestone-bubble"
  | "data-chart-link-bubble"
  | null;

type SpeechBubbleBoxProps = {
  bubbleId: ScheduleId;
  bubbleText: string;
  collapsed: boolean;
  selected: boolean;
  boxLeft: number;
  boxTop: number;
  boxWidth: number;
  boxHeight: number;
  chromeStyle: CSSProperties;
  marker: SpeechBubbleBoxMarker;
  roundBoxOrigin: boolean;
  collapsedHasSidebarBubbleClass: boolean;
  emitAttachDataset: boolean;
  attachSide?: string;
  attachRatio?: number;
  linkMode?: boolean;
  commandKey?: boolean;
  editingBubbleId?: string | null;
  shellTypography?: CSSProperties;
  shellColor?: string;
  onToggleCollapsed: (bubbleId: ScheduleId) => void;
  onSelect?: (bubbleId: ScheduleId) => void;
  onStartEdit?: () => void;
  onBubbleContextMenu?: (bubbleId: ScheduleId, x: number, y: number) => void;
  collapsedMarkerProps?: {
    onPointerEnter?: () => void;
    onPointerLeave?: () => void;
  };
  expandedShellProps?: {
    onPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerEnter?: () => void;
    onPointerLeave?: () => void;
  };
  showCollapseToggle?: boolean;
  expandedBorderTopWidthPx?: number;
  showResizeHits?: boolean;
  uiScale?: number;
  resizeHitBorderBoxPx?: number;
  onResizeHitPointerDown?: (
    event: ReactPointerEvent<HTMLElement>,
  ) => void;
  children: ReactNode;
};

const BUBBLE_EDGES = ["left", "right", "top", "bottom"] as const;
const BUBBLE_CORNERS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;

function markerDataset(
  marker: SpeechBubbleBoxMarker,
): Record<string, string> | undefined {
  if (marker == null) return undefined;
  return { [marker]: "" };
}

function speechBubbleShellFillStyle(
  chromeStyle: CSSProperties,
): CSSProperties {
  if (chromeStyle.backgroundColor != null) {
    return { backgroundColor: chromeStyle.backgroundColor };
  }
  return {};
}

function applySpeechBubbleCollapseToggle(
  event: { stopPropagation: () => void },
  input: {
    phase: "pointerdown" | "click" | "dblclick";
    collapsed: boolean;
    distancePx: number;
    onToggleCollapsed: () => void;
    onStartEdit?: () => void;
  },
): SpeechBubbleCollapseToggleDecision {
  const decision = speechBubbleCollapseToggleDecision({
    phase: input.phase,
    collapsed: input.collapsed,
    distancePx: input.distancePx,
  });
  if (decision.kind === "toggle") {
    if (decision.stopPropagation) {
      event.stopPropagation();
    }
    input.onToggleCollapsed();
    return decision;
  }
  if (decision.kind === "start-edit") {
    if (decision.stopPropagation) {
      event.stopPropagation();
    }
    input.onStartEdit?.();
    return decision;
  }
  if (decision.kind === "stop") {
    if (decision.stopPropagation) {
      event.stopPropagation();
    }
    return decision;
  }
  if (decision.kind === "pass") {
    return decision;
  }
  return decision;
}

export function SpeechBubbleBox(props: SpeechBubbleBoxProps) {
  const {
    bubbleId,
    bubbleText,
    collapsed,
    selected,
    boxLeft,
    boxTop,
    boxWidth,
    boxHeight,
    chromeStyle,
    marker,
    roundBoxOrigin,
    collapsedHasSidebarBubbleClass,
    emitAttachDataset,
    attachSide,
    attachRatio,
    linkMode = false,
    commandKey = false,
    editingBubbleId = null,
    shellTypography,
    shellColor,
    onToggleCollapsed,
    onSelect,
    onStartEdit,
    onBubbleContextMenu,
    collapsedMarkerProps,
    expandedShellProps,
    showCollapseToggle = true,
    expandedBorderTopWidthPx,
    showResizeHits = false,
    uiScale = 1,
    resizeHitBorderBoxPx = 1,
    onResizeHitPointerDown,
    children,
  } = props;

  const positionLeft = roundBoxOrigin ? Math.round(boxLeft) : boxLeft;
  const positionTop = roundBoxOrigin ? Math.round(boxTop) : boxTop;
  const collapseToggleMaxDistancePxRef = useRef(0);
  const collapseTogglePointerOriginRef = useRef<{
    x: number;
    y: number;
  } | null>(null);
  const collapseTogglePartnerClickListenerRef = useRef<
    ((event: MouseEvent) => void) | null
  >(null);
  const collapseTogglePartnerPointerDownListenerRef = useRef<
    ((event: PointerEvent) => void) | null
  >(null);
  const collapseTogglePartnerTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const collapseTogglePartnerCollapsedPhaseRef = useRef(false);
  const collapseTogglePartnerOriginRef = useRef<{
    x: number;
    y: number;
  } | null>(null);
  const onToggleCollapsedRef = useRef(onToggleCollapsed);
  onToggleCollapsedRef.current = onToggleCollapsed;

  const removeCollapseTogglePartnerClickListener = () => {
    const listener = collapseTogglePartnerClickListenerRef.current;
    if (listener != null) {
      window.removeEventListener("click", listener, true);
      collapseTogglePartnerClickListenerRef.current = null;
    }
    const pointerDownListener =
      collapseTogglePartnerPointerDownListenerRef.current;
    if (pointerDownListener != null) {
      window.removeEventListener("pointerdown", pointerDownListener, true);
      collapseTogglePartnerPointerDownListenerRef.current = null;
    }
    const timeout = collapseTogglePartnerTimeoutRef.current;
    if (timeout != null) {
      clearTimeout(timeout);
      collapseTogglePartnerTimeoutRef.current = null;
    }
    collapseTogglePartnerOriginRef.current = null;
  };

  useEffect(() => {
    return () => {
      removeCollapseTogglePartnerClickListener();
    };
  }, []);

  const handleCollapseTogglePointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    collapsedPhase: boolean,
  ) => {
    collapseToggleMaxDistancePxRef.current = 0;
    collapseTogglePointerOriginRef.current = {
      x: event.clientX,
      y: event.clientY,
    };
    applySpeechBubbleCollapseToggle(event, {
      phase: "pointerdown",
      collapsed: collapsedPhase,
      distancePx: 0,
      onToggleCollapsed: () => onToggleCollapsed(bubbleId),
      onStartEdit,
    });
  };

  const handleCollapseTogglePointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    const origin = collapseTogglePointerOriginRef.current;
    if (origin == null) {
      return;
    }
    const distancePx = Math.hypot(
      event.clientX - origin.x,
      event.clientY - origin.y,
    );
    if (distancePx > collapseToggleMaxDistancePxRef.current) {
      collapseToggleMaxDistancePxRef.current = distancePx;
    }
  };

  const armCollapseTogglePartnerClickListener = (
    collapsedPhase: boolean,
    clientX: number,
    clientY: number,
  ) => {
    removeCollapseTogglePartnerClickListener();
    collapseTogglePartnerCollapsedPhaseRef.current = collapsedPhase;
    collapseTogglePartnerOriginRef.current = { x: clientX, y: clientY };
    const listener = (partnerEvent: MouseEvent) => {
      removeCollapseTogglePartnerClickListener();
      if (partnerEvent.detail >= 2) {
        handleCollapseToggleClick(
          partnerEvent,
          collapseTogglePartnerCollapsedPhaseRef.current,
        );
      }
    };
    collapseTogglePartnerClickListenerRef.current = listener;
    window.addEventListener("click", listener, true);

    const pointerDownListener = (event: PointerEvent) => {
      const origin = collapseTogglePartnerOriginRef.current;
      if (origin == null) {
        removeCollapseTogglePartnerClickListener();
        return;
      }
      const distancePx = Math.hypot(
        event.clientX - origin.x,
        event.clientY - origin.y,
      );
      if (distancePx >= BUBBLE_MOVE_THRESHOLD_PX) {
        removeCollapseTogglePartnerClickListener();
      }
    };
    collapseTogglePartnerPointerDownListenerRef.current = pointerDownListener;
    window.addEventListener("pointerdown", pointerDownListener, true);

    collapseTogglePartnerTimeoutRef.current = setTimeout(() => {
      collapseTogglePartnerTimeoutRef.current = null;
      removeCollapseTogglePartnerClickListener();
    }, 500);
  };

  const handleCollapseToggleClick = (
    event: {
      detail: number;
      stopPropagation: () => void;
      clientX: number;
      clientY: number;
    },
    collapsedPhase: boolean,
  ) => {
    if (event.detail >= 2) {
      applySpeechBubbleCollapseToggle(event, {
        phase: "click",
        collapsed: collapsedPhase,
        distancePx: 0,
        onToggleCollapsed: () => onToggleCollapsedRef.current(bubbleId),
        onStartEdit,
      });
      collapseToggleMaxDistancePxRef.current = 0;
      collapseTogglePointerOriginRef.current = null;
      return;
    }

    const distancePx = collapseToggleMaxDistancePxRef.current;
    const decision = applySpeechBubbleCollapseToggle(event, {
      phase: "click",
      collapsed: collapsedPhase,
      distancePx,
      onToggleCollapsed: () => onToggleCollapsed(bubbleId),
      onStartEdit,
    });
    if (decision.kind === "toggle") {
      armCollapseTogglePartnerClickListener(
        collapsedPhase,
        event.clientX,
        event.clientY,
      );
    }
    collapseToggleMaxDistancePxRef.current = 0;
    collapseTogglePointerOriginRef.current = null;
  };

  const handleCollapseToggleDoubleClick = (
    event: ReactMouseEvent<HTMLButtonElement>,
    collapsedPhase: boolean,
  ) => {
    applySpeechBubbleCollapseToggle(event, {
      phase: "dblclick",
      collapsed: collapsedPhase,
      distancePx: collapseToggleMaxDistancePxRef.current,
      onToggleCollapsed: () => onToggleCollapsed(bubbleId),
      onStartEdit,
    });
  };

  const markerAttrs = markerDataset(marker);
  const attachAttrs =
    emitAttachDataset && attachSide != null && attachRatio != null
      ? {
          "data-attach-side": attachSide,
          "data-attach-ratio": String(attachRatio),
        }
      : undefined;

  const applySpeechBubbleClick = (
    event: ReactMouseEvent<HTMLDivElement>,
    clickCount: number,
  ) => {
    const decision = speechBubbleClickDecision({
      target: event.target,
      clickCount,
      linkMode,
    });
    if (decision === "select") {
      const hit = hitTest({ target: event.target });
      const region = hit.kind === "hit" ? hit.region : "outside";
      const selection = speechBubbleSelectionAction({
        phase: "click",
        button: 0,
        wasSelectedAtDown: selected,
        region,
        distancePx: 0,
        linkMode: linkMode ?? false,
        modifiers: speechBubblePointerModifiers(event),
        commandKey,
      });
      if (selection.kind === "select-single") {
        onSelect?.(bubbleId);
      }
      return;
    }
    if (decision === "start-edit") {
      onStartEdit?.();
      return;
    }
    if (decision === "select-all") {
      if (event.target instanceof HTMLTextAreaElement) {
        const range = speechBubbleClickTextRange(
          "select-all",
          event.target.value.length,
        );
        event.target.setSelectionRange(range.start, range.end);
      } else {
        onStartEdit?.();
      }
      return;
    }
    if (decision === "keep-native") {
      return;
    }
  };

  const handleContextMenu = (
    event: ReactMouseEvent<HTMLElement>,
    guardLinkMode: boolean,
  ) => {
    const decision = speechBubbleContextMenuDecision({
      target: event.target,
      editingBubbleId,
      linkMode,
      guardLinkMode,
    });
    if (decision.kind === "bubble-menu") {
      event.preventDefault();
      event.stopPropagation();
      if (decision.select) {
        onSelect?.(bubbleId);
      }
      onBubbleContextMenu?.(bubbleId, event.clientX, event.clientY);
    }
  };

  if (collapsed) {
    const collapsedClass = collapsedHasSidebarBubbleClass
      ? `sidebar-bubble sidebar-bubble-toggle sidebar-bubble-collapsed-marker${
          selected ? " selected" : ""
        }`
      : `sidebar-bubble-toggle sidebar-bubble-collapsed-marker${
          selected ? " selected" : ""
        }`;

    return (
      <button
        key={bubbleId}
        type="button"
        data-bubble-id={bubbleId}
        {...markerAttrs}
        {...attachAttrs}
        title={bubbleText}
        tabIndex={-1}
        className={collapsedClass}
        style={{
          left: positionLeft,
          top: positionTop,
          width: boxWidth,
          height: boxHeight,
          ...chromeStyle,
        }}
        aria-expanded={false}
        aria-label="吹き出しを展開"
        onPointerDown={(event) => {
          handleCollapseTogglePointerDown(event, true);
        }}
        onPointerMove={handleCollapseTogglePointerMove}
        onClick={(event) => {
          handleCollapseToggleClick(event, true);
        }}
        onDoubleClick={(event) => {
          handleCollapseToggleDoubleClick(event, true);
        }}
        onPointerEnter={collapsedMarkerProps?.onPointerEnter}
        onPointerLeave={collapsedMarkerProps?.onPointerLeave}
        onContextMenu={(event) => handleContextMenu(event, !collapsedHasSidebarBubbleClass)}
      >
        +
      </button>
    );
  }

  return (
    <div
      key={bubbleId}
      data-bubble-id={bubbleId}
      {...markerAttrs}
      {...attachAttrs}
      className={`sidebar-bubble${selected ? " selected" : ""}`}
      style={{
        left: positionLeft,
        top: positionTop,
        width: boxWidth,
        ...(expandedBorderTopWidthPx != null
          ? { borderWidth: `${expandedBorderTopWidthPx}px` }
          : {}),
        ...shellTypography,
        ...(shellColor != null ? { color: shellColor } : {}),
        ...speechBubbleShellFillStyle(chromeStyle),
      }}
      onPointerDown={(event) => {
        if (expandedShellProps?.onPointerDown != null) {
          expandedShellProps.onPointerDown(event);
          return;
        }
        if (linkMode) return;
        event.stopPropagation();
        onSelect?.(bubbleId);
      }}
      onClick={(event) => {
        event.stopPropagation();
        const clickCount = event.detail >= 1 ? event.detail : 1;
        applySpeechBubbleClick(event, clickCount);
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        const clickCount = event.detail >= 2 ? event.detail : 2;
        applySpeechBubbleClick(event, clickCount);
      }}
      onPointerEnter={expandedShellProps?.onPointerEnter}
      onPointerLeave={expandedShellProps?.onPointerLeave}
      onContextMenu={(event) => handleContextMenu(event, false)}
    >
      {children}
      {showResizeHits ? (
        <>
          {BUBBLE_EDGES.map((edge) => (
            <div
              key={edge}
              className={`sidebar-bubble-edge-hit${
                edge === "right" ? " sidebar-bubble-resize-handle" : ""
              }`}
              data-bubble-id={bubbleId}
              data-bubble-edge={edge}
              {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
              aria-hidden
              style={speechBubbleEdgeHitInlineStyle(
                edge,
                uiScale,
                resizeHitBorderBoxPx,
              )}
              onPointerDown={(event) => {
                onResizeHitPointerDown?.(event);
              }}
              onMouseDown={(event) => {
                if (onResizeHitPointerDown == null) return;
                onResizeHitPointerDown({
                  button: event.button,
                  pointerId: 1,
                  clientX: event.clientX,
                  clientY: event.clientY,
                  stopPropagation: () => event.stopPropagation(),
                  preventDefault: () => event.preventDefault(),
                  currentTarget: event.currentTarget,
                  target: event.target,
                } as unknown as ReactPointerEvent<HTMLElement>);
              }}
            />
          ))}
          {BUBBLE_CORNERS.map((corner) => (
            <div
              key={corner}
              className="sidebar-bubble-corner-hit"
              data-bubble-id={bubbleId}
              data-bubble-corner={corner}
              {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
              aria-hidden
              style={speechBubbleCornerHitInlineStyle(
                corner,
                uiScale,
                resizeHitBorderBoxPx,
              )}
              onPointerDown={(event) => {
                onResizeHitPointerDown?.(event);
              }}
              onMouseDown={(event) => {
                if (onResizeHitPointerDown == null) return;
                onResizeHitPointerDown({
                  button: event.button,
                  pointerId: 1,
                  clientX: event.clientX,
                  clientY: event.clientY,
                  stopPropagation: () => event.stopPropagation(),
                  preventDefault: () => event.preventDefault(),
                  currentTarget: event.currentTarget,
                  target: event.target,
                } as unknown as ReactPointerEvent<HTMLElement>);
              }}
            />
          ))}
        </>
      ) : null}
      {showCollapseToggle ? (
        <button
          type="button"
          className="sidebar-bubble-toggle"
          tabIndex={-1}
          aria-expanded={true}
          aria-label="吹き出しを畳む"
          onPointerDown={(event) => {
            handleCollapseTogglePointerDown(event, false);
          }}
          onPointerMove={handleCollapseTogglePointerMove}
          onClick={(event) => {
            handleCollapseToggleClick(event, false);
          }}
          onDoubleClick={(event) => {
            handleCollapseToggleDoubleClick(event, false);
          }}
        >
          {"\u2212"}
        </button>
      ) : null}
    </div>
  );
}

export type SpeechBubbleTextProps = {
  bubbleId: ScheduleId;
  text: string;
  editing: boolean;
  draftText: string;
  shellStyle: CSSProperties;
  textTypography: CSSProperties;
  uiScale: number;
  layoutWidth: number;
  editTextareaRef: import("react").RefObject<HTMLTextAreaElement | null>;
  onDraftTextChange: (value: string) => void;
  onCommitEdit: (bubbleId: ScheduleId) => void;
  onEditKeyDown: (
    bubbleId: ScheduleId,
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) => void;
  onTextareaPointerDown: () => void;
  onMeasure: (height: number) => void;
  onBodyPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
};

export function SpeechBubbleText(props: SpeechBubbleTextProps) {
  const {
    bubbleId,
    text,
    editing,
    draftText,
    shellStyle,
    textTypography,
    uiScale,
    layoutWidth,
    editTextareaRef,
    onDraftTextChange,
    onCommitEdit,
    onEditKeyDown,
    onTextareaPointerDown,
    onMeasure,
    onBodyPointerDown,
  } = props;

  const bodyRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (editing) return;
    const el = bodyRef.current;
    if (el == null) return;
    onMeasure(el.offsetHeight);
  }, [editing, onMeasure, text, uiScale, layoutWidth, textTypography]);

  if (editing) {
    return (
      <textarea
        ref={editTextareaRef}
        className="sidebar-bubble-textarea"
        value={draftText}
        autoFocus
        rows={1}
        style={{ ...shellStyle, userSelect: "text" }}
        onChange={(event) => onDraftTextChange(event.target.value)}
        onBlur={() => onCommitEdit(bubbleId)}
        onKeyDown={(event) => onEditKeyDown(bubbleId, event)}
        onKeyUp={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          onTextareaPointerDown();
          event.stopPropagation();
        }}
      />
    );
  }

  return (
    <div
      ref={bodyRef}
      className="sidebar-bubble-body"
      style={{ ...textTypography, userSelect: "none" }}
      aria-hidden
      onPointerDown={onBodyPointerDown}
    >
      <span className="sidebar-bubble-text" style={{ userSelect: "none" }}>
        {text}
      </span>
    </div>
  );
}