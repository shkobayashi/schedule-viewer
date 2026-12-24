import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isoDate } from "./utcDays";
import { addDays as addDaysFromDates, daysBetween as daysBetweenFromDates, isoDate as isoDateFromDates, parseDate } from "../../model/dates";

describe("utcDays", () => {
  it("matches previous dates.ts utc helpers at month end", () => {
    const origin = parseDate("2026-01-31");
    expect(isoDate(addDays(origin, 1))).toBe("2026-02-01");
    expect(daysBetween(origin, addDays(origin, 1))).toBe(1);
  });

  it("matches previous dates.ts utc helpers across a year boundary", () => {
    const origin = parseDate("2026-12-31");
    expect(isoDate(addDays(origin, 1))).toBe("2027-01-01");
  });

  it("matches previous dates.ts utc helpers on a leap day", () => {
    const feb28Leap = parseDate("2024-02-28");
    expect(isoDate(addDays(feb28Leap, 1))).toBe("2024-02-29");
    expect(isoDate(addDays(feb28Leap, 2))).toBe("2024-03-01");

    const feb28Plain = parseDate("2025-02-28");
    expect(isoDate(addDays(feb28Plain, 1))).toBe("2025-03-01");
  });

  it("re-exports the same utc helpers from dates.ts", () => {
    const a = parseDate("2026-06-10");
    const b = parseDate("2026-06-15");
    expect(isoDateFromDates(a)).toBe(isoDate(a));
    expect(addDaysFromDates(a, 3).getTime()).toBe(addDays(a, 3).getTime());
    expect(daysBetweenFromDates(a, b)).toBe(daysBetween(a, b));
  });
});