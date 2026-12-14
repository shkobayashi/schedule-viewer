import type {
  CSSProperties,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import type { ScheduleId } from "../model/types";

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
  shellTypography?: CSSProperties;
  hasCustomFill: boolean;
  shellColor?: string;
  onToggleCollapsed: (bubbleId: ScheduleId) => void;
  onSelect?: (bubbleId: ScheduleId) => void;
  onBubbleContextMenu?: (bubbleId: ScheduleId, x: number, y: number) => void;
  collapsedMarkerProps?: {
    onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
    onDoubleClick?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
    onPointerEnter?: () => void;
    onPointerLeave?: () => void;
  };
  expandedShellProps?: {
    onPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onClick?: (event: ReactMouseEvent<HTMLDivElement>) => void;
    onDoubleClick?: (event: ReactMouseEvent<HTMLDivElement>) => void;
    onPointerEnter?: () => void;
    onPointerLeave?: () => void;
    onContextMenu?: (event: ReactMouseEvent<HTMLDivElement>) => void;
  };
  showCollapseToggle?: boolean;
  expandedBorderTopWidthPx?: number;
  children: ReactNode;
};

function markerDataset(
  marker: SpeechBubbleBoxMarker,
): Record<string, string> | undefined {
  if (marker == null) return undefined;
  return { [marker]: "" };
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
    shellTypography,
    hasCustomFill,
    shellColor,
    onToggleCollapsed,
    onSelect,
    onBubbleContextMenu,
    collapsedMarkerProps,
    expandedShellProps,
    showCollapseToggle = true,
    expandedBorderTopWidthPx,
    children,
  } = props;

  const positionLeft = roundBoxOrigin ? Math.round(boxLeft) : boxLeft;
  const positionTop = roundBoxOrigin ? Math.round(boxTop) : boxTop;
  const markerAttrs = markerDataset(marker);
  const attachAttrs =
    emitAttachDataset && attachSide != null && attachRatio != null
      ? {
          "data-attach-side": attachSide,
          "data-attach-ratio": String(attachRatio),
        }
      : undefined;

  const handleContextMenu = (
    event: ReactMouseEvent<HTMLElement>,
    guardLinkMode: boolean,
  ) => {
    if (guardLinkMode && linkMode) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect?.(bubbleId);
    onBubbleContextMenu?.(bubbleId, event.clientX, event.clientY);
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
        onPointerDown={collapsedMarkerProps?.onPointerDown}
        onClick={(event) => {
          event.stopPropagation();
          onToggleCollapsed(bubbleId);
        }}
        onDoubleClick={collapsedMarkerProps?.onDoubleClick}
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
      className={`sidebar-bubble${selected ? " selected" : ""}${
        hasCustomFill ? " sidebar-bubble--custom-fill" : ""
      }`}
      style={{
        left: positionLeft,
        top: positionTop,
        width: boxWidth,
        ...(expandedBorderTopWidthPx != null
          ? { borderTopWidth: `${expandedBorderTopWidthPx}px` }
          : {}),
        ...shellTypography,
        ...(shellColor != null ? { color: shellColor } : {}),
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
      onClick={expandedShellProps?.onClick}
      onDoubleClick={expandedShellProps?.onDoubleClick}
      onPointerEnter={expandedShellProps?.onPointerEnter}
      onPointerLeave={expandedShellProps?.onPointerLeave}
      onContextMenu={(event) => {
        if (expandedShellProps?.onContextMenu != null) {
          expandedShellProps.onContextMenu(event);
          return;
        }
        handleContextMenu(event, true);
      }}
    >
      {children}
      {showCollapseToggle ? (
        <button
          type="button"
          className="sidebar-bubble-toggle"
          tabIndex={-1}
          aria-expanded={true}
          aria-label="吹き出しを畳む"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onToggleCollapsed(bubbleId);
          }}
        >
          {"\u2212"}
        </button>
      ) : null}
    </div>
  );
}