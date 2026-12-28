/** @vitest-environment jsdom */
import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTimelineView } from "./useTimelineView";

const range = {
  timelineStart: new Date("2026-01-01T00:00:00Z"),
  baseTotalDays: 30,
};

describe("useTimelineView path carry", () => {
  // feature: FILE-01
  it("zeros scroll on path epoch bump without changing pxPerDay", () => {
    const { result, rerender } = renderHook(
      ({ pathEpoch }) =>
        useTimelineView(range, 400, () => 200, "2026-01-15", pathEpoch, 0),
      { initialProps: { pathEpoch: 0 } },
    );
    act(() => {
      result.current.setTierZoom("week");
      result.current.scrollBy(80, 40);
    });
    const pxBefore = result.current.pxPerDay;
    expect(result.current.scrollX).toBeGreaterThan(0);
    rerender({ pathEpoch: 1 });
    expect(result.current.pxPerDay).toBe(pxBefore);
    expect(result.current.scrollX).toBe(0);
    expect(result.current.scrollY).toBe(0);
  });

  // feature: FILE-01
  it("keeps pxPerDay when the path epoch bumps and the schedule range changes", () => {
    const rangeA = {
      timelineStart: new Date("2026-01-01T00:00:00Z"),
      baseTotalDays: 30,
    };
    const rangeB = {
      timelineStart: new Date("2026-01-01T00:00:00Z"),
      baseTotalDays: 120,
    };
    const { result, rerender } = renderHook(
      ({ pathEpoch, timelineRange }) =>
        useTimelineView(timelineRange, 800, () => 400, "2026-01-15", pathEpoch, 0),
      { initialProps: { pathEpoch: 0, timelineRange: rangeA } },
    );
    act(() => {
      result.current.setTierZoom("week");
    });
    rerender({ pathEpoch: 1, timelineRange: rangeB });
    expect(result.current.pxPerDay).toBe(22);
    expect(result.current.scrollX).toBe(0);
    expect(result.current.scrollY).toBe(0);
  });

  // feature: FILE-01
  it("keeps px and scroll when only the disk epoch bumps", () => {
    const rangeA = {
      timelineStart: new Date("2026-01-01T00:00:00Z"),
      baseTotalDays: 30,
    };
    const rangeB = {
      timelineStart: new Date("2026-01-01T00:00:00Z"),
      baseTotalDays: 120,
    };
    const { result, rerender } = renderHook(
      ({ diskEpoch, timelineRange }) =>
        useTimelineView(timelineRange, 800, () => 400, "2026-01-15", 0, diskEpoch),
      { initialProps: { diskEpoch: 0, timelineRange: rangeA } },
    );
    act(() => {
      result.current.setTierZoom("week");
      result.current.scrollBy(80, 40);
    });
    const pxBefore = result.current.pxPerDay;
    const scrollXBefore = result.current.scrollX;
    const scrollYBefore = result.current.scrollY;
    rerender({ diskEpoch: 1, timelineRange: rangeB });
    expect(result.current.pxPerDay).toBe(pxBefore);
    expect(result.current.scrollX).toBe(scrollXBefore);
    expect(result.current.scrollY).toBe(scrollYBefore);
  });

  // feature: FILE-01
  it("applyPersistedTimeline restores scroll when the path is unchanged", () => {
    const { result } = renderHook(() =>
      useTimelineView(range, 400, () => 200, "2026-01-15", 0, 0),
    );
    act(() => {
      result.current.applyPersistedTimeline({
        pxPerDay: 18,
        scrollX: 55,
        scrollY: 12,
      });
    });
    expect(result.current.pxPerDay).toBe(18);
    expect(result.current.scrollX).toBe(55);
    expect(result.current.scrollY).toBe(12);
  });
});