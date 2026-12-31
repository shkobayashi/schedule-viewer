import { describe, expect, it } from "vitest";
import {
  buildExportLinkPolylines,
  chartLinkBubbleLayoutEnvFromTimeline,
  layoutChartLinkBubblePaint,
  linkSpeechBubbleAddOffer,
  predecessorSnapAnchors,
} from "./chartLinkBubbleLayout";
import {
  CHART_LINK_TASK_A,
  CHART_LINK_TASK_B,
} from "../test/chartLinkBubblesAppHarness";
import { parseDate } from "../../../shared/date/dates";
import type { SpeechBubble } from "../../../core/schedule/types";
import type { TimelineLinkPolyline } from "../../dependency-line/model/timelineLinkPolylines";

const FROM = "00000000-0000-4000-8000-000000000001";
const TO = "00000000-0000-4000-8000-000000000002";

const TASK_A = CHART_LINK_TASK_A;
const TASK_B = CHART_LINK_TASK_B;

function linkBubble(): SpeechBubble {
  return {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    target: { kind: "predecessor", id: TO, peer: FROM },
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -24,
    width: 140,
    text: "線メモ",
  };
}

function polyline(): TimelineLinkPolyline {
  return {
    fromId: FROM,
    toId: TO,
    kind: "predecessor",
    broken: false,
    points: [100, 20, 150, 20, 150, 50],
  };
}

describe("chartLinkBubbleLayout", () => {
  it("predecessorSnapAnchors_includesBrokenLine", () => {
    const polyline: TimelineLinkPolyline = {
      fromId: TASK_A,
      toId: TASK_B,
      kind: "predecessor",
      broken: true,
      points: [0, 0, 100, 0],
    };
    const anchors = predecessorSnapAnchors(polyline, 0, 200);
    expect(anchors).toHaveLength(5);
    const ratios = ["0", "0.25", "0.5", "0.75", "1"];
    const xs = [0, 25, 50, 75, 100];
    for (let i = 0; i < 5; i++) {
      expect(anchors[i].dataset["data-retarget-ratio"]).toBe(ratios[i]);
      expect(anchors[i].target).toEqual({
        kind: "predecessor",
        id: TASK_B,
        peer: TASK_A,
      });
      expect(anchors[i].attach.side).toBe("right");
      expect(anchors[i].x).toBe(xs[i]);
      expect(anchors[i].y).toBe(0);
    }
  });

  it("layoutChartLinkBubblePaint_scrollXShiftsAnchor", () => {
    const env0 = chartLinkBubbleLayoutEnvFromTimeline({
      linkPolylines: [polyline()],
      scrollX: 0,
      viewportWidth: 400,
      viewportHeight: 300,
      scale: 1,
      measuredHeightFor: () => 40,
    });
    const paint0 = layoutChartLinkBubblePaint({
      bubble: linkBubble(),
      env: env0,
      measuredHeight: 40,
    });
    expect(paint0).not.toBeNull();
    const anchor0 = paint0!.anchorPoint.x;

    const env50 = chartLinkBubbleLayoutEnvFromTimeline({
      linkPolylines: [polyline()],
      scrollX: 50,
      viewportWidth: 400,
      viewportHeight: 300,
      scale: 1,
      measuredHeightFor: () => 40,
    });
    const paint50 = layoutChartLinkBubblePaint({
      bubble: linkBubble(),
      env: env50,
      measuredHeight: 40,
    });
    expect(paint50).not.toBeNull();
    expect(paint50!.anchorPoint.x).toBe(anchor0);
  });

  it("layoutChartLinkBubblePaint_visibleForPlaygroundPredecessorLink", () => {
    const from = "e1000002-0000-4000-8000-000000000001";
    const to = "e1000002-0000-4000-8000-000000000002";
    const rows = [
      {
        type: "task" as const,
        y: 0,
        task: {
          id: from,
          name: "設計",
          start: "2026-04-01",
          end: "2026-04-05",
          assigneeIds: [],
          status: "not-started" as const,
          progress: 0,
          confidence: "committed" as const,
          predecessors: [],
          milestoneId: null,
        },
      },
      {
        type: "task" as const,
        y: 32,
        task: {
          id: to,
          name: "実装",
          start: "2026-04-06",
          end: "2026-04-12",
          assigneeIds: [],
          status: "not-started" as const,
          progress: 0,
          confidence: "committed" as const,
          predecessors: [from],
          milestoneId: null,
        },
      },
    ];
    const polylines = buildExportLinkPolylines({
      visibleRows: rows,
      headerHeight: 40,
      milestoneBandHeight: 0,
      rowHeight: 32,
      barHeight: 14,
      pxPerDay: 22,
      timelineStart: parseDate("2026-03-26"),
      links: [{ fromId: from, toId: to, broken: false }],
    });
    expect(polylines.length).toBeGreaterThan(0);
    const env = chartLinkBubbleLayoutEnvFromTimeline({
      linkPolylines: polylines,
      scrollX: 0,
      viewportWidth: 800,
      viewportHeight: 400,
      scale: 1,
      measuredHeightFor: () => 40,
    });
    const paint = layoutChartLinkBubblePaint({
      bubble: {
        ...linkBubble(),
        target: { kind: "predecessor", id: to, peer: from },
      },
      env,
      measuredHeight: 40,
    });
    expect(paint).not.toBeNull();
  });

  it("layoutChartLinkBubblePaint_hiddenWhenPolylineOffViewport", () => {
    const env = chartLinkBubbleLayoutEnvFromTimeline({
      linkPolylines: [polyline()],
      scrollX: 200,
      viewportWidth: 80,
      viewportHeight: 300,
      scale: 1,
      measuredHeightFor: () => 40,
    });
    const paint = layoutChartLinkBubblePaint({
      bubble: linkBubble(),
      env,
      measuredHeight: 40,
    });
    expect(paint).toBeNull();
  });

  it("layoutChartLinkBubblePaint_keepsAnchorAtViewportOrigin", () => {
    const env = chartLinkBubbleLayoutEnvFromTimeline({
      linkPolylines: [
        {
          fromId: FROM,
          toId: TO,
          kind: "predecessor",
          broken: false,
          points: [0, 20, 100, 20],
        },
      ],
      scrollX: 0,
      viewportWidth: 400,
      viewportHeight: 300,
      scale: 1,
      measuredHeightFor: () => 40,
    });
    const paint = layoutChartLinkBubblePaint({
      bubble: {
        ...linkBubble(),
        attach: { side: "right", ratio: 0 },
      },
      env,
      measuredHeight: 40,
    });
    expect(paint).not.toBeNull();
    expect(paint!.anchorPoint.x).toBe(0);
  });

  it("linkSpeechBubbleAddOffer_brokenPredecessorUsesNearestRatio", () => {
    const offer = linkSpeechBubbleAddOffer(
      {
        fromId: FROM,
        toId: TO,
        kind: "predecessor",
        broken: true,
        points: [0, 0, 100, 0],
      },
      { x: 62.5, y: 0 },
    );
    expect(offer).not.toBeNull();
    expect(offer!.attach.ratio).toBe(0.5);
    expect(offer!.attach.side).toBe("right");
    expect(offer!.target).toEqual({
      kind: "predecessor",
      id: TO,
      peer: FROM,
    });
  });

  it("linkSpeechBubbleAddOffer_connectionUsesLexicographicPair", () => {
    const offer = linkSpeechBubbleAddOffer(
      {
        fromId: "b",
        toId: "a",
        kind: "connection",
        broken: false,
        points: [0, 0, 100, 0],
      },
      { x: 100, y: 0 },
    );
    expect(offer).not.toBeNull();
    expect(offer!.attach.ratio).toBe(1);
    expect(offer!.target).toEqual({
      kind: "connection",
      id: "a",
      peer: "b",
    });
  });
});