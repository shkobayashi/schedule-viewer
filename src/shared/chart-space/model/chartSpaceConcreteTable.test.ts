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
    } = fixture;

    expect(dateToContentX(origin, date, pxPerDay)).toBe(119);
    expect(dateToViewportX(origin, date, pxPerDay, scrollX)).toBe(36);
    expect(
      isoDate(viewportXToDate(origin, 36, pxPerDay, scrollX)),
    ).toBe("2026-03-18");
    expect(contentXToViewportX(contentAnchorX, scrollX)).toBe(101);
    expect(viewportXToContentX(viewportAnchorX, scrollX)).toBe(184);
    expect(chartDayIndexAtViewportX(scrollX, pxPerDay, 36)).toBe(7);
    expect(isoDateAtChartX(origin, scrollX, pxPerDay, 36, totalDays)).toBe(
      "2026-03-18",
    );
    expect(timelineHeaderScrollAnchorDay(scrollX, pxPerDay, totalDays)).toBe(4);
    expect(
      visibleDayIndexRange(
        scrollX,
        pxPerDay,
        visibleWidth,
        totalDays,
        marginPx,
      ),
    ).toEqual({ start: 4, end: 11 });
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
    expect(space.dateToViewportX(date)).toBe(36);
    expect(isoDate(space.viewportXToDate(36))).toBe("2026-03-18");
    expect(space.contentXToViewportX(contentAnchorX)).toBe(101);
    expect(space.viewportXToContentX(viewportAnchorX)).toBe(184);
    expect(space.contentYToViewportY(contentAnchorY)).toBe(19);
    expect(space.viewportYToContentY(viewportAnchorY)).toBe(48);
    expect(space.stageYToTimelineY("header", viewportAnchorY)).toBe(19);
    expect(space.stageYToTimelineY("band", viewportAnchorY)).toBe(79);
    expect(space.stageYToTimelineY("body", viewportAnchorY)).toBe(116);
  });
});