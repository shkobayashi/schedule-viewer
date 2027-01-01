// 責務: マイルストン名が右端を越えるときに足す日数を返す。
import {
  chartDaysToPx,
  chartPxToDays,
  dateToContentX,
} from "../../../shared/chart-space/model/chartDateScale";
import { addUtcMonths, parseDate, utcMonthStart } from "../../../shared/date/dates";
import { addDays } from "../../../shared/date/utcDays";
import { formatYearMonth, monthHeaderLabelWidth } from "../../../shared/chart-space/model/monthHeader";
import {
  layoutMilestoneBand,
  MILESTONE_LABEL_GAP,
  type MilestoneLayoutMode,
} from "./milestoneBandLayout";
import type { GridTier } from "../../../core/schedule/timeline";
import type {
  Milestone,
  MilestoneGroup,
  ScheduleId,
} from "../../../core/schedule/types";

const MONTH_LABEL_OFFSET_X = 6;
const MAX_PADDING_ITERATIONS = 24;

export type TimelineRightPaddingInput = {
  timelineStart: Date;
  baseTotalDays: number;
  pxPerDay: number;
  tier: GridTier;
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  visibleGroupIds: ReadonlySet<ScheduleId>;
  hiddenMilestoneIds?: ReadonlySet<ScheduleId>;
  milestoneFontSize: number;
  milestoneDiamondSize: number;
  monthHeaderFontSize: number;
  mode: MilestoneLayoutMode;
};

function milestoneNameWidthPx(name: string, fontSize: number): number {
  return monthHeaderLabelWidth(name, fontSize);
}

function neededContentRightPx(input: TimelineRightPaddingInput): number {
  const pxPerDay = Math.max(input.pxPerDay, 0.5);
  const baseContentWidth = chartDaysToPx(input.baseTotalDays, pxPerDay);
  let neededRight = baseContentWidth;

  const band = layoutMilestoneBand(
    input.milestoneGroups,
    input.milestones,
    input.visibleGroupIds,
    input.pxPerDay,
    input.milestoneFontSize,
    input.milestoneDiamondSize,
    26,
    input.mode,
    input.hiddenMilestoneIds ?? new Set(),
  );

  for (const block of band.blocks) {
    for (const milestone of block.milestones) {
      const displayName =
        band.displayLabels.get(milestone.id) ?? milestone.name;
      const right =
        dateToContentX(
          input.timelineStart,
          parseDate(milestone.date),
          pxPerDay,
        ) +
        input.milestoneDiamondSize / 2 +
        MILESTONE_LABEL_GAP +
        milestoneNameWidthPx(displayName, input.milestoneFontSize);
      if (right > neededRight) neededRight = right;
    }
  }

  if (input.tier === "month") {
    const timelineEnd = addDays(input.timelineStart, input.baseTotalDays);
    let d = utcMonthStart(input.timelineStart);
    while (d < timelineEnd) {
      const x =
        dateToContentX(input.timelineStart, d, pxPerDay) + MONTH_LABEL_OFFSET_X;
      const w = monthHeaderLabelWidth(
        formatYearMonth(d),
        input.monthHeaderFontSize,
      );
      const right = x + w;
      if (right > neededRight) neededRight = right;
      d = addUtcMonths(d, 1);
    }
  }

  return neededRight;
}

/** 基準の右余白（7日）より右へ、ラベルが収まるまで足す日数。 */
export function extraTimelineDaysForRightEdge(
  input: TimelineRightPaddingInput,
): number {
  const pxPerDay = Math.max(input.pxPerDay, 0.5);
  let extraDays = 0;

  for (let iter = 0; iter < MAX_PADDING_ITERATIONS; iter += 1) {
    const totalDays = input.baseTotalDays + extraDays;
    const contentWidth = chartDaysToPx(totalDays, pxPerDay);
    const neededRight = neededContentRightPx({
      ...input,
      baseTotalDays: totalDays,
    });
    const deficit = neededRight - contentWidth;
    if (deficit <= 0) break;
    const add = Math.ceil(chartPxToDays(deficit, pxPerDay));
    if (add <= 0) break;
    extraDays += add;
  }

  return extraDays;
}
