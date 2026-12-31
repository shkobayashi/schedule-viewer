import { describe, expect, it } from "vitest";
import { parseDate } from "../shared/date/dates";
import {
  milestoneDiamondRectInBand,
  milestoneMarkGroupX,
  milestoneMarkLaneCenterY,
} from "./taskBarLayout";

describe("taskBarLayout matches renderer calls", () => {
  const timelineStart = parseDate("2026-01-01");
  const cases = [
    { uiScale: 1, pxPerDay: 8, rowHeight: 26, barHeight: 14 },
    { uiScale: 1, pxPerDay: 40, rowHeight: 26, barHeight: 14 },
    { uiScale: 1.5, pxPerDay: 8, rowHeight: 32, barHeight: 16 },
    { uiScale: 1.5, pxPerDay: 40, rowHeight: 32, barHeight: 16 },
  ] as const;

  for (const { pxPerDay } of cases) {
    it(`milestone mark center pxPerDay=${pxPerDay}`, () => {
      const scrollX = 40;
      const dateToX = (d: Date) =>
        Math.floor((d.getTime() - timelineStart.getTime()) / 86400000) *
          pxPerDay -
        scrollX;
      const dateIso = "2026-01-08";
      const lane = 1;
      const laneHeight = 18;
      const diamondSize = 11;
      const centerY = 24;
      const groupX = milestoneMarkGroupX(dateIso, dateToX);
      const groupY = milestoneMarkLaneCenterY(lane, laneHeight);
      expect(groupY).toBe(lane * laneHeight + laneHeight / 2);
      const diamond = milestoneDiamondRectInBand({
        dateIso,
        dateToX,
        centerY,
        diamondSize,
      });
      expect(diamond.x + diamond.width / 2).toBe(groupX);
      expect(diamond.y + diamond.height / 2).toBe(centerY);
    });
  }
});