// 責務: マイルストン帯のひし形、名前、点線、試しの星を描く。

import { useEffect, useRef, type Ref } from "react";
import { Group, Layer, Line, RegularPolygon, Shape, Stage, Text } from "react-konva";
import type Konva from "konva";
import { milestoneMarkHit } from "../../../model/chartHitTest";
import { KONVA_FONT_FAMILY } from "../../../shared/design/fontStack";
import {
  MILESTONE_GUIDE_DASH,
  MILESTONE_LABEL_GAP,
  milestoneDiamondOutlineWidth,
  milestoneMarkGuideGeometry,
  type MilestoneBandLayout,
} from "../model/milestoneBandLayout";
import type { ChartPalette, ResolvedColorScheme } from "../../../shared/design/palette";
import type {
  Milestone,
  ScheduleId,
} from "../../../core/schedule/types";
import { milestoneMarkGroupX } from "../../../model/taskBarLayout";
import {
  milestoneGroupLocalYFromLane,
  type MilestoneBandStageY,
  type MilestoneGroupLocalY,
} from "../model/milestoneBandY";
import type { ExplanationMarkHole } from "../../explain/model/explainOverlayLayout";
import type { MilestoneHoverState } from "../model/milestoneHoverLabel";
import { ExplanationKonvaVeilLayer } from "../../../components/ExplanationKonvaVeil";
import { ExplanationTrialMilestonesLayer } from "./ExplanationTrialMilestonesLayer";
import type { ExplanationTrialMilestoneLayout } from "../../explain/model/explainOverlayPatterns";
import { lockKonvaDragAxis } from "../../../shared/chart-space/components/lockKonvaDragAxis";
import { useChartSpace } from "../../../shared/chart-space/components/useChartSpace";
import { clientToStage } from "../../../shared/chart-space/model/chartClientMap";
import { milestoneDragDeltaDays } from "../model/milestoneDragDeltaDays";
import { MILESTONE_BAND_OFFSCREEN_CULL_PX } from "../../../model/layoutSizes";

/** Konva の dblClickWindow と同じ。 */
const MILESTONE_GUIDE_CLICK_DELAY_MS = 400;

export type MilestoneDateDragPreviewState = {
  id: ScheduleId;
  originalDateIso: string;
  startViewportX: number;
  currentViewportX: number;
};

type MilestoneBandProps = {
  bandLayout: MilestoneBandLayout;
  width: number;
  height: number;
  laneHeight: number;
  diamondSize: number;
  fontSize: number;
  onMove: (id: ScheduleId, deltaDays: number) => void;
  onOpenEdit: (id: ScheduleId) => void;
  onContextMenu: (id: ScheduleId, x: number, y: number) => void;
  onToggleGuideLine: (id: ScheduleId) => void;
  onEmptyContextMenu: (
    chartX: number,
    clientX: number,
    clientY: number,
    bandY: number,
  ) => void;
  onWheel: (e: Konva.KonvaEventObject<WheelEvent>) => void;
  linkMode?: boolean;
  chart: ChartPalette;
  containerRef?: Ref<HTMLDivElement>;
  onHoverMilestone: (hover: MilestoneHoverState | null) => void;
  onDateDragPreview?: (preview: MilestoneDateDragPreviewState | null) => void;
  milestoneGuideLineIds: ReadonlySet<ScheduleId>;
  diffMarkedMilestoneId?: ScheduleId | null;
  diffMarkStrokeWidth?: number;
  explanationVeilHoles?: readonly ExplanationMarkHole[];
  explanationColorScheme?: ResolvedColorScheme;
  explanationTrialMilestones?: readonly ExplanationTrialMilestoneLayout[];
  milestoneIdsWithTrialMove?: ReadonlySet<ScheduleId>;
};

