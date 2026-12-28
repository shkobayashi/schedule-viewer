import { describe, expect, it } from "vitest";
import { addDays } from "../../../shared/date/utcDays";
import {
  createChartSpace,
  dateToViewportX,
} from "../../../shared/chart-space/model/chartDateScale";
import { milestoneDragDeltaDays } from "./milestoneDragDeltaDays";

describe("milestoneDragDeltaDays", () => {
  // feature: EDIT-07
  it("matches Math.round(deltaPx / pxPerDay) for half-day horizontal drags at 100 and 200 percent", () => {
    const origin = new Date(Date.UTC(2026, 0, 1));
    const scrollX = 101;
    const startDate = addDays(origin, 10);

    const pxPerDayCases: ReadonlyArray<{
      pxPerDay: number;
      deltas: ReadonlyArray<{
        label: string;
        deltaPx: number;
        expectedDays: number;
      }>;
    }> = [
      {
        pxPerDay: 17,
        deltas: [
          { label: "half exact +", deltaPx: 8.5, expectedDays: 1 },
          { label: "half before +", deltaPx: 8, expectedDays: 0 },
          { label: "half after +", deltaPx: 9, expectedDays: 1 },
          { label: "half exact -", deltaPx: -8.5, expectedDays: -0 },
          { label: "half before -", deltaPx: -8, expectedDays: -0 },
          { label: "half after -", deltaPx: -9, expectedDays: -1 },
        ],
      },
      {
        pxPerDay: 40,
        deltas: [
          { label: "half exact +", deltaPx: 20, expectedDays: 1 },
          { label: "half before +", deltaPx: 19, expectedDays: 0 },
          { label: "half after +", deltaPx: 21, expectedDays: 1 },
          { label: "half exact -", deltaPx: -20, expectedDays: -0 },
          { label: "half before -", deltaPx: -19, expectedDays: -0 },
          { label: "half after -", deltaPx: -21, expectedDays: -1 },
        ],
      },
    ];

    for (const { pxPerDay, deltas } of pxPerDayCases) {
      const startViewportX = dateToViewportX(
        origin,
        startDate,
        pxPerDay,
        scrollX,
      );
      expect(startViewportX).toBe(pxPerDay === 17 ? 69 : 299);

      for (const uiScale of [1, 2] as const) {
        const space = createChartSpace({
          origin,
          pxPerDay,
          scrollX,
          uiScale,
        });
        expect(space.uiScale).toBe(uiScale);
        expect(space.dateToViewportX(startDate)).toBe(startViewportX);

        for (const { label, deltaPx, expectedDays } of deltas) {
          const legacy = Math.round(deltaPx / pxPerDay);
          const next = milestoneDragDeltaDays(
            space.viewportXToDate,
            startViewportX,
            startViewportX + deltaPx,
          );
          if (expectedDays === 1) {
            expect(
              next,
              `pxPerDay=${pxPerDay} uiScale=${uiScale} ${label} deltaPx=${deltaPx}`,
            ).toBe(1);
          } else if (expectedDays === -1) {
            expect(
              next,
              `pxPerDay=${pxPerDay} uiScale=${uiScale} ${label} deltaPx=${deltaPx}`,
            ).toBe(-1);
          } else if (Object.is(expectedDays, -0)) {
            expect(
              next,
              `pxPerDay=${pxPerDay} uiScale=${uiScale} ${label} deltaPx=${deltaPx}`,
            ).toBe(-0);
          } else {
            expect(
              next,
              `pxPerDay=${pxPerDay} uiScale=${uiScale} ${label} deltaPx=${deltaPx}`,
            ).toBe(0);
          }
          expect(
            next,
            `pxPerDay=${pxPerDay} uiScale=${uiScale} ${label} deltaPx=${deltaPx} legacy`,
          ).toBe(legacy);
        }
      }
    }
  });
});