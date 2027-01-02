/** @vitest-environment jsdom */
import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { addDays } from "../../shared/date/utcDays";
import { useTimelineView } from "./useTimelineView";

const range = {
  timelineStart: new Date("2026-01-01T00:00:00Z"),
  baseTotalDays: 100,
};

describe("useTimelineView bubble prefix", () => {
  // feature: VIEW-04, NAV-02
  it("keeps the same date at the same viewport x when left prefix days grow", () => {
    const { result, rerender } = renderHook(
      ({ prefixDays }) =>
        useTimelineView(
          range,
          400,
          () => 200,
          "2026-01-15",
          0,
          0,
          () => 0,
          () => prefixDays,
        ),
      { initialProps: { prefixDays: 0 } },
    );

    act(() => {
      result.current.setTierZoom("month");
      result.current.scrollBy(40, 0);
    });
    expect(result.current.pxPerDay).toBe(8);
    expect(result.current.scrollX).toBe(40);
    const dateAtLeft = result.current.xToDate(0);

    rerender({ prefixDays: 3 });

    expect(result.current.timelineStart.getTime()).toBe(
      addDays(range.timelineStart, -3).getTime(),
    );
    expect(result.current.scrollX).toBe(64);
    expect(result.current.xToDate(0).getTime()).toBe(dateAtLeft.getTime());
  });

  // feature: FILE-01, NAV-02
  it("keeps the same date at the same viewport x when disk reload leaves prefix days unchanged", () => {
    const { result, rerender } = renderHook(
      ({ diskEpoch, prefixDays }) =>
        useTimelineView(
          range,
          400,
          () => 200,
          "2026-01-15",
          0,
          diskEpoch,
          () => 0,
          () => prefixDays,
        ),
      { initialProps: { diskEpoch: 0, prefixDays: 0 } },
    );

    act(() => {
      result.current.setTierZoom("month");
      result.current.scrollBy(40, 0);
    });
    expect(result.current.pxPerDay).toBe(8);
    expect(result.current.scrollX).toBe(40);
    const dateAtLeft = result.current.xToDate(0);

    rerender({ diskEpoch: 1, prefixDays: 0 });

    expect(result.current.timelineStart.getTime()).toBe(
      range.timelineStart.getTime(),
    );
    expect(result.current.scrollX).toBe(40);
    expect(result.current.xToDate(0).getTime()).toBe(dateAtLeft.getTime());
  });

  // feature: FILE-01, NAV-02
  it("keeps the same date at the same viewport x when disk reload grows left prefix days", () => {
    const { result, rerender } = renderHook(
      ({ diskEpoch, prefixDays }) =>
        useTimelineView(
          range,
          400,
          () => 200,
          "2026-01-15",
          0,
          diskEpoch,
          () => 0,
          () => prefixDays,
        ),
      { initialProps: { diskEpoch: 0, prefixDays: 0 } },
    );

    act(() => {
      result.current.setTierZoom("month");
      result.current.scrollBy(40, 0);
    });
    expect(result.current.pxPerDay).toBe(8);
    expect(result.current.scrollX).toBe(40);
    const dateAtLeft = result.current.xToDate(0);

    rerender({ diskEpoch: 1, prefixDays: 3 });

    expect(result.current.timelineStart.getTime()).toBe(
      addDays(range.timelineStart, -3).getTime(),
    );
    expect(result.current.scrollX).toBe(64);
    expect(result.current.xToDate(0).getTime()).toBe(dateAtLeft.getTime());
  });

  // feature: FILE-01, NAV-02
  it("keeps the same date at the same viewport x when disk reload shrinks left prefix days", () => {
    const { result, rerender } = renderHook(
      ({ diskEpoch, prefixDays }) =>
        useTimelineView(
          range,
          400,
          () => 200,
          "2026-01-15",
          0,
          diskEpoch,
          () => 0,
          () => prefixDays,
        ),
      { initialProps: { diskEpoch: 0, prefixDays: 3 } },
    );

    act(() => {
      result.current.setTierZoom("month");
      result.current.scrollBy(64, 0);
    });
    expect(result.current.pxPerDay).toBe(8);
    expect(result.current.scrollX).toBe(64);
    const dateAtLeft = result.current.xToDate(0);

    rerender({ diskEpoch: 1, prefixDays: 0 });

    expect(result.current.timelineStart.getTime()).toBe(
      range.timelineStart.getTime(),
    );
    expect(result.current.scrollX).toBe(40);
    expect(result.current.xToDate(0).getTime()).toBe(dateAtLeft.getTime());
  });

  // feature: NAV-03
  it("fits the viewport using left prefix days at the candidate width", () => {
    const { result } = renderHook(() =>
      useTimelineView(
        range,
        800,
        () => 200,
        "2026-01-15",
        0,
        0,
        () => 0,
        () => 100,
      ),
    );

    act(() => {
      result.current.fitToWidth();
    });

    expect(result.current.pxPerDay).toBe(4);
    expect(result.current.scrollX).toBe(0);
    expect(result.current.totalDays).toBe(200);
  });
});