export function MilestoneBand({
  bandLayout,
  width,
  height,
  laneHeight,
  diamondSize,
  fontSize,
  onMove,
  onOpenEdit,
  onContextMenu,
  onToggleGuideLine,
  onEmptyContextMenu,
  onWheel,
  linkMode = false,
  chart,
  containerRef,
  onHoverMilestone,
  onDateDragPreview,
  milestoneGuideLineIds,
  diffMarkedMilestoneId = null,
  diffMarkStrokeWidth = 3,
  explanationVeilHoles,
  explanationColorScheme,
  explanationTrialMilestones = [],
  milestoneIdsWithTrialMove,
}: MilestoneBandProps) {
  const { dateToViewportX, stageRects } = useChartSpace();
  return (
    <div className="milestone-band" style={{ height }} ref={containerRef}>
      <Stage
        width={width}
        height={height}
        onWheel={onWheel}
        onContextMenu={(e) => {
          e.evt.preventDefault();
          if (linkMode) return;
          const bandOrigin = stageRects?.band;
          let chartX: number;
          let bandY: number;
          if (bandOrigin) {
            ({ x: chartX, y: bandY } = clientToStage(
              e.evt.clientX,
              e.evt.clientY,
              bandOrigin,
            ));
          } else {
            const pos = e.target.getStage()?.getPointerPosition();
            if (!pos) return;
            chartX = pos.x;
            bandY = pos.y;
          }
          onEmptyContextMenu(chartX, e.evt.clientX, e.evt.clientY, bandY);
        }}
      >
        <Layer>
          <Line
            points={[0, height - 0.5, width, height - 0.5]}
            stroke={chart.milestoneBandBorder}
            strokeWidth={1}
            listening={false}
          />
          {bandLayout.blocks.map((block, blockIndex) => (
            <Group key={block.group.id} y={block.offsetY}>
              {blockIndex > 0 ? (
                <Line
                  points={[0, 0, width, 0]}
                  stroke={chart.milestoneBandBorder}
                  strokeWidth={1}
                  listening={false}
                />
              ) : null}
              {block.milestones.map((milestone) => {
                const lane = block.lanes.get(milestone.id) ?? 0;
                const x = milestoneMarkGroupX(milestone.date, dateToViewportX);
                const y = milestoneGroupLocalYFromLane(lane, laneHeight);
                if (x < -180 || x > width + MILESTONE_BAND_OFFSCREEN_CULL_PX)
                  return null;
                const displayName =
                  bandLayout.displayLabels.get(milestone.id) ?? milestone.name;
                const guideOn = milestoneGuideLineIds.has(milestone.id);
                const trialMoveActive =
                  milestoneIdsWithTrialMove?.has(milestone.id) ?? false;
                return (
                  <MilestoneMark
                    key={milestone.id}
                    milestone={milestone}
                    displayName={displayName}
                    x={x}
                    y={y}
                    blockOffsetY={block.offsetY}
                    milestoneBandTotalHeight={height}
                    diamondSize={diamondSize}
                    fontSize={fontSize}
                    guideOn={guideOn}
                    trialMoveActive={trialMoveActive}
                    diffMarked={diffMarkedMilestoneId === milestone.id}
                    diffMarkStrokeWidth={diffMarkStrokeWidth}
                    onMove={(delta) => onMove(milestone.id, delta)}
                    onOpenEdit={() => onOpenEdit(milestone.id)}
                    onToggleGuideLine={() => onToggleGuideLine(milestone.id)}
                    onContextMenu={(clientX, clientY) =>
                      onContextMenu(milestone.id, clientX, clientY)
                    }
                    onHoverChange={(active) => {
                      onHoverMilestone(active ? { id: milestone.id } : null);
                    }}
                    onDateDragPreview={onDateDragPreview}
                    linkMode={linkMode}
                    chart={chart}
                  />
                );
              })}
            </Group>
          ))}
        </Layer>
        {explanationColorScheme != null ? (
          <ExplanationKonvaVeilLayer
            width={width}
            height={height}
            holes={explanationVeilHoles ?? []}
            colorScheme={explanationColorScheme}
          />
        ) : null}
        {explanationTrialMilestones.length > 0 ? (
          <ExplanationTrialMilestonesLayer
            width={width}
            height={height}
            diamonds={explanationTrialMilestones}
            diamondSize={diamondSize}
          />
        ) : null}
      </Stage>
    </div>
  );
}

