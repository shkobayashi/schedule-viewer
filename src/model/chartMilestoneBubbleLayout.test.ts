import { describe, expect, it } from "vitest";
import { bubbleAttachPointOnBox } from "./bubbleLayout";
import {
  chartMilestoneBubbleLayoutEnvFromBand,
  chartMilestoneDiamondRectInBand,
  layoutChartMilestoneBubblePaint,
  layoutVisibleChartMilestoneBubblePaints,
  milestoneSpeechBubbleAddOffer,
} from "./chartMilestoneBubbleLayout";
import { layoutMilestoneBand } from "./milestones";
import type { Milestone, SpeechBubble } from "./types";

const MS_GROUP = "c2000001-0000-4000-8000-000000000001";
const MS_ID = "f2000001-0000-4000-8000-000000000001";

const milestones: Milestone[] = [
  {
    id: MS_ID,
    name: "MS",
    date: "2026-04-01",
    confidence: "committed",
    groupId: MS_GROUP,
  },
];

const bandLayout = layoutMilestoneBand(
  [{ id: MS_GROUP, name: "G" }],
  milestones,
  new Set([MS_GROUP]),
  22,
  11,
  11,
  26,
  "screen",
);

function msBubble(): SpeechBubble {
  return {
    id: "a2000001-0000-4000-8000-000000000001",
    target: { kind: "milestone", id: MS_ID },
    attach: { side: "right", ratio: 0.5 },
    dx: 10,
    dy: -20,
    width: 120,
    text: "MS",
  };
}

function testEnv(scrollX: number, mstones: Milestone[] = milestones) {
  const layout = layoutMilestoneBand(
    [{ id: MS_GROUP, name: "G" }],
    mstones,
    new Set([MS_GROUP]),
    22,
    11,
    11,
    26,
    "screen",
  );
  const dateToX = (d: Date) => {
    const day = Math.floor(
      (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
        Date.UTC(2026, 3, 1)) /
        86_400_000,
    );
    return day * 22;
  };
  return chartMilestoneBubbleLayoutEnvFromBand({
    bandLayout: layout,
    milestones: mstones,
    scrollX,
    viewportWidth: 400,
    scale: 1,
    pxPerDay: 22,
    dateToX,
    diamondSize: 11,
    measuredHeightFor: () => 40,
    bandVisible: layout.totalHeight > 0,
  });
}

describe("chartMilestoneBubbleLayout", () => {
  it("layoutChartMilestoneBubblePaint_attachPointUsesDiamondRect", () => {
    const env = testEnv(0);
    const paint = layoutChartMilestoneBubblePaint({
      bubble: msBubble(),
      env,
      measuredHeight: 40,
    });
    expect(paint).not.toBeNull();
    expect(paint!.anchorPoint.x).toBe(5.5);
    expect(paint!.anchorPoint.y).toBe(13);
  });

  it("layoutChartMilestoneBubblePaint_scrollXShiftsAnchorWithDiamond", () => {
    const a = layoutChartMilestoneBubblePaint({
      bubble: msBubble(),
      env: testEnv(0),
      measuredHeight: 40,
    });
    const b = layoutChartMilestoneBubblePaint({
      bubble: msBubble(),
      env: testEnv(4),
      measuredHeight: 40,
    });
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(b!.anchorPoint.x).toBe(a!.anchorPoint.x - 4);
  });

  it("layoutChartMilestoneBubblePaint_returnsNullWhenMilestoneNotInBand", () => {
    const env = testEnv(0, []);
    const paint = layoutChartMilestoneBubblePaint({
      bubble: msBubble(),
      env,
      measuredHeight: 40,
    });
    expect(paint).toBeNull();
  });

  it("layoutVisibleChartMilestoneBubblePaints_skipsRowTargetRoots", () => {
    const env = testEnv(0);
    const rowBubble: SpeechBubble = {
      ...msBubble(),
      target: { kind: "row", id: MS_ID },
    };
    const paints = layoutVisibleChartMilestoneBubblePaints([rowBubble], env);
    expect(paints.size).toBe(0);
  });

  it("layoutMilestoneBand_exportsCenterYForMilestone", () => {
    expect(bandLayout.centerYById.get(MS_ID)).toBe(13);
  });

  it("milestoneSpeechBubbleAddOffer_usesNearestDiamondMidpoint", () => {
    const env = testEnv(0);
    const diamond = chartMilestoneDiamondRectInBand(env, MS_ID);
    expect(diamond).not.toBeNull();
    const box = {
      left: diamond!.x - env.scrollX,
      top: diamond!.y,
      width: diamond!.width,
      height: diamond!.height,
    };
    const rightMid = bubbleAttachPointOnBox(box, { side: "right", ratio: 0.5 });
    const offer = milestoneSpeechBubbleAddOffer(env, MS_ID, rightMid);
    expect(offer).not.toEqual(null);
    expect(offer!.attach.side).toBe("right");
    expect(offer!.attach.ratio).toBe(0.5);
    expect(offer!.target).toEqual({ kind: "milestone", id: MS_ID });
    expect(
      milestoneSpeechBubbleAddOffer(
        env,
        "00000000-0000-4000-8000-000000009999",
        { x: 0, y: 0 },
      ),
    ).toBeNull();
  });
});