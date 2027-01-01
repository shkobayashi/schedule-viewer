import { describe, expect, it } from "vitest";
import * as fixture from "../../../shared/chart-space/chartSpaceFixture";
import {
  chartBarBubbleLayoutEnvFromTimeline,
  chartBarViewportRectForTask,
  layoutChartBarBubblePaint,
  layoutVisibleChartBarBubblePaints,
} from "./chartBarBubbleLayout";
import { buildTimelineTaskAnchors } from "../../bar/model/timelineLiveAnchors";
import type { SpeechBubble } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

const TASK = "e1000001-0000-4000-8000-000000000001";

function taskRow(y: number): VisibleRow {
  return {
    type: "task",
    task: {
      id: TASK,
      name: "設計",
      start: "2026-04-01",
      end: "2026-04-10",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
    y,
  };
}

function barBubble(): SpeechBubble {
  return {
    id: "b1000001-0000-4000-8000-000000000001",
    target: { kind: "bar", id: TASK },
    attach: { side: "top", ratio: 0.5 },
    dx: 10,
    dy: -20,
    width: 120,
    text: "バー",
  };
}

function barEnvWithAnchorX(
  anchorX: number,
  barWidth: number,
  barXInViewportCoordinates: boolean,
) {
  const right = anchorX + barWidth;
  const liveAnchors = new Map([
    [
      TASK,
      {
        x: anchorX,
        right,
        y: 9,
        linkRight: Math.max(anchorX + 6, right),
      },
    ],
  ]);
  return chartBarBubbleLayoutEnvFromTimeline({
    rows: [taskRow(0)],
    scrollX: fixture.scrollX,
    scrollY: 0,
    viewportWidth: 400,
    viewportHeight: 320,
    rowHeight: 32,
    barHeight: 14,
    hiddenIndexes: [],
    stickyDraws: [],
    scale: 1,
    liveAnchors,
    barXInViewportCoordinates,
    measuredHeightFor: () => 40,
  });
}

function testEnv(scrollX: number, rows: VisibleRow[] = [taskRow(0)]) {
  const dateToX = (d: Date) => {
    const day = Math.floor(
      (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
        Date.UTC(2026, 3, 1)) /
        86_400_000,
    );
    return day * 22;
  };
  const liveAnchors = buildTimelineTaskAnchors({
    visibleRows: rows,
    scrollY: 0,
    rowHeight: 32,
    barHeight: 14,
    pxPerDay: 22,
    dateToX,
  });
  return chartBarBubbleLayoutEnvFromTimeline({
    rows,
    scrollX,
    scrollY: 0,
    viewportWidth: 400,
    viewportHeight: 320,
    rowHeight: 32,
    barHeight: 14,
    hiddenIndexes: [],
    stickyDraws: [],
    scale: 1,
    liveAnchors,
    barXInViewportCoordinates: false,
    measuredHeightFor: () => 40,
  });
}

describe("chartBarBubbleLayout", () => {
  // feature: EDIT-24
  it("chartBarViewportRectForTask_contentVersusViewportBarXAtSameDisplayLeft", () => {
    const contentBarX = 119;
    const viewportBarX = 18;
    const barWidth = 34;
    expect(fixture.pxPerDay).toBe(17);
    expect(fixture.scrollX).toBe(101);
    const envContent = barEnvWithAnchorX(contentBarX, barWidth, false);
    const envViewport = barEnvWithAnchorX(viewportBarX, barWidth, true);
    const rectContent = chartBarViewportRectForTask(envContent, TASK);
    const rectViewport = chartBarViewportRectForTask(envViewport, TASK);
    expect(rectContent).not.toBeNull();
    expect(rectViewport).not.toBeNull();
    expect(rectContent!.left).toBe(18);
    expect(rectViewport!.left).toBe(18);
    expect(rectContent!.left).not.toBe(contentBarX);
    expect(rectViewport!.left).toBe(viewportBarX);
  });

  it("layoutChartBarBubblePaint_attachPointUsesTaskBarRect", () => {
    const env = testEnv(0);
    const paint = layoutChartBarBubblePaint({
      bubble: barBubble(),
      env,
      measuredHeight: 40,
    });
    expect(paint).not.toBeNull();
    expect(paint!.anchorPoint.y).toBeCloseTo(9, 0);
    expect(paint!.anchorPoint.x).toBeGreaterThan(0);
  });

  it("layoutChartBarBubblePaint_scrollXShiftsAnchorWithBar", () => {
    const env0 = testEnv(0);
    const env80 = testEnv(80);
    const a = layoutChartBarBubblePaint({
      bubble: barBubble(),
      env: env0,
      measuredHeight: 40,
    });
    const b = layoutChartBarBubblePaint({
      bubble: barBubble(),
      env: env80,
      measuredHeight: 40,
    });
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(b!.anchorPoint.x).toBeCloseTo(a!.anchorPoint.x - 80, 0);
  });

  it("layoutChartBarBubblePaint_returnsNullWhenTaskRowNotVisible", () => {
    const env = testEnv(0, []);
    const paint = layoutChartBarBubblePaint({
      bubble: barBubble(),
      env,
      measuredHeight: 40,
    });
    expect(paint).toBeNull();
  });

  it("layoutChartBarBubblePaint_returnsNullWhenBarOutsideHorizontalViewport", () => {
    const env = testEnv(10_000);
    const paint = layoutChartBarBubblePaint({
      bubble: barBubble(),
      env,
      measuredHeight: 40,
    });
    expect(paint).toBeNull();
  });

  it("layoutVisibleChartBarBubblePaints_skipsRowTargetRoots", () => {
    const env = testEnv(0);
    const rowBubble: SpeechBubble = {
      ...barBubble(),
      target: { kind: "row", id: TASK },
    };
    const paints = layoutVisibleChartBarBubblePaints([rowBubble], env);
    expect(paints.size).toBe(0);
  });
});