function MilestoneMark({
  milestone,
  displayName,
  x,
  y,
  blockOffsetY,
  milestoneBandTotalHeight,
  diamondSize,
  fontSize,
  guideOn,
  onMove,
  onOpenEdit,
  onToggleGuideLine,
  onContextMenu,
  onHoverChange,
  onDateDragPreview,
  linkMode,
  chart,
  diffMarked,
  diffMarkStrokeWidth,
  trialMoveActive = false,
}: {
  milestone: Milestone;
  displayName: string;
  x: number;
  y: MilestoneGroupLocalY;
  blockOffsetY: MilestoneBandStageY;
  milestoneBandTotalHeight: number;
  diamondSize: number;
  fontSize: number;
  guideOn: boolean;
  diffMarked: boolean;
  diffMarkStrokeWidth: number;
  trialMoveActive: boolean;
  onMove: (deltaDays: number) => void;
  onOpenEdit: () => void;
  onToggleGuideLine: () => void;
  onContextMenu: (x: number, y: number) => void;
  onHoverChange: (active: boolean) => void;
  onDateDragPreview?: (preview: MilestoneDateDragPreviewState | null) => void;
  linkMode: boolean;
  chart: ChartPalette;
}) {
  const { viewportXToDate } = useChartSpace();
  const groupRef = useRef<Konva.Group>(null);
  const originX = useRef(x);
  const dragMovedRef = useRef(false);
  const guideClickDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const radius = diamondSize / 2;
  const tentative = milestone.confidence === "tentative";
  const outlineWidth = milestoneDiamondOutlineWidth(diamondSize);
  const guide = milestoneMarkGuideGeometry(
    diamondSize,
    fontSize,
    displayName,
    y,
    blockOffsetY,
    milestoneBandTotalHeight,
  );

  const clearGuideClickDelay = () => {
    if (guideClickDelayRef.current != null) {
      clearTimeout(guideClickDelayRef.current);
      guideClickDelayRef.current = null;
    }
  };

  const scheduleGuideToggle = () => {
    clearGuideClickDelay();
    guideClickDelayRef.current = setTimeout(() => {
      guideClickDelayRef.current = null;
      onToggleGuideLine();
    }, MILESTONE_GUIDE_CLICK_DELAY_MS);
  };

  useEffect(() => clearGuideClickDelay, []);

  return (
    <Group
      ref={groupRef}
      x={x}
      y={y}
      draggable={!linkMode}
      dragBoundFunc={function (this: Konva.Node, pos) {
        return lockKonvaDragAxis(this, pos);
      }}
      onMouseEnter={() => {
        if (linkMode) return;
        onHoverChange(true);
      }}
      onMouseLeave={() => {
        onHoverChange(false);
      }}
      onContextMenu={(e) => {
        e.cancelBubble = true;
        e.evt.preventDefault();
        if (linkMode) return;
        onContextMenu(e.evt.clientX, e.evt.clientY);
      }}
      onClick={(e) => {
        if (linkMode) return;
        if (e.evt.button !== 0) return;
        if (dragMovedRef.current) {
          dragMovedRef.current = false;
          return;
        }
        scheduleGuideToggle();
      }}
      onTap={() => {
        if (linkMode) return;
        if (dragMovedRef.current) {
          dragMovedRef.current = false;
          return;
        }
        scheduleGuideToggle();
      }}
      onDblClick={(e) => {
        e.cancelBubble = true;
        if (linkMode) return;
        clearGuideClickDelay();
        onOpenEdit();
      }}
      onDblTap={(e) => {
        e.cancelBubble = true;
        if (linkMode) return;
        clearGuideClickDelay();
        onOpenEdit();
      }}
      onDragStart={(e) => {
        clearGuideClickDelay();
        dragMovedRef.current = false;
        originX.current = e.target.x();
        onHoverChange(false);
      }}
      onDragMove={(e) => {
        const node = e.target;
        const currentX = node.x();
        if (currentX === originX.current) return;
        onDateDragPreview?.({
          id: milestone.id,
          originalDateIso: milestone.date,
          startViewportX: originX.current,
          currentViewportX: currentX,
        });
      }}
      onDragEnd={(e) => {
        onDateDragPreview?.(null);
        const node = e.target;
        const startX = originX.current;
        const endX = node.x();
        const delta = milestoneDragDeltaDays(viewportXToDate, startX, endX);
        node.position({ x: originX.current, y });
        if (delta !== 0) {
          clearGuideClickDelay();
          dragMovedRef.current = true;
          onMove(delta);
        }
      }}
    >
      {guideOn ? (
        <>
          <Line
            points={[0, 0, 0, guide.bandVerticalY2]}
            stroke={chart.milestoneGuideLine}
            strokeWidth={1}
            dash={[...MILESTONE_GUIDE_DASH]}
            listening={false}
          />
          <Line
            points={[
              guide.underlineX1,
              guide.underlineY,
              guide.underlineX2,
              guide.underlineY,
            ]}
            stroke={chart.milestoneGuideLine}
            strokeWidth={1}
            dash={[...MILESTONE_GUIDE_DASH]}
            listening={false}
          />
        </>
      ) : null}
      <Shape
        fill="black"
        listening
        sceneFunc={() => {}}
        hitFunc={(context, shape) => {
          const hit = milestoneMarkHit(diamondSize, fontSize, displayName);
          context.beginPath();
          context.arc(0, 0, hit.radius, 0, Math.PI * 2, false);
          if (hit.label) {
            context.rect(
              hit.label.x,
              hit.label.y,
              hit.label.width,
              hit.label.height,
            );
          }
          context.closePath();
          context.fillStrokeShape(shape);
        }}
      />
      <RegularPolygon
        sides={4}
        radius={radius}
        fill={tentative ? undefined : chart.milestoneDiamond}
        stroke={
          tentative ? chart.milestoneDiamond : chart.milestoneDiamondStroke
        }
        strokeWidth={
          diffMarked
            ? diffMarkStrokeWidth
            : tentative
              ? outlineWidth
              : 1
        }
        listening={false}
      />
      <Text
        x={radius + MILESTONE_LABEL_GAP}
        y={-fontSize / 2}
        text={displayName}
        fontSize={fontSize}
        fontStyle="bold"
        fontFamily={KONVA_FONT_FAMILY}
        fill={chart.milestoneDiamond}
        opacity={trialMoveActive ? 0.35 : 1}
        listening={false}
      />
    </Group>
  );
}
