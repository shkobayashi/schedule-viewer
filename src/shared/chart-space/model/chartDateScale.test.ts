import { describe, expect, it } from "vitest";
import { parseDate, isoDate } from "../../../model/dates";
import {
  chartDaysToPx,
  chartPxToDays,
  createChartSpace,
  dateToContentX,
  dateToViewportX,
  viewportXToDate,
} from "./chartDateScale";
import { addDays } from "../../date/utcDays";

const origin = parseDate("2026-01-01");
const scales = [
  { name: "day", pxPerDay: 40 },
  { name: "week", pxPerDay: 22 },
  { name: "month", pxPerDay: 8 },
] as const;

describe("chartDateScale", () => {
  it("divides pixels by pxPerDay with chartPxToDays", () => {
    expect(chartPxToDays(80, 40)).toBe(2);
    expect(chartPxToDays(66, 22)).toBe(3);
  });

  // feature: EDIT-02
  it("multiplies days by pxPerDay with chartDaysToPx", () => {
    expect(chartDaysToPx(2, 10)).toBe(20);
    expect(chartDaysToPx(3, 8)).toBe(24);
  });

  it("uses 0.5 as the minimum day width in chartPxToDays", () => {
    expect(chartPxToDays(10, 0)).toBe(20);
    expect(chartPxToDays(10, 0.25)).toBe(20);
    expect(chartPxToDays(10, 40)).toBe(0.25);
  });

  it("maps origin date to content x 0 and day 3 to 3 times pxPerDay", () => {
    expect(dateToContentX(origin, origin, 40)).toBe(0);
    const day3 = addDays(origin, 3);
    expect(dateToContentX(origin, day3, 40)).toBe(120);
    expect(dateToContentX(origin, day3, 22)).toBe(66);
    expect(dateToContentX(origin, day3, 8)).toBe(24);
  });

  it("subtracts scrollX once for viewport x at day week and month scales", () => {
    for (const { pxPerDay } of scales) {
      const scrollX = 3 * pxPerDay;
      const day3 = addDays(origin, 3);
      const contentX = 3 * pxPerDay;
      expect(dateToViewportX(origin, day3, pxPerDay, scrollX)).toBe(0);
      expect(dateToViewportX(origin, day3, pxPerDay, scrollX)).toBe(
        contentX - scrollX,
      );
      expect(dateToViewportX(origin, origin, pxPerDay, scrollX)).toBe(
        -scrollX,
      );
    }
  });

  it("round-trips viewport x back to the same utc day", () => {
    for (const { pxPerDay } of scales) {
      for (const scrollX of [0, 3 * pxPerDay]) {
        const dayIndex = 5;
        const date = addDays(origin, dayIndex);
        const viewportX = dateToViewportX(origin, date, pxPerDay, scrollX);
        const roundTrip = viewportXToDate(origin, viewportX, pxPerDay, scrollX);
        expect(isoDate(roundTrip)).toBe(isoDate(date));
      }
    }
  });

  it("createChartSpace matches the standalone converters", () => {
    const pxPerDay = 40;
    const scrollX = 3 * pxPerDay;
    const space = createChartSpace({ origin, pxPerDay, scrollX });
    const day2 = addDays(origin, 2);

    expect(space.dateToContentX(day2)).toBe(
      dateToContentX(origin, day2, pxPerDay),
    );
    expect(space.dateToViewportX(day2)).toBe(
      dateToViewportX(origin, day2, pxPerDay, scrollX),
    );
    const viewportX = space.dateToViewportX(day2);
    expect(space.viewportXToDate(viewportX)).toEqual(
      viewportXToDate(origin, viewportX, pxPerDay, scrollX),
    );
    const contentX = 200;
    expect(space.contentXToViewportX(contentX)).toBe(contentX - scrollX);
    expect(space.viewportXToContentX(viewportX)).toBe(viewportX + scrollX);
  });

  it("does not multiply date x by uiScale", () => {
    const day3 = addDays(origin, 3);
    const pxPerDay = 40;
    const contentX = dateToContentX(origin, day3, pxPerDay);
    expect(contentX).toBe(120);
    expect(contentX).not.toBe(240);
    expect(dateToContentX(origin, day3, 22)).toBe(66);
    expect(dateToContentX(origin, day3, 22)).not.toBe(120);
  });

  it("fails viewport expectation when scrollX is not subtracted from content x", () => {
    const pxPerDay = 40;
    const scrollX = 3 * pxPerDay;
    const day3 = addDays(origin, 3);
    const contentX = dateToContentX(origin, day3, pxPerDay);
    const correctViewport = dateToViewportX(origin, day3, pxPerDay, scrollX);
    expect(correctViewport).toBe(0);
    expect(contentX - scrollX).toBe(correctViewport);
    expect(contentX).toBe(120);
    expect(contentX).not.toBe(correctViewport);
  });

  it("createChartSpace defaults scrollY and uiScale without changing date x", () => {
    const pxPerDay = 40;
    const scrollX = 80;
    const space = createChartSpace({ origin, pxPerDay, scrollX });
    const day3 = addDays(origin, 3);

    expect(space.scrollY).toBe(0);
    expect(space.uiScale).toBe(1);
    expect(space.dateToContentX(day3)).toBe(120);
    expect(space.contentYToViewportY(100)).toBe(100);
  });

  it("adds scrollY once in createChartSpace viewportYToContentY", () => {
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      scrollY: 32,
    });
    expect(space.viewportYToContentY(68)).toBe(100);
    expect(space.viewportYToContentY(68)).not.toBe(36);
  });

  it("createChartSpace uses 40px header at uiScale 1 and 80px at uiScale 2", () => {
    const space1 = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 1,
    });
    const space2 = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 2,
    });
    expect(space1.headerHeight).toBe(40);
    expect(space2.headerHeight).toBe(80);
    expect(space1.headerHeight).not.toBe(80);
  });

  it("createChartSpace does not multiply date x by uiScale", () => {
    const day3 = addDays(origin, 3);
    const pxPerDay = 40;
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      uiScale: 2,
    });
    expect(space.dateToContentX(day3)).toBe(120);
    expect(space.dateToContentX(day3)).not.toBe(240);
  });

  it("createChartSpace keeps stage rects passed by the caller", () => {
    const rects = {
      header: { left: 12, top: 34 },
      band: { left: 0, top: 74 },
    };
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      stageRects: rects,
    });
    expect(space.stageRects).toBe(rects);
    expect(space.stageRects?.header).toEqual({ left: 12, top: 34 });
    expect(space.stageRects?.body).toBeUndefined();
  });
});