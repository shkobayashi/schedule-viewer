import { describe, expect, it } from "vitest";
import { isoDate } from "../../date/utcDays";
import * as fixture from "../chartSpaceFixture";
import {
  clientOffsetInRect,
  clientPointInRect,
  clientToStage,
  stageToClient,
} from "./chartClientMap";
import {
  createChartSpace,
  dateToContentX,
  dateToViewportX,
  viewportXToDate,
} from "./chartDateScale";
import {
  chartDayIndexAtViewportX,
  contentXToViewportX,
  isoDateAtChartX,
  timelineHeaderScrollAnchorDay,
  viewportXToContentX,
  visibleDayIndexRange,
} from "./chartScrollMap";
import {
  contentYToViewportY,
  stageYToTimelineY,
  viewportYToContentY,
} from "./chartVerticalMap";
import { CHART_LAYER_CHART_BUBBLES } from "./chartLayers";
import { layoutChartDomOverlay } from "./chartOverlayLayout";
import type { ChartDomOverlayCoordSpace } from "./chartOverlayLayout";
import type { ChartStageKind } from "./chartVerticalMap";
import type { ChartDomOverlayPlacement } from "./chartOverlayLayout";

const headerHeight = 60;

describe("chartSpaceConcreteTable", () => {
  it("reads date and axis conversions from the shared fixture as concrete values", () => {
    const {
      origin,
      date,
      pxPerDay,
      scrollX,
      scrollY,
      contentAnchorX,
      contentAnchorY,
      viewportAnchorX,
      viewportAnchorY,
      totalDays,
      visibleWidth,
      marginPx,
      milestoneBandHeight,
      clientX,
      clientY,
      clientRect,
      stageX,
      stageY,
      dayIndexLeftAfterViewportX,
      dayIndexRightBeforeViewportX,
    } = fixture;

    expect(dateToContentX(origin, date, pxPerDay)).toBe(119);
    expect(dateToViewportX(origin, date, pxPerDay, scrollX)).toBe(18);
    for (const viewportX of [
      dayIndexLeftAfterViewportX,
      dayIndexRightBeforeViewportX,
    ]) {
      expect(
        isoDate(viewportXToDate(origin, viewportX, pxPerDay, scrollX)),
      ).toBe("2026-03-18");
      expect(chartDayIndexAtViewportX(scrollX, pxPerDay, viewportX)).toBe(7);
      expect(
        isoDateAtChartX(origin, scrollX, pxPerDay, viewportX, totalDays),
      ).toBe("2026-03-18");
    }
    expect(contentXToViewportX(contentAnchorX, scrollX)).toBe(97);
    expect(viewportXToContentX(viewportAnchorX, scrollX)).toBe(198);
    expect(timelineHeaderScrollAnchorDay(scrollX, pxPerDay, totalDays)).toBe(5);
    expect(
      visibleDayIndexRange(
        scrollX,
        pxPerDay,
        visibleWidth,
        totalDays,
        marginPx,
      ),
    ).toEqual({ start: 3, end: 11 });
    expect(contentYToViewportY(contentAnchorY, scrollY)).toBe(19);
    expect(viewportYToContentY(viewportAnchorY, scrollY)).toBe(48);
    expect(
      stageYToTimelineY("header", viewportAnchorY, headerHeight, milestoneBandHeight),
    ).toBe(19);
    expect(
      stageYToTimelineY("band", viewportAnchorY, headerHeight, milestoneBandHeight),
    ).toBe(79);
    expect(
      stageYToTimelineY("body", viewportAnchorY, headerHeight, milestoneBandHeight),
    ).toBe(116);
    expect(clientOffsetInRect(clientX, clientY, clientRect)).toEqual({
      x: stageX,
      y: stageY,
    });
    expect(clientToStage(clientX, clientY, clientRect)).toEqual({
      x: stageX,
      y: stageY,
    });
    expect(stageToClient(stageX, stageY, clientRect)).toEqual({
      x: clientX,
      y: clientY,
    });
    expect(clientPointInRect(clientX, clientY, clientRect)).toBe(true);
  });

  it("reads createChartSpace conversions from the shared fixture as concrete values", () => {
    const {
      origin,
      date,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
      contentAnchorX,
      contentAnchorY,
      viewportAnchorX,
      viewportAnchorY,
      dayIndexLeftAfterViewportX,
      dayIndexRightBeforeViewportX,
    } = fixture;

    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
    });

    expect(space.headerHeight).toBe(60);
    expect(space.uiScale).toBe(1.5);
    expect(space.scrollY).toBe(29);
    expect(space.milestoneBandHeight).toBe(37);
    expect(space.dateToContentX(date)).toBe(119);
    expect(space.dateToViewportX(date)).toBe(18);
    for (const viewportX of [
      dayIndexLeftAfterViewportX,
      dayIndexRightBeforeViewportX,
    ]) {
      expect(isoDate(space.viewportXToDate(viewportX))).toBe("2026-03-18");
    }
    expect(space.contentXToViewportX(contentAnchorX)).toBe(97);
    expect(space.viewportXToContentX(viewportAnchorX)).toBe(198);
    expect(space.contentYToViewportY(contentAnchorY)).toBe(19);
    expect(space.viewportYToContentY(viewportAnchorY)).toBe(48);
    expect(space.stageYToTimelineY("header", viewportAnchorY)).toBe(19);
    expect(space.stageYToTimelineY("band", viewportAnchorY)).toBe(79);
    expect(space.stageYToTimelineY("body", viewportAnchorY)).toBe(116);
  });

  it("reads overlay layout from the shared fixture as concrete values for each placement stage and coordSpace", () => {
    const {
      origin,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
      gap,
      overlayWidth,
      overlayHeight,
      chartWidth,
      viewportAnchorX,
      viewportAnchorY,
      contentAnchorX,
      contentAnchorY,
      overlayClampLeftAnchorX,
      overlayClampRightAnchorX,
      overlayClampTopLeftLeftAnchorX,
    } = fixture;

    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
    });

    expect(space.headerHeight).toBe(60);

    type OverlayTableRow = {
      coordSpace: ChartDomOverlayCoordSpace;
      stage: ChartStageKind;
      placement: ChartDomOverlayPlacement;
      anchor: { x: number; y: number };
      left: number;
      top: number;
      width: number;
      height: number;
      zIndex: number;
    };

    const placementStages: {
      stage: ChartStageKind;
      placement: ChartDomOverlayPlacement;
      left: number;
      top: number;
    }[] = [
      { stage: "header", placement: "above-center", left: 76, top: -10 },
      { stage: "header", placement: "below-center", left: 76, top: 30 },
      { stage: "header", placement: "center", left: 76, top: 10 },
      { stage: "band", placement: "above-center", left: 76, top: 50 },
      { stage: "band", placement: "below-center", left: 76, top: 90 },
      { stage: "band", placement: "center", left: 76, top: 70 },
      { stage: "body", placement: "above-center", left: 76, top: 87 },
      { stage: "body", placement: "below-center", left: 76, top: 127 },
      { stage: "body", placement: "center", left: 76, top: 107 },
      { stage: "header", placement: "top-left", left: 97, top: 19 },
      { stage: "band", placement: "top-left", left: 97, top: 79 },
      { stage: "body", placement: "top-left", left: 97, top: 116 },
    ];

    const rows: OverlayTableRow[] = [];
    for (const coordSpace of ["viewport", "content"] as const) {
      const anchor =
        coordSpace === "viewport"
          ? { x: viewportAnchorX, y: viewportAnchorY }
          : { x: contentAnchorX, y: contentAnchorY };
      for (const { stage, placement, left, top } of placementStages) {
        rows.push({
          coordSpace,
          stage,
          placement,
          anchor,
          left,
          top,
          width: 42,
          height: 18,
          zIndex: 4,
        });
      }
    }

    expect(rows).toHaveLength(24);

    for (const row of rows) {
      const layout = layoutChartDomOverlay({
        space,
        coordSpace: row.coordSpace,
        stage: row.stage,
        anchor: row.anchor,
        placement: row.placement,
        allowHeaderOverflow: true,
        size: { width: overlayWidth, height: overlayHeight },
        chartWidth,
        layer: CHART_LAYER_CHART_BUBBLES,
        gap,
      });
      expect(layout).toEqual({
        left: row.left,
        top: row.top,
        width: row.width,
        height: row.height,
        zIndex: row.zIndex,
      });
    }

    const headerClamp = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "header",
      anchor: { x: viewportAnchorX, y: viewportAnchorY },
      placement: "above-center",
      allowHeaderOverflow: false,
      size: { width: overlayWidth, height: overlayHeight },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(headerClamp).toEqual({
      left: 76,
      top: 60,
      width: 42,
      height: 18,
      zIndex: 4,
    });

    const headerClampTopLeft = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "header",
      anchor: { x: viewportAnchorX, y: viewportAnchorY },
      placement: "top-left",
      allowHeaderOverflow: false,
      size: { width: overlayWidth, height: overlayHeight },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(headerClampTopLeft).toEqual({
      left: 97,
      top: 60,
      width: 42,
      height: 18,
      zIndex: 4,
    });

    const leftClamp = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: overlayClampLeftAnchorX, y: viewportAnchorY },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: overlayWidth, height: overlayHeight },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(leftClamp).toEqual({
      left: 0,
      top: 50,
      width: 42,
      height: 18,
      zIndex: 4,
    });

    const leftClampTopLeft = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: overlayClampTopLeftLeftAnchorX, y: viewportAnchorY },
      placement: "top-left",
      allowHeaderOverflow: true,
      size: { width: overlayWidth, height: overlayHeight },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(overlayClampTopLeftLeftAnchorX).toBeLessThan(0);
    expect(leftClampTopLeft).toEqual({
      left: 0,
      top: 79,
      width: 42,
      height: 18,
      zIndex: 4,
    });

    const rightClamp = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: overlayClampRightAnchorX, y: viewportAnchorY },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: overlayWidth, height: overlayHeight },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(rightClamp).toEqual({
      left: 359,
      top: 50,
      width: 42,
      height: 18,
      zIndex: 4,
    });

    const rightClampTopLeft = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: overlayClampRightAnchorX, y: viewportAnchorY },
      placement: "top-left",
      allowHeaderOverflow: true,
      size: { width: overlayWidth, height: overlayHeight },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(rightClampTopLeft).toEqual({
      left: 359,
      top: 79,
      width: 42,
      height: 18,
      zIndex: 4,
    });
  });

  it("reads branch paths from the shared fixture as concrete values", () => {
    const {
      origin,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
      gap,
      chartWidth,
      viewportAnchorX,
      viewportAnchorY,
      totalDays,
    } = fixture;

    expect(chartDayIndexAtViewportX(101, 0, 18)).toBeNull();
    expect(isoDateAtChartX(origin, 101, 0, 18, 53)).toBeNull();
    expect(isoDateAtChartX(origin, scrollX, pxPerDay, -110, totalDays)).toBeNull();
    expect(isoDateAtChartX(origin, scrollX, pxPerDay, 800, totalDays)).toBeNull();
    expect(visibleDayIndexRange(101, 0, 51, 53, 34)).toEqual({
      start: 0,
      end: 53,
    });
    expect(timelineHeaderScrollAnchorDay(101, 0, 53)).toBe(52);
    expect(timelineHeaderScrollAnchorDay(900, 17, 53)).toBe(52);
    expect(timelineHeaderScrollAnchorDay(0, 17, 53)).toBe(0);
    expect(visibleDayIndexRange(20, 17, 51, 53, 34)).toEqual({
      start: 0,
      end: 7,
    });
    expect(visibleDayIndexRange(900, 17, 51, 53, 34)).toEqual({
      start: 50,
      end: 53,
    });

    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
    });

    const wideOverlay = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: viewportAnchorX, y: viewportAnchorY },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 410, height: 18 },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(wideOverlay).toEqual({
      left: 0,
      top: 50,
      width: 410,
      height: 18,
      zIndex: 4,
    });

    const headerNoClamp = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: viewportAnchorX, y: viewportAnchorY },
      placement: "below-center",
      allowHeaderOverflow: false,
      size: { width: 42, height: 18 },
      chartWidth,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap,
    });
    expect(headerNoClamp).toEqual({
      left: 76,
      top: 90,
      width: 42,
      height: 18,
      zIndex: 4,
    });
  });
});