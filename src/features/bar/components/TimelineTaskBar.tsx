// 責務: チャート上のタスク棒を描き、選択・移動・リサイズ・リンク操作のポインタを扱う。
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Group, Rect, Text } from "react-konva";
import type Konva from "konva";
import { parseDate } from "../../../model/dates";
import type { DragBarGeometry } from "../model/dragDates";
import { hatchCanvas } from "../../../model/hatch";
import { taskBarResizeEdgeAt } from "../../../model/chartHitTest";
import { barColors, barLabelFill } from "../../../model/timeline";
import {
  taskBarChartLabelStrings,
  taskBarLabelFontSize,
} from "../../../model/connections";
import { resolveAssigneeRowDisplay, assigneeSidebarLabel, duplicateMemberNamesFromCatalog } from "../../../model/assigneeDisplay";
import type { StatusItem } from "../../../model/statusCatalog";
import type { Member, MemberId } from "../../../model/memberTypes";
import type { Milestone, ScheduleId, Task } from "../../../model/types";
import { paletteFor, type ChartPalette, type ResolvedColorScheme } from "../../../model/palette";
import { KONVA_FONT_FAMILY } from "../../../model/fontStack";
import {
  ellipsizeChartText,
  taskBarLabelKnockoutRect,
} from "../model/taskBarInsideLabel";
import { taskBarRectInBody } from "../model/taskBarLayout";
import {
  timelineBarHandleHeight,
  timelineBarHandleY,
} from "../model/timelineBarResize";
import { useTimelineBarResize } from "../hooks/useTimelineBarResize";
import { useTimelineTaskBarMove } from "../hooks/useTimelineTaskBarMove";
import { TimelineBarResizeHandlePair } from "./TimelineBarResizeHandlePair";

