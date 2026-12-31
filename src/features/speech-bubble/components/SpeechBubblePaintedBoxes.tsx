// 責務: 計算済みの配置から、箱と本文をまとめて描く。

import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";
import {
  SpeechBubbleBox,
  SpeechBubbleText,
  type SpeechBubbleBoxMarker,
} from "./SpeechBubbleBox";
import {
  speechBubbleChromeStyle,
  speechBubbleTextTypography,
} from "../model/bubbles";
import { speechBubblePointerDownDecision } from "../model/speechBubblePointerDown";
import type {
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

export type SpeechBubblePaintedLayout = {
  bubble: SpeechBubble;
  box: { width: number };
};

export type SpeechBubblePaintedDisplayBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type SpeechBubblePaintedBoxesTextEdit = {
  editingBubbleId: ScheduleId | null;
  draftText: string;
  editTextareaRef: RefObject<HTMLTextAreaElement | null>;
  setDraftText: (text: string) => void;
  commitEdit: (bubbleId: ScheduleId) => void;
  onEditKeyDown: (
    bubbleId: ScheduleId,
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) => void;
  bindTextareaPointerDown: () => void;
};

export type SpeechBubblePaintedBoxesProps<
  TLayout extends SpeechBubblePaintedLayout = SpeechBubblePaintedLayout,
> = {
  paintLayouts: readonly TLayout[];
  resolveDisplayBox: (
    layout: TLayout,
    collapsed: boolean,
  ) => SpeechBubblePaintedDisplayBox;
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  uiScale: number;
  selectedBubbleIds: readonly ScheduleId[];
  marker: SpeechBubbleBoxMarker;
  roundBoxOrigin: boolean;
  collapsedHasSidebarBubbleClass: boolean;
  emitAttachDataset: boolean;
  linkMode: boolean;
  editingBubbleIdForBox: ScheduleId | null;
  canEditDocument: boolean;
  allowMove: boolean;
  allowResize: boolean;
  borderPxBox: number;
  resolveShowResizeHits: (collapsed: boolean) => boolean;
  onBodyCapture: (
    event: ReactPointerEvent<Element>,
    bubble: SpeechBubble,
    region: "edge" | "body" | "text",
  ) => void;
  showCollapseToggle: (editing: boolean) => boolean;
  onToggleCollapsed: (bubbleId: ScheduleId) => void;
  onSelect: (bubbleId: ScheduleId | null) => void;
  onStartEdit?: (bubble: SpeechBubble) => void;
  onBubbleContextMenu: (bubbleId: ScheduleId, x: number, y: number) => void;
  onResizeHitPointerDown: (
    bubble: SpeechBubble,
    event: ReactPointerEvent<Element>,
  ) => void;
  beginMove: (bubble: SpeechBubble, event: ReactPointerEvent<Element>) => void;
  collapsedMarkerProps?: (
    bubbleId: ScheduleId,
  ) =>
    | {
        onPointerEnter?: () => void;
        onPointerLeave?: () => void;
      }
    | undefined;
  expandedShellProps?: (
    bubble: SpeechBubble,
    collapsed: boolean,
    selected: boolean,
  ) =>
    | {
        onPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
        onPointerEnter?: () => void;
        onPointerLeave?: () => void;
      }
    | undefined;
  textEdit: SpeechBubblePaintedBoxesTextEdit;
  isBubbleEditing: (bubbleId: ScheduleId) => boolean;
  onMeasureHeight: (bubbleId: ScheduleId, height: number) => void;
};

export function SpeechBubblePaintedBoxes<
  TLayout extends SpeechBubblePaintedLayout = SpeechBubblePaintedLayout,
>({
  paintLayouts,
  resolveDisplayBox,
  collapsedBubbleIds,
  uiScale,
  selectedBubbleIds,
  marker,
  roundBoxOrigin,
  collapsedHasSidebarBubbleClass,
  emitAttachDataset,
  linkMode,
  editingBubbleIdForBox,
  canEditDocument,
  allowMove,
  allowResize,
  borderPxBox,
  resolveShowResizeHits,
  onBodyCapture,
  showCollapseToggle,
  onToggleCollapsed,
  onSelect,
  onStartEdit,
  onBubbleContextMenu,
  onResizeHitPointerDown,
  beginMove,
  collapsedMarkerProps,
  expandedShellProps,
  textEdit,
  isBubbleEditing,
  onMeasureHeight,
}: SpeechBubblePaintedBoxesProps<TLayout>) {
  return (
    <>
      {paintLayouts.map((layout) => {
        const bubble = layout.bubble;
        const collapsed = collapsedBubbleIds.has(bubble.id);
        const displayBox = resolveDisplayBox(layout, collapsed);
        const chrome = speechBubbleChromeStyle(bubble);
        const textTypography = speechBubbleTextTypography(bubble, uiScale);
        const editing = isBubbleEditing(bubble.id);
        const selected = selectedBubbleIds.includes(bubble.id);
        const shellTypography: CSSProperties = {
          fontSize: textTypography.fontSize,
          fontWeight: textTypography.fontWeight,
          lineHeight: textTypography.lineHeight,
          ...(textTypography.textAlign != null
            ? { textAlign: textTypography.textAlign }
            : {}),
        };
        const shellStyle: CSSProperties = {
          ...(chrome.color != null ? { color: chrome.color } : {}),
          ...shellTypography,
        };

        return (
          <SpeechBubbleBox
            key={bubble.id}
            bubbleId={bubble.id}
            bubbleText={bubble.text}
            collapsed={collapsed}
            selected={selected}
            boxLeft={displayBox.left}
            boxTop={displayBox.top}
            boxWidth={displayBox.width}
            boxHeight={displayBox.height}
            chromeStyle={chrome}
            marker={marker}
            roundBoxOrigin={roundBoxOrigin}
            collapsedHasSidebarBubbleClass={collapsedHasSidebarBubbleClass}
            emitAttachDataset={emitAttachDataset}
            attachSide={emitAttachDataset ? bubble.attach.side : undefined}
            attachRatio={
              emitAttachDataset ? bubble.attach.ratio : undefined
            }
            linkMode={linkMode}
            editingBubbleId={editingBubbleIdForBox}
            shellTypography={shellTypography}
            shellColor={chrome.color ?? undefined}
            onToggleCollapsed={onToggleCollapsed}
            onSelect={onSelect}
            onStartEdit={
              onStartEdit != null ? () => onStartEdit(bubble) : undefined
            }
            onBubbleContextMenu={onBubbleContextMenu}
            showCollapseToggle={showCollapseToggle(editing)}
            collapsedMarkerProps={collapsedMarkerProps?.(bubble.id)}
            expandedShellProps={expandedShellProps?.(
              bubble,
              collapsed,
              selected,
            )}
            expandedBorderTopWidthPx={borderPxBox}
            showResizeHits={resolveShowResizeHits(collapsed)}
            uiScale={uiScale}
            resizeHitBorderBoxPx={borderPxBox}
            onResizeHitPointerDown={(event) =>
              onResizeHitPointerDown(bubble, event)
            }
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
              onMeasure={(height) => onMeasureHeight(bubble.id, height)}
              onBodyPointerDown={(event) => {
                const decision = speechBubblePointerDownDecision({
                  target: event.target,
                  button: event.button,
                  bubbleId: bubble.id,
                  editingBubbleId: editingBubbleIdForBox,
                  linkMode,
                  canEditDocument,
                  bubbleCollapsed: collapsed,
                  bubbleSelected: selected,
                  allowMove,
                  allowResize,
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
                  onBodyCapture(event, bubble, decision.region);
                }
              }}
            />
          </SpeechBubbleBox>
        );
      })}
    </>
  );
}