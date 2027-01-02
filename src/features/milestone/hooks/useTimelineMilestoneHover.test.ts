// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fmtShort } from "../../../shared/date/dates";
import { isoDate } from "../../../shared/date/utcDays";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import * as fixture from "../../../shared/chart-space/chartSpaceFixture";
import { layoutMilestoneBand } from "../model/milestoneBandLayout";
import type { Milestone } from "../../../core/schedule/types";
import { useTimelineMilestoneHover } from "./useTimelineMilestoneHover";

const MS_SHORT = "00000000-0000-4000-8000-0000000000b1";
const MS_LONG = "00000000-0000-4000-8000-0000000000b2";
const GRP = "e1000001-0000-4000-8000-000000000001";

function milestone(
  overrides: Partial<Milestone> & Pick<Milestone, "id" | "name" | "date">,
): Milestone {
  return {
    confidence: "committed",
    groupId: GRP,
    ...overrides,
  };
}

function bandInput() {
  const milestoneFontSize = 11;
  const milestoneLaneHeight = 26;
  const milestoneDiamondSize = 11;
  const bandLayout = layoutMilestoneBand(
    [{ id: GRP, name: "G" }],
    [
      milestone({ id: MS_SHORT, name: "短い", date: isoDate(fixture.date) }),
      milestone({
        id: MS_LONG,
        name: "あ".repeat(30),
        date: isoDate(fixture.date),
      }),
    ],
    new Set([GRP]),
    400,
    milestoneFontSize,
    milestoneFontSize,
    milestoneLaneHeight,
    "screen",
  );
  const space = createChartSpace({
    origin: fixture.origin,
    pxPerDay: fixture.pxPerDay,
    scrollX: fixture.scrollX,
  });
  return {
    milestoneBandLayout: bandLayout,
    milestoneLaneHeight,
    milestoneDiamondSize,
    milestoneFontSize,
    dateToViewportX: space.dateToViewportX,
  };
}

describe("useTimelineMilestoneHover", () => {
  // feature: VIEW-04
  it("keeps date chip for short names while full-name hover stays null", () => {
    const input = bandInput();
    const { result, rerender } = renderHook(() => useTimelineMilestoneHover(input));

    act(() => {
      result.current.onHoverMilestone({ id: MS_SHORT });
    });
    rerender();

    expect(result.current.milestoneHover).toBeNull();
    expect(result.current.milestoneDateChipHover).not.toBeNull();
    expect(result.current.milestoneDateChipHover!.text).toBe(
      fmtShort(fixture.date),
    );
  });

  // feature: VIEW-04
  it("keeps the full-name overlay when the band display label is empty", () => {
    const milestoneFontSize = 22;
    const milestoneLaneHeight = 52;
    const milestoneDiamondSize = 22;
    const fullName = "要件確定";
    const bandLayout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [
        milestone({ id: MS_SHORT, name: fullName, date: "2026-10-02" }),
        milestone({
          id: MS_LONG,
          name: "設計レビュー完了",
          date: "2026-10-03",
        }),
      ],
      new Set([GRP]),
      40,
      milestoneFontSize,
      milestoneDiamondSize,
      milestoneLaneHeight,
      "screen",
    );
    expect(bandLayout.displayLabels.get(MS_SHORT)).toBe("");
    const input = {
      milestoneBandLayout: bandLayout,
      milestoneLaneHeight,
      milestoneDiamondSize,
      milestoneFontSize,
      dateToViewportX: () => 40,
    };
    const { result, rerender } = renderHook(() => useTimelineMilestoneHover(input));

    act(() => {
      result.current.onHoverMilestone({ id: MS_SHORT });
    });
    rerender();

    expect(result.current.milestoneHover).not.toBeNull();
    expect(result.current.milestoneHover!.fullName).toBe(fullName);
    expect(result.current.milestoneDateChipHover).not.toBeNull();
  });

  // feature: VIEW-04
  it("clears hover id when the milestone leaves the band layout", () => {
    const input = bandInput();
    const { result, rerender } = renderHook(
      (props) => useTimelineMilestoneHover(props),
      { initialProps: input },
    );

    act(() => {
      result.current.onHoverMilestone({ id: MS_LONG });
    });
    rerender(input);

    expect(result.current.milestoneHover).not.toBeNull();
    expect(result.current.milestoneDateChipHover).not.toBeNull();

    const hiddenLayout = layoutMilestoneBand(
      [{ id: GRP, name: "G" }],
      [milestone({ id: MS_SHORT, name: "短い", date: isoDate(fixture.date) })],
      new Set([GRP]),
      400,
      input.milestoneFontSize,
      input.milestoneFontSize,
      input.milestoneLaneHeight,
      "screen",
    );

    rerender({
      ...input,
      milestoneBandLayout: hiddenLayout,
    });

    expect(result.current.milestoneHover).toBeNull();
    expect(result.current.milestoneDateChipHover).toBeNull();
  });
});