export function TimelineTaskBar({
  task,
  y,
  rowHeight,
  barHeight,
  pxPerDay,
  dateToX,
  exceeded,
  selected,
  selectedTaskIds,
  selectedBubbleIds = [],
  linkMode,
  linkTarget,
  onLinkBarPointerDown,
  allowResizeEdges,
  onSelect,
  onOpenEdit,
  onContextMenu,
  onMoveTask,
  onResizeStart,
  onResizeEnd,
  onDragGeometry,
  onBeginPan,
  panScrollArmed,
  onDragMoved,
  registerDragCancel,
  dragLeft,
  dragWidth,
  chart,
  today,
  statuses,
  memberCatalog,
  colorScheme,
  tier,
}: {
  task: Task;
  y: number;
  rowHeight: number;
  barHeight: number;
  pxPerDay: number;
  dateToX: (d: Date) => number;
  exceeded: Milestone[];
  selected: boolean;
  selectedTaskIds: ReadonlySet<ScheduleId>;
  selectedBubbleIds?: readonly ScheduleId[];
  linkMode: boolean;
  linkTarget: boolean;
  onLinkBarPointerDown: (
    e: Konva.KonvaEventObject<PointerEvent>,
    taskId: ScheduleId,
  ) => void;
  allowResizeEdges: boolean;
  onSelect: (e: Konva.KonvaEventObject<MouseEvent>) => void;
  onOpenEdit: () => void;
  onContextMenu: (x: number, y: number) => void;
  onMoveTask: (deltaDays: number, taskIds: readonly ScheduleId[]) => void;
  onResizeStart: (groupX: number) => void;
  onResizeEnd: (groupX: number, barWidth: number) => void;
  onDragGeometry: (geometry: DragBarGeometry | null) => void;
  onBeginPan: (clientX: number, clientY: number) => void;
  panScrollArmed: boolean;
  onDragMoved: () => void;
  registerDragCancel: (cancel: (() => void) | null) => void;
  dragLeft?: number;
  dragWidth?: number;
  chart: ChartPalette;
  today: string;
  statuses: readonly StatusItem[];
  memberCatalog: Map<MemberId, Member> | null;
  colorScheme: ResolvedColorScheme;
  tier: "day" | "week" | "month";
}) {
  const css = paletteFor(colorScheme).css;
  const barRect = taskBarRectInBody({
    task,
    viewportRowTop: y,
    rowHeight,
    barHeight,
    pxPerDay,
    dateToX,
    barLeft: dragLeft,
    barWidth: dragWidth,
  });
  const x = barRect.x;
  const w = barRect.width;
  const barY = barRect.y;
  const colors = barColors(task, today, colorScheme, statuses);
  const assigneeDuplicateNames = useMemo(
    () => duplicateMemberNamesFromCatalog(memberCatalog),
    [memberCatalog],
  );
  const assigneeDisplay = resolveAssigneeRowDisplay(
    task.assigneeIds,
    memberCatalog,
    assigneeDuplicateNames,
  );
  const assigneeLabel = assigneeSidebarLabel(assigneeDisplay);
  const stroke = colors.border;
  const fontSize = taskBarLabelFontSize(barHeight);
  const { inside: labelInside, outside: labelOutside } = taskBarChartLabelStrings(
    task,
    w,
    tier,
    assigneeLabel,
  );
  const insideLabelEllipsis = useMemo(() => {
    if (!labelInside) {
      return null;
    }
    const maxWidth = Math.max(0, w - 12);
    return ellipsizeChartText(labelInside, maxWidth, fontSize);
  }, [fontSize, labelInside, w]);
  const labelKnockout = useMemo(() => {
    if (!labelInside || !insideLabelEllipsis) {
      return null;
    }
    return taskBarLabelKnockoutRect({
      barWidth: w,
      barHeight,
      fontSize,
      labelWidth: insideLabelEllipsis.width,
      tentative: task.confidence === "tentative",
      labelInside: true,
    });
  }, [
    barHeight,
    fontSize,
    insideLabelEllipsis,
    labelInside,
    task.confidence,
    w,
  ]);
  const hatch =
    task.confidence === "tentative"
      ? hatchCanvas(colors.bg, colorScheme)
      : null;
  const overrunAt = exceeded[0] ? dateToX(parseDate(exceeded[0].date)) - x : null;
  const groupRef = useRef<Konva.Group>(null);
  const bgWidthRef = useRef(w);
  const handleHeight = timelineBarHandleHeight(barHeight);
  const handleY = timelineBarHandleY(barHeight, handleHeight);
  const getBarWidth = useCallback(() => bgWidthRef.current, []);
  const setBarWidth = useCallback((width: number) => {
    bgWidthRef.current = width;
  }, []);
  const {
    leftHandleRef,
    rightHandleRef,
    getLiveBarWidth,
    onLeftDragStart,
    leftDragBoundFunc,
    onLeftDragMove,
    onLeftDragEnd,
    onRightDragStart,
    rightDragBoundFunc,
    onRightDragMove,
    onRightDragEnd,
  } = useTimelineBarResize({
    taskId: task.id,
    barY,
    barX: x,
    pxPerDay,
    handleY,
    groupRef,
    getBarWidth,
    setBarWidth,
    applyMcpCommitGuard: true,
    onResizeStart,
    onResizeEnd,
    onDragGeometry,
    registerDragCancel,
  });
  const {
    onBodyPointerDown: onBodyPointerDownFromMove,
    blockOpenEditRef,
  } = useTimelineTaskBarMove({
    taskId: task.id,
    barY,
    barWidth: w,
    pxPerDay,
    groupRef,
    selected,
    selectedTaskIds,
    selectedBubbleIds,
    onSelect,
    onDragMoved,
    onMoveTask,
    onDragGeometry,
    registerDragCancel,
  });
  const resizeEdgeAtPointer = useCallback(() => {
    if (!allowResizeEdges) return null;
    const pos = groupRef.current?.getRelativePointerPosition();
    if (pos == null || pos.y < 0 || pos.y > barHeight) return null;
    return taskBarResizeEdgeAt(pos.x, getLiveBarWidth());
  }, [allowResizeEdges, barHeight, getLiveBarWidth]);

  useEffect(() => {
    bgWidthRef.current = w;
  }, [w]);

  const onBodyPointerDown = useCallback(
    (e: Konva.KonvaEventObject<PointerEvent>) => {
      if (linkMode) {
        onLinkBarPointerDown(e, task.id);
        return;
      }
      if (e.evt.button === 1 || panScrollArmed) {
        onBeginPan(e.evt.clientX, e.evt.clientY);
        return;
      }
      onBodyPointerDownFromMove(e);
    },
    [
      linkMode,
      onBeginPan,
      onBodyPointerDownFromMove,
      onLinkBarPointerDown,
      panScrollArmed,
      task.id,
    ],
  );

  const onHitPointerDown = useCallback(
    (e: Konva.KonvaEventObject<PointerEvent>) => {
      if (resizeEdgeAtPointer() != null) {
        e.cancelBubble = true;
        return;
      }
      onBodyPointerDown(e);
    },
    [onBodyPointerDown, resizeEdgeAtPointer],
  );

  return (
    <Group
      ref={groupRef}
      name="task-bar"
      x={x}
      y={barY}
      onClick={(e) => {
        e.cancelBubble = true;
        if (resizeEdgeAtPointer() != null || e.evt.button !== 0) return;
        if (linkMode && e.evt.detail > 1) return;
        onSelect(e);
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        if (resizeEdgeAtPointer() != null) return;
        if (linkMode && e.evt.detail > 1) return;
        onSelect(e as unknown as Konva.KonvaEventObject<MouseEvent>);
      }}
      onDblClick={(e) => {
        e.cancelBubble = true;
        if (resizeEdgeAtPointer() != null) return;
        if (linkMode) return;
        if (blockOpenEditRef.current) {
          blockOpenEditRef.current = false;
          return;
        }
        onOpenEdit();
      }}
      onContextMenu={(e) => {
        e.cancelBubble = true;
        e.evt.preventDefault();
        if (linkMode) return;
        onContextMenu(e.evt.clientX, e.evt.clientY);
      }}
      onDblTap={(e) => {
        e.cancelBubble = true;
        if (resizeEdgeAtPointer() != null) return;
        if (linkMode) return;
        onOpenEdit();
      }}
    >
      <Rect
        width={w}
        height={barHeight}
        fill={hatch ? undefined : colors.bg}
        fillPriority={hatch ? "pattern" : "color"}
        fillPatternImage={
          // 設定型は HTMLImageElement。実行時の setter は canvas も受ける。
          hatch ? (hatch as unknown as HTMLImageElement) : undefined
        }
        fillPatternRepeat="repeat"
        cornerRadius={4}
      />
      {labelKnockout ? (
        <Rect
          name="task-bar-label-knockout"
          x={labelKnockout.x}
          y={labelKnockout.y}
          width={labelKnockout.width}
          height={labelKnockout.height}
          fill={colors.bg}
          listening={false}
        />
      ) : null}
      {task.progress > 0 && colors.fill ? (
        <Rect
          width={w * (task.progress / 100)}
          height={barHeight}
          fill={colors.fill}
          cornerRadius={4}
        />
      ) : null}
      <Rect
        width={w}
        height={barHeight}
        stroke={stroke}
        strokeWidth={selected ? 2 : 1}
        cornerRadius={4}
        listening={false}
      />
      {selected ? (
        <Rect
          x={-2}
          y={-2}
          width={w + 4}
          height={barHeight + 4}
          stroke={css.accent}
          strokeWidth={1}
          opacity={0.35}
          cornerRadius={6}
          listening={false}
        />
      ) : null}
      {linkTarget ? (
        <Rect
          width={w}
          height={barHeight}
          stroke={chart.linkTargetStroke}
          strokeWidth={2.5}
          cornerRadius={4}
          listening={false}
        />
      ) : null}
      {labelInside && insideLabelEllipsis ? (
        <Text
          x={6}
          y={barHeight / 2 - fontSize / 2}
          text={insideLabelEllipsis.text}
          fontSize={fontSize}
          fontFamily={KONVA_FONT_FAMILY}
          fill={barLabelFill(task, today, colorScheme, statuses)}
          wrap="none"
          listening={false}
        />
      ) : null}
      {labelOutside ? (
        <Text
          x={w + 4}
          y={barHeight / 2 - fontSize / 2}
          text={labelOutside}
          fontSize={fontSize}
          fontFamily={KONVA_FONT_FAMILY}
          fill={chart.textSecondary}
          listening={false}
        />
      ) : null}
      {overrunAt != null && overrunAt < w ? (
        <Rect
          x={Math.max(0, overrunAt)}
          y={0}
          width={Math.max(2, w - Math.max(0, overrunAt))}
          height={barHeight}
          stroke={chart.linkBroken}
          strokeWidth={1.5}
          cornerRadius={overrunAt <= 0 ? 4 : [0, 4, 4, 0]}
          listening={false}
        />
      ) : null}
      <Rect
        width={w}
        height={barHeight}
        fill="rgba(0,0,0,0.001)"
        onPointerDown={
          linkMode
            ? (e) => onLinkBarPointerDown(e, task.id)
            : onHitPointerDown
        }
      />
      {!linkMode && !selected ? (
        <TimelineBarResizeHandlePair
          handleY={handleY}
          handleHeight={handleHeight}
          barHeight={barHeight}
          barWidth={w}
          fill="rgba(0,0,0,0.001)"
          leftHandleRef={leftHandleRef}
          rightHandleRef={rightHandleRef}
          onLeftDragStart={onLeftDragStart}
          leftDragBoundFunc={leftDragBoundFunc}
          onLeftDragMove={onLeftDragMove}
          onLeftDragEnd={onLeftDragEnd}
          onRightDragStart={onRightDragStart}
          rightDragBoundFunc={rightDragBoundFunc}
          onRightDragMove={onRightDragMove}
          onRightDragEnd={onRightDragEnd}
        />
      ) : null}
    </Group>
  );
}
