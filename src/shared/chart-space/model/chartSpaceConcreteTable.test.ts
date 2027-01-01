import { describe, expect, it } from "vitest";
import { parseDate } from "../../date/dates";
import { addDays, isoDate } from "../../date/utcDays";
import * as fixture from "../chartSpaceFixture";
import {
  scrollXForToday,
  scrollXToPreserveVisibleBarSpan,
  scrollXToRevealTask,
  visibleBarSpanInChart,
} from "./chartScroll";
import { dragDateChipSize } from "./dragDateChipSize";
import {
  formatYearMonth,
  monthHeaderLabelWidth,
  visibleMonthHeaderLabels,
} from "./monthHeader";
import {
  dateColumnRectInHeader,
  milestoneBandBlockRectInBand,
  milestoneDiamondRectInBand,
  milestoneMarkGroupX,
  milestoneMarkLaneCenterY,
} from "./taskBarLayout";
import { isShiftAxisSwap, resolveWheelScroll } from "./wheelScroll";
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

  it("reads chartScroll dragDateChipSize monthHeader taskBarLayout and wheelScroll from the shared fixture as concrete values", () => {
    const { origin, pxPerDay, scrollX, totalDays, visibleWidth } = fixture;
    const viewportWidth = visibleWidth;

    expect(scrollXForToday("2026-03-08", origin, totalDays, pxPerDay, 0)).toBe(
      0,
    );
    expect(
      scrollXForToday("2026-02-20", origin, totalDays, pxPerDay, viewportWidth),
    ).toBe(0);
    expect(
      scrollXForToday("2026-05-20", origin, totalDays, pxPerDay, viewportWidth),
    ).toBe(850);
    expect(scrollXForToday("2026-03-18", origin, totalDays, pxPerDay, viewportWidth)).toBe(
      79,
    );
    expect(scrollXForToday("2026-03-18", origin, totalDays, 0, viewportWidth)).toBe(
      0,
    );
    expect(
      scrollXForToday(
        isoDate(addDays(origin, totalDays)),
        origin,
        totalDays,
        pxPerDay,
        viewportWidth,
      ),
    ).toBe(850);

    expect(visibleBarSpanInChart(80, 160, scrollX, 0)).toBeNull();
    expect(visibleBarSpanInChart(200, 260, scrollX, visibleWidth)).toBeNull();
    expect(visibleBarSpanInChart(90, 91, scrollX, visibleWidth)).toBeNull();
    expect(visibleBarSpanInChart(0, 1e-6, 0, visibleWidth)).toBeNull();
    expect(visibleBarSpanInChart(130, 210, scrollX, visibleWidth)).toEqual({
      visLeft: 130,
      visRight: 152,
    });
    expect(visibleBarSpanInChart(50, 250, scrollX, visibleWidth)).toEqual({
      visLeft: 101,
      visRight: 152,
    });

    expect(scrollXToPreserveVisibleBarSpan(130, 180, 88, 0, 900)).toBe(88);
    expect(scrollXToPreserveVisibleBarSpan(130, 180, 88, 60, 900)).toBe(120);
    expect(scrollXToPreserveVisibleBarSpan(130, 200, 88, 50, 900)).toBe(88);
    expect(scrollXToPreserveVisibleBarSpan(130, 180, 88, 55, 900)).toBe(125);

    const taskStart = parseDate("2026-03-17");
    const barWidthPx = 51;
    const revealingScrollX = 80;
    expect(
      scrollXToRevealTask(
        taskStart,
        barWidthPx,
        revealingScrollX,
        origin,
        totalDays,
        pxPerDay,
        viewportWidth,
      ),
    ).toBe(revealingScrollX);
    const offScreenTask = parseDate("2026-03-25");
    expect(
      scrollXToRevealTask(
        offScreenTask,
        barWidthPx,
        0,
        origin,
        totalDays,
        pxPerDay,
        viewportWidth,
      ),
    ).toBe(198);
    expect(
      scrollXToRevealTask(
        taskStart,
        barWidthPx,
        0,
        origin,
        totalDays,
        0,
        viewportWidth,
      ),
    ).toBe(0);

    expect(dragDateChipSize("12/31", 13, 5, 3)).toEqual({
      width: 54,
      height: 19,
    });
    expect(dragDateChipSize("日", 13, 5, 3)).toEqual({
      width: 27,
      height: 19,
    });

    expect(formatYearMonth(parseDate("2026-03-18"))).toBe("2026年3月");
    expect(monthHeaderLabelWidth("Mar", 11)).toBe(25.96);
    expect(monthHeaderLabelWidth("3月", 11)).toBe(23.32);
    const monthVisible = visibleMonthHeaderLabels(
      [
        { key: "near", x: 48, text: "overlap", fontSize: 11 },
        { key: "far", x: 112, text: "clear", fontSize: 11 },
      ],
      [{ left: 12, text: "fixed", fontSize: 11 }],
      7,
    );
    expect(monthVisible.map((item) => item.key)).toEqual(["far"]);

    const dateToX = (d: Date) =>
      Math.floor((d.getTime() - origin.getTime()) / 86400000) * pxPerDay -
      scrollX;
    expect(
      dateColumnRectInHeader({
        dateIso: "2026-03-18",
        dateToX,
        pxPerDay,
        headerHeight: 60,
      }),
    ).toEqual({ x: 18, y: 0, width: 17, height: 60 });
    expect(milestoneMarkGroupX("2026-03-18", dateToX)).toBe(18);
    expect(milestoneMarkLaneCenterY(2, 19)).toBe(47.5);
    expect(
      milestoneBandBlockRectInBand({
        offsetY: 13,
        height: 37,
        timelineWidth: 401,
      }),
    ).toEqual({ x: 0, y: 13, width: 401, height: 37 });
    expect(
      milestoneDiamondRectInBand({
        dateIso: "2026-03-18",
        dateToX,
        centerY: 29,
        diamondSize: 15,
      }),
    ).toEqual({
      x: 10.5,
      y: 21.5,
      width: 15,
      height: 15,
    });

    expect(isShiftAxisSwap(false, 9, 0)).toBe(false);
    expect(isShiftAxisSwap(true, 9, 0)).toBe(true);
    expect(isShiftAxisSwap(true, 6, 6)).toBe(true);
    expect(isShiftAxisSwap(true, 6, 11)).toBe(false);

    expect(
      resolveWheelScroll({
        deltaX: 0,
        deltaY: -24,
        shiftKey: false,
        ctrlKey: true,
        metaKey: false,
        zone: "body",
      }),
    ).toEqual({ type: "zoom", factor: 1.15 });
    expect(
      resolveWheelScroll({
        deltaX: 0,
        deltaY: 24,
        shiftKey: false,
        ctrlKey: true,
        metaKey: false,
        zone: "body",
      }),
    ).toEqual({ type: "zoom", factor: 1 / 1.15 });
    expect(
      resolveWheelScroll({
        deltaX: 0,
        deltaY: -19,
        shiftKey: false,
        ctrlKey: false,
        metaKey: true,
        zone: "body",
      }),
    ).toEqual({ type: "zoom", factor: 1.15 });
    expect(
      resolveWheelScroll({
        deltaX: 0,
        deltaY: 18,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        zone: "header",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 18, deltaScrollY: 0 });
    expect(
      resolveWheelScroll({
        deltaX: 14,
        deltaY: 0,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        zone: "header",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 14, deltaScrollY: 0 });
    expect(
      resolveWheelScroll({
        deltaX: 8,
        deltaY: 8,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        zone: "header",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 8, deltaScrollY: 0 });
    expect(
      resolveWheelScroll({
        deltaX: 0,
        deltaY: 22,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        zone: "body",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 22, deltaScrollY: 0 });
    expect(
      resolveWheelScroll({
        deltaX: 11,
        deltaY: 9,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        zone: "body",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 9, deltaScrollY: 0 });
    expect(
      resolveWheelScroll({
        deltaX: 16,
        deltaY: 0,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        zone: "body",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 16, deltaScrollY: 0 });
    expect(
      resolveWheelScroll({
        deltaX: 7,
        deltaY: 7,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        zone: "body",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 7, deltaScrollY: 0 });
    expect(
      resolveWheelScroll({
        deltaX: 11,
        deltaY: 9,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        zone: "body",
      }),
    ).toEqual({ type: "scroll", deltaScrollX: 11, deltaScrollY: 9 });
  });
});