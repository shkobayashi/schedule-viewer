import { describe, expect, it } from "vitest";
import { bubbleAttachPointOnBox } from "./bubbleLayout";
import {
  chartMilestoneBubbleLayoutEnvFromBand,
  chartMilestoneDiamondRectInBand,
  layoutChartMilestoneBubblePaint,
  layoutVisibleChartMilestoneBubblePaints,
  milestoneSpeechBubbleAddOffer,
} from "./chartMilestoneBubbleLayout";
import { layoutMilestoneBand } from "../../milestone/model/milestoneBandLayout";
import * as fixture from "../../../shared/chart-space/chartSpaceFixture";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import { isoDate } from "../../../shared/date/utcDays";
import { parseDate } from "../../../shared/date/dates";
import type {
  Milestone,
  SpeechBubble,
} from "../../../core/schedule/types";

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
  const origin = parseDate("2026-04-01");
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
  const space = createChartSpace({ origin, pxPerDay: 22, scrollX });
  return chartMilestoneBubbleLayoutEnvFromBand({
    bandLayout: layout,
    milestones: mstones,
    origin,
    scrollX,
    viewportWidth: 400,
    scale: 1,
    pxPerDay: 22,
    dateToViewportX: space.dateToViewportX,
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

  // feature: EDIT-24
  it("chartMilestoneDiamondRectInBand_centerXDistinguishesContentXFromViewportX", () => {
    const pxPerDay = 17;
    const scrollX = 101;
    const milestoneDate = isoDate(fixture.date);
    const bandLayout = layoutMilestoneBand(
      [{ id: MS_GROUP, name: "G" }],
      [
        {
          id: MS_ID,
          name: "MS",
          date: milestoneDate,
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      new Set([MS_GROUP]),
      22,
      11,
      11,
      26,
      "screen",
    );
    const space = createChartSpace({
      origin: fixture.origin,
      pxPerDay,
      scrollX,
    });
    expect(space.dateToContentX(fixture.date)).toBe(119);
    expect(space.dateToViewportX(fixture.date)).toBe(18);
    const env = chartMilestoneBubbleLayoutEnvFromBand({
      bandLayout,
      milestones: [
        {
          id: MS_ID,
          name: "MS",
          date: milestoneDate,
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      origin: fixture.origin,
      scrollX,
      viewportWidth: 400,
      scale: 1,
      pxPerDay,
      dateToViewportX: space.dateToViewportX,
      diamondSize: 11,
      measuredHeightFor: () => 40,
      bandVisible: bandLayout.totalHeight > 0,
    });
    const diamond = chartMilestoneDiamondRectInBand(env, MS_ID);
    expect(diamond).not.toBeNull();
    const centerX = diamond!.x + diamond!.width / 2;
    expect(centerX).toBe(18);
    expect(centerX).not.toBe(119);
  });

  it("layoutChartMilestoneBubblePaint_scrollXShiftsAnchorWithDiamond", () => {
    const env0 = testEnv(0);
    const a = layoutChartMilestoneBubblePaint({
      bubble: msBubble(),
      env: env0,
      measuredHeight: 40,
    });
    const env4 = testEnv(4);
    const b = layoutChartMilestoneBubblePaint({
      bubble: msBubble(),
      env: env4,
      measuredHeight: 40,
    });
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    const diamond0 = chartMilestoneDiamondRectInBand(env0, MS_ID);
    expect(diamond0).not.toBeNull();
    const rightMid0 = bubbleAttachPointOnBox(
      {
        left: diamond0!.x,
        top: diamond0!.y,
        width: diamond0!.width,
        height: diamond0!.height,
      },
      { side: "right", ratio: 0.5 },
    );
    expect(a!.anchorPoint.x).toBe(rightMid0.x);
    expect(a!.anchorPoint.y).toBe(rightMid0.y);
    expect(b!.anchorPoint.x).toBe(a!.anchorPoint.x - 4);
    expect(b!.anchorPoint.x).not.toBe(a!.anchorPoint.x - 8);
  });

  // spec: VIEW-04-MS-BUBBLE-FOLLOW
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

  it("milestoneSpeechBubbleAddOffer_usesNearestDiamondMidpoint", () => {
    const env = testEnv(0);
    const diamond = chartMilestoneDiamondRectInBand(env, MS_ID);
    expect(diamond).not.toBeNull();
    const box = {
      left: diamond!.x,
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