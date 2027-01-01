/** @vitest-environment jsdom */
import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { clamp } from "../../shared/date/dates";
import { daysBetween } from "../../shared/date/utcDays";
import { DEFAULT_PX_PER_DAY } from "../../core/schedule/timeline";
import {
  dateToContentX,
  viewportXToDate,
} from "../../shared/chart-space/model/chartDateScale";
import { useTimelineView } from "./useTimelineView";

const range = {
  timelineStart: new Date("2026-01-01T00:00:00Z"),
  baseTotalDays: 120,
};

describe("useTimelineView zoom anchor", () => {
  it("keeps the zoom anchor day at the same viewport x after changing pxPerDay", () => {
    const viewportWidth = 400;
    const anchorX = 200;
    const newPx = 40;
    const { result } = renderHook(() =>
      useTimelineView(range, viewportWidth, () => 200, "2026-01-15", 0, 0),
    );

    act(() => {
      result.current.scrollBy(37, 0);
    });
    expect(result.current.scrollX).toBeGreaterThan(0);
    expect(result.current.pxPerDay).toBe(DEFAULT_PX_PER_DAY);

    const drawStart = result.current.timelineStart;
    const oldPx = result.current.pxPerDay;
    const oldScrollX = result.current.scrollX;
    const anchorDate = viewportXToDate(drawStart, anchorX, oldPx, oldScrollX);
    const prefixDays = daysBetween(drawStart, range.timelineStart);
    const nextTotal = prefixDays + range.baseTotalDays;
    const nextMaxScroll = Math.max(0, nextTotal * newPx - viewportWidth);

    const legacyScrollX = clamp(
      daysBetween(drawStart, anchorDate) * newPx - anchorX,
      0,
      nextMaxScroll,
    );
    const canonicalScrollX = clamp(
      dateToContentX(drawStart, anchorDate, newPx) - anchorX,
      0,
      nextMaxScroll,
    );
    expect(legacyScrollX).toBe(canonicalScrollX);

    const naiveWrongScrollX = clamp(
      ((anchorX + oldScrollX) / oldPx) * newPx - anchorX,
      0,
      nextMaxScroll,
    );
    expect(naiveWrongScrollX).not.toBe(canonicalScrollX);

    act(() => {
      result.current.setZoom(newPx, anchorX);
    });

    expect(result.current.pxPerDay).toBe(newPx);
    expect(result.current.scrollX).toBe(canonicalScrollX);
  });
});