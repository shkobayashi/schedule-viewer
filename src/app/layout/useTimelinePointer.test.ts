/** @vitest-environment jsdom */
import { act, renderHook, waitFor } from "@testing-library/react";
import { useLayoutEffect, type MutableRefObject } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  clientRect,
  clientX,
  clientY,
  date,
  stageX,
  stageY,
} from "../../shared/chart-space/chartSpaceFixture";
import type { ChartStageRects } from "../../shared/chart-space/model/chartDateScale";
import type { ScheduleId } from "../../core/schedule/types";
import { useTimelinePointer } from "./useTimelinePointer";

const MILESTONE_ID = "m-chart-space-fixture" as ScheduleId;
const MILESTONE_DATE = date.toISOString().slice(0, 10);

function domRectLike(rect: {
  left: number;
  top: number;
  right: number;
  bottom: number;
}): DOMRect {
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width,
    height,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({}),
  } as DOMRect;
}

function makePointerOptions(chartStageRectsRef: MutableRefObject<ChartStageRects>) {
  return {
    linkMode: false,
    milestones: [{ id: MILESTONE_ID, date: MILESTONE_DATE, name: "" }],
    milestoneCenterYById: new Map<ScheduleId, number>([[MILESTONE_ID, stageY]]),
    milestoneDisplayLabels: new Map<ScheduleId, string>([[MILESTONE_ID, ""]]),
    dateToViewportX: (d: Date) => (d.getTime() === date.getTime() ? stageX : -1000),
    chartStageRectsRef,
    milestoneDiamondSize: 12,
    milestoneFontSize: 11,
    liveAnchors: new Map(),
    linkPolylines: [],
    barHeight: 20,
    selectedTaskId: null,
    clipTop: 0,
    onChartPointer: () => undefined,
  };
}

describe("useTimelinePointer", () => {
  it("maps band pointer through clientToStage to the shared fixture stage point", async () => {
    const chartStageRectsRef: MutableRefObject<ChartStageRects> = {
      current: {},
    };

    const { result } = renderHook((ref: MutableRefObject<ChartStageRects>) => {
      const pointer = useTimelinePointer(makePointerOptions(ref));
      const { bandRef, bodyRef } = pointer;
      useLayoutEffect(() => {
        const band = document.createElement("div");
        const body = document.createElement("div");
        document.body.append(band, body);
        vi.spyOn(band, "getBoundingClientRect").mockReturnValue(
          domRectLike(clientRect),
        );
        vi.spyOn(body, "getBoundingClientRect").mockReturnValue(
          domRectLike({ left: 0, top: 0, right: 1, bottom: 1 }),
        );
        bandRef.current = band;
        bodyRef.current = body;
      }, [bandRef, bodyRef]);
      return pointer;
    }, { initialProps: chartStageRectsRef });

    const band = result.current.bandRef.current;
    expect(band).not.toBeNull();

    await act(async () => {
      band!.dispatchEvent(
        new MouseEvent("mousemove", { clientX, clientY, bubbles: true }),
      );
    });

    await waitFor(() => {
      expect(result.current.hover.overMilestone).toBe(true);
    });

    expect(result.current.hover).toEqual({
      overTask: false,
      overMilestone: true,
      link: null,
      hoverTaskId: null,
    });
    expect(chartStageRectsRef.current.band).toEqual({
      left: clientRect.left,
      top: clientRect.top,
    });
  });

  it("writes band and body stage rects before the first hover", async () => {
    const chartStageRectsRef: MutableRefObject<ChartStageRects> = {
      current: {},
    };

    const { rerender } = renderHook((ref: MutableRefObject<ChartStageRects>) => {
      const pointer = useTimelinePointer(makePointerOptions(ref));
      const { bandRef, bodyRef } = pointer;
      useLayoutEffect(() => {
        const band = document.createElement("div");
        const body = document.createElement("div");
        document.body.append(band, body);
        vi.spyOn(band, "getBoundingClientRect").mockReturnValue(
          domRectLike(clientRect),
        );
        vi.spyOn(body, "getBoundingClientRect").mockReturnValue(
          domRectLike({ left: 0, top: 0, right: 1, bottom: 1 }),
        );
        bandRef.current = band;
        bodyRef.current = body;
      }, [bandRef, bodyRef]);
      return pointer;
    }, { initialProps: chartStageRectsRef });

    await act(async () => {
      rerender(chartStageRectsRef);
    });

    expect(chartStageRectsRef.current.band).toEqual({
      left: clientRect.left,
      top: clientRect.top,
    });
    expect(chartStageRectsRef.current.body).toEqual({
      left: 0,
      top: 0,
    });
  });
});