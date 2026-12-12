import { describe, expect, it } from "vitest";
import {
  chartLinkBubbleLayoutEnvFromTimeline,
  layoutChartLinkBubblePaint,
} from "./chartLinkBubbleLayout";
import { formatPredecessorBubbleTargetId } from "./bubbleLinkTarget";
import type { SpeechBubble } from "./types";
import type { TimelineLinkPolyline } from "./timelineLinkPolylines";

const FROM = "00000000-0000-4000-8000-000000000001";
const TO = "00000000-0000-4000-8000-000000000002";

function linkBubble(): SpeechBubble {
  return {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    target: {
      kind: "predecessor",
      id: formatPredecessorBubbleTargetId(FROM, TO),
    },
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
    expect(paint50!.anchorPoint.x).toBeCloseTo(anchor0 - 50, 5);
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
});