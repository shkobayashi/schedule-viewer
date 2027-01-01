import { describe, expect, it } from "vitest";
import { dragDateChipSize } from "../../../shared/chart-space/model/dragDateChipSize";
import { fmtShort, parseDate } from "../../../shared/date/dates";
import { addDays, isoDate } from "../../../shared/date/utcDays";
import * as fixture from "../../../shared/chart-space/chartSpaceFixture";
import {
  createChartSpace,
  dateToViewportX,
} from "../../../shared/chart-space/model/chartDateScale";
import { layoutMilestoneBand } from "./milestoneBandLayout";
import type { Milestone } from "../../../core/schedule/types";
import {
  milestoneDateChipSize,
  resolveMilestoneDateChipDrag,
  resolveMilestoneDateChipHover,
} from "./milestoneDateChip";
import { milestoneDragDeltaDays } from "./milestoneDragDeltaDays";

const MS_A = "00000000-0000-4000-8000-0000000000a1";
const MS_B = "00000000-0000-4000-8000-0000000000b1";
const MS_C = "00000000-0000-4000-8000-0000000000c1";
const MS_D = "00000000-0000-4000-8000-0000000000d1";
const GRP = "e1000001-0000-4000-8000-000000000001";
const GRP_B = "e1000001-0000-4000-8000-000000000002";

function milestone(
  overrides: Partial<Milestone> & Pick<Milestone, "id" | "name" | "date">,
): Milestone {
  return {
    confidence: "committed",
    groupId: overrides.groupId ?? GRP,
    ...overrides,
  };
}

const milestoneLaneHeight = 22;
const milestoneDiamondSize = 12;
const milestoneFontSize = 11;

function twoGroupBandLayout() {
  return layoutMilestoneBand(
    [
      { id: GRP, name: "G1" },
      { id: GRP_B, name: "G2" },
    ],
    [
      milestone({ id: MS_A, name: "A", date: "2026-04-01", groupId: GRP }),
      milestone({ id: MS_B, name: "B", date: "2026-04-02", groupId: GRP }),
      milestone({
        id: MS_C,
        name: "C",
        date: "2026-06-01",
        groupId: GRP_B,
      }),
      milestone({
        id: MS_D,
        name: "D",
        date: "2026-06-02",
        groupId: GRP_B,
      }),
    ],
    new Set([GRP, GRP_B]),
    8,
    milestoneFontSize,
    milestoneDiamondSize,
    milestoneLaneHeight,
    "screen",
  );
}

function firstGroupLaterLaneBandLayout() {
  return layoutMilestoneBand(
    [{ id: GRP, name: "G1" }],
    [
      milestone({ id: MS_A, name: "A", date: "2026-04-01" }),
      milestone({ id: MS_B, name: "B", date: "2026-04-02" }),
    ],
    new Set([GRP]),
    8,
    milestoneFontSize,
    milestoneDiamondSize,
    milestoneLaneHeight,
    "screen",
  );
}

describe("resolveMilestoneDateChipHover", () => {
  // feature: VIEW-04, TC-VIEW-04d
  it("shows date chip for short, empty, and truncated names", () => {
    const shortBand = layoutMilestoneBand(
      [{ id: GRP, name: "G1" }],
      [milestone({ id: MS_A, name: "短", date: "2026-04-03" })],
      new Set([GRP]),
      fixture.pxPerDay,
      milestoneFontSize,
      milestoneDiamondSize,
      milestoneLaneHeight,
      "screen",
    );
    const emptyBand = layoutMilestoneBand(
      [{ id: GRP, name: "G1" }],
      [milestone({ id: MS_B, name: "", date: "2026-05-15" })],
      new Set([GRP]),
      fixture.pxPerDay,
      milestoneFontSize,
      milestoneDiamondSize,
      milestoneLaneHeight,
      "screen",
    );
    const truncatedBand = layoutMilestoneBand(
      [{ id: GRP, name: "G1" }],
      [
        milestone({
          id: MS_C,
          name: "あ".repeat(30),
          date: "2026-07-20",
        }),
      ],
      new Set([GRP]),
      40,
      milestoneFontSize,
      milestoneDiamondSize,
      milestoneLaneHeight,
      "screen",
    );
    const space = createChartSpace({
      origin: fixture.origin,
      pxPerDay: fixture.pxPerDay,
      scrollX: fixture.scrollX,
    });

    const shortResolved = resolveMilestoneDateChipHover(
      MS_A,
      shortBand,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    expect(shortResolved).not.toBeNull();
    expect(shortResolved!.text).toBe("4/3");

    const emptyResolved = resolveMilestoneDateChipHover(
      MS_B,
      emptyBand,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    expect(emptyResolved).not.toBeNull();
    expect(emptyResolved!.text).toBe("5/15");

    const truncResolved = resolveMilestoneDateChipHover(
      MS_C,
      truncatedBand,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    expect(truncResolved).not.toBeNull();
    expect(truncResolved!.text).toBe("7/20");
  });

  // feature: VIEW-04, EDIT-07
  it("anchors y to diamond top for first and later groups and lanes", () => {
    const band = twoGroupBandLayout();
    const firstOffset = band.blocks[0]!.offsetY;
    const secondOffset = band.blocks[1]!.offsetY;
    expect(firstOffset).not.toBe(secondOffset);

    const space = createChartSpace({
      origin: parseDate("2020-01-01"),
      pxPerDay: 8,
      scrollX: 0,
    });

    const firstLane0 = resolveMilestoneDateChipHover(
      MS_A,
      band,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    const firstLaterLane = resolveMilestoneDateChipHover(
      MS_B,
      band,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    const secondLane0 = resolveMilestoneDateChipHover(
      MS_C,
      band,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    const secondLaterLane = resolveMilestoneDateChipHover(
      MS_D,
      band,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );

    expect(firstLane0!.anchorY).toBe(5);
    expect(firstLaterLane!.anchorY).toBe(27);
    expect(secondLane0!.anchorY).toBe(49);
    expect(secondLaterLane!.anchorY).toBe(71);
    expect(firstLane0!.anchorY).not.toBe(firstLaterLane!.anchorY);
    expect(secondLane0!.anchorY).not.toBe(firstLane0!.anchorY);
  });

  // feature: VIEW-04
  it("uses viewport x after scroll, not content x", () => {
    const band = firstGroupLaterLaneBandLayout();
    const space = createChartSpace({
      origin: fixture.origin,
      pxPerDay: fixture.pxPerDay,
      scrollX: fixture.scrollX,
    });
    const date = parseDate("2026-04-01");
    const resolved = resolveMilestoneDateChipHover(
      MS_A,
      band,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    expect(resolved!.anchorX).toBe(space.dateToViewportX(date));
    expect(resolved!.anchorX).toBe(
      dateToViewportX(fixture.origin, date, fixture.pxPerDay, fixture.scrollX),
    );
    expect(resolved!.anchorX).not.toBe(space.dateToContentX(date));
  });

  // feature: VIEW-04
  it("returns null when the milestone is not on the visible band layout", () => {
    const band = firstGroupLaterLaneBandLayout();
    const space = createChartSpace({
      origin: fixture.origin,
      pxPerDay: fixture.pxPerDay,
      scrollX: 0,
    });
    const onBand = resolveMilestoneDateChipHover(
      MS_A,
      band,
      milestoneLaneHeight,
      milestoneDiamondSize,
      space.dateToViewportX,
    );
    expect(onBand).not.toBeNull();
    expect(
      resolveMilestoneDateChipHover(
        "00000000-0000-4000-8000-000000009999",
        band,
        milestoneLaneHeight,
        milestoneDiamondSize,
        space.dateToViewportX,
      ),
    ).toBeNull();
  });
});

describe("resolveMilestoneDateChipDrag", () => {
  // feature: EDIT-07, TC-EDIT-07i
  it("shows commit-preview date for half-day drags at pxPerDay 17 and 40 with uiScale 1 and 2", () => {
    const origin = new Date(Date.UTC(2026, 0, 1));
    const scrollX = 101;
    const originalDateIso = isoDate(addDays(origin, 10));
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
          { label: "negative move", deltaPx: -9, expectedDays: -1 },
        ],
      },
      {
        pxPerDay: 40,
        deltas: [
          { label: "half exact +", deltaPx: 20, expectedDays: 1 },
          { label: "half before +", deltaPx: 19, expectedDays: 0 },
          { label: "half after +", deltaPx: 21, expectedDays: 1 },
          { label: "negative move", deltaPx: -21, expectedDays: -1 },
        ],
      },
    ];

    const band = layoutMilestoneBand(
      [{ id: GRP, name: "G1" }],
      [milestone({ id: MS_A, name: "A", date: originalDateIso })],
      new Set([GRP]),
      17,
      milestoneFontSize,
      milestoneDiamondSize,
      milestoneLaneHeight,
      "screen",
    );

    for (const { pxPerDay, deltas } of pxPerDayCases) {
      const startViewportX = dateToViewportX(
        origin,
        parseDate(originalDateIso),
        pxPerDay,
        scrollX,
      );

      for (const uiScale of [1, 2] as const) {
        const space = createChartSpace({
          origin,
          pxPerDay,
          scrollX,
          uiScale,
        });

        for (const { label, deltaPx, expectedDays } of deltas) {
          const delta = milestoneDragDeltaDays(
            space.viewportXToDate,
            startViewportX,
            startViewportX + deltaPx,
          );
          if (expectedDays === 1) {
            expect(delta, `${label} pxPerDay=${pxPerDay}`).toBe(1);
          } else if (expectedDays === -1) {
            expect(delta, `${label} pxPerDay=${pxPerDay}`).toBe(-1);
          } else {
            expect(delta, `${label} pxPerDay=${pxPerDay}`).toBe(0);
          }
          const committed = fmtShort(
            addDays(parseDate(originalDateIso), expectedDays),
          );
          const resolved = resolveMilestoneDateChipDrag({
            originalDateIso,
            startViewportX,
            currentViewportX: startViewportX + deltaPx,
            viewportXToDate: space.viewportXToDate,
            milestoneId: MS_A,
            milestoneBandLayout: band,
            milestoneLaneHeight,
            milestoneDiamondSize,
          });
          expect(
            resolved!.text,
            `pxPerDay=${pxPerDay} uiScale=${uiScale} ${label}`,
          ).toBe(committed);
          expect(resolved!.anchorY).toBe(5);
        }
      }
    }
  });

  // feature: EDIT-07
  it("anchors drag chip y to diamond top for first and later groups and lanes", () => {
    const band = twoGroupBandLayout();
    const origin = parseDate("2020-01-01");
    const space = createChartSpace({
      origin,
      pxPerDay: 8,
      scrollX: 0,
    });

    const cases: ReadonlyArray<{
      milestoneId: string;
      dateIso: string;
      expectedAnchorY: number;
    }> = [
      { milestoneId: MS_A, dateIso: "2026-04-01", expectedAnchorY: 5 },
      { milestoneId: MS_B, dateIso: "2026-04-02", expectedAnchorY: 27 },
      { milestoneId: MS_C, dateIso: "2026-06-01", expectedAnchorY: 49 },
      { milestoneId: MS_D, dateIso: "2026-06-02", expectedAnchorY: 71 },
    ];

    for (const { milestoneId, dateIso, expectedAnchorY } of cases) {
      const startViewportX = space.dateToViewportX(parseDate(dateIso));
      const currentViewportX = startViewportX + 37;
      const resolved = resolveMilestoneDateChipDrag({
        originalDateIso: dateIso,
        startViewportX,
        currentViewportX,
        viewportXToDate: space.viewportXToDate,
        milestoneId,
        milestoneBandLayout: band,
        milestoneLaneHeight,
        milestoneDiamondSize,
      });
      expect(resolved!.anchorY).toBe(expectedAnchorY);
    }
  });

  // feature: EDIT-07
  it("anchors drag chip x to current viewport x, not the original date x", () => {
    const origin = fixture.origin;
    const dateIso = "2026-04-03";
    const band = layoutMilestoneBand(
      [{ id: GRP, name: "G1" }],
      [milestone({ id: MS_A, name: "A", date: dateIso })],
      new Set([GRP]),
      fixture.pxPerDay,
      milestoneFontSize,
      milestoneDiamondSize,
      milestoneLaneHeight,
      "screen",
    );
    const space = createChartSpace({
      origin,
      pxPerDay: fixture.pxPerDay,
      scrollX: fixture.scrollX,
    });
    const startViewportX = space.dateToViewportX(parseDate(dateIso));
    const currentViewportX = startViewportX + 37;
    const resolved = resolveMilestoneDateChipDrag({
      originalDateIso: dateIso,
      startViewportX,
      currentViewportX,
      viewportXToDate: space.viewportXToDate,
      milestoneId: MS_A,
      milestoneBandLayout: band,
      milestoneLaneHeight,
      milestoneDiamondSize,
    });
    expect(resolved!.anchorX).toBe(currentViewportX);
    expect(resolved!.anchorX).not.toBe(startViewportX);
  });
});

describe("milestoneDateChipSize", () => {
  // feature: EDIT-07
  it("matches dragDateChipSize for already-scaled typography inputs", () => {
    const text = "12/31";
    const fontSize = 13;
    const padX = 5;
    const padY = 3;
    expect(milestoneDateChipSize(text, fontSize, padX, padY)).toEqual(
      dragDateChipSize(text, fontSize, padX, padY),
    );
  });
});