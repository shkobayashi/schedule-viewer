import { describe, expect, it } from "vitest";
import { parseDate, isoDate } from "../../../model/dates";
import {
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
});