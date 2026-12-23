import { fmtShort, isoDate, parseDate } from "./dates";
import { dragDateChipSize } from "./dragDates";
import { monthHeaderLabelWidth } from "./monthHeader";
import {
  MILESTONE_LABEL_GAP,
  type MilestoneBandLayout,
} from "./milestones";
import type { ScheduleId } from "./types";

export type MilestoneHoverState = {
  id: ScheduleId;
};

const LINE_HEIGHT_FACTOR = 1.25;

/** 帯ラベルの上に載せる日付チップと名前のあいだの余白。 */
const MILESTONE_DATE_CHIP_GAP = 4;

export type MilestoneHoverLabelLayout = {
  lines: string[];
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
};

export type MilestoneDateChipLayout = {
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
};

type ChipRect = MilestoneDateChipLayout;

function charWidth(ch: string, fontSize: number): number {
  return ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.62;
}

function wrapLine(
  text: string,
  maxWidth: number,
  fontSize: number,
): string[] {
  if (maxWidth <= 0) return [];
  const lines: string[] = [];
  let current = "";
  let currentWidth = 0;
  for (const ch of text) {
    const chW = charWidth(ch, fontSize);
    if (current.length > 0 && currentWidth + chW > maxWidth) {
      lines.push(current);
      current = ch;
      currentWidth = chW;
    } else {
      current += ch;
      currentWidth += chW;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function truncateLastLine(
  line: string,
  maxWidth: number,
  fontSize: number,
): string {
  const ellipsis = "…";
  const ellipsisWidth = monthHeaderLabelWidth(ellipsis, fontSize);
  let width = 0;
  let out = "";
  for (const ch of line) {
    const chW = charWidth(ch, fontSize);
    if (width + chW + ellipsisWidth > maxWidth) break;
    out += ch;
    width += chW;
  }
  return out.length > 0 ? `${out}${ellipsis}` : ellipsis;
}

function rectsOverlap(a: ChipRect, b: ChipRect): boolean {
  return (
    a.leftPx < b.leftPx + b.widthPx &&
    a.leftPx + a.widthPx > b.leftPx &&
    a.topPx < b.topPx + b.heightPx &&
    a.topPx + a.heightPx > b.topPx
  );
}

function clampChipLeft(
  leftPx: number,
  widthPx: number,
  chartWidth: number,
): number {
  if (chartWidth >= widthPx) {
    return Math.max(0, Math.min(leftPx, chartWidth - widthPx));
  }
  return 0;
}

export type ResolvedMilestoneHover = {
  id: ScheduleId;
  fullName: string;
  dateIso: string;
  dateLabel: string;
  showFullName: boolean;
  labelX: number;
  labelTopY: number;
};

/** ホバー中のマイルストンを、現在のスクロール位置で帯上に置く。 */
export function resolveMilestoneHover(
  milestoneHoverId: ScheduleId,
  milestoneBandLayout: MilestoneBandLayout,
  milestoneLaneHeight: number,
  milestoneDiamondSize: number,
  milestoneFontSize: number,
  dateToX: (d: Date) => number,
): ResolvedMilestoneHover | null {
  for (const block of milestoneBandLayout.blocks) {
    const milestone = block.milestones.find(
      (item) => item.id === milestoneHoverId,
    );
    if (!milestone) continue;
    const displayName =
      milestoneBandLayout.displayLabels.get(milestone.id) ?? milestone.name;
    const lane = block.lanes.get(milestone.id) ?? 0;
    const y =
      block.offsetY + lane * milestoneLaneHeight + milestoneLaneHeight / 2;
    const x = dateToX(parseDate(milestone.date));
    const radius = milestoneDiamondSize / 2;
    const parsedDate = parseDate(milestone.date);
    return {
      id: milestone.id,
      fullName: milestone.name,
      dateIso: isoDate(parsedDate),
      dateLabel: fmtShort(parsedDate),
      showFullName: displayName !== milestone.name,
      labelX: x + radius + MILESTONE_LABEL_GAP,
      labelTopY: y - milestoneFontSize / 2,
    };
  }
  return null;
}

/** 帯ホバー／ドラッグ用の日付チップ位置。 */
export function layoutMilestoneDateChip(input: {
  dateLabel: string;
  fontSize: number;
  padX: number;
  padY: number;
  anchorX: number;
  anchorTopY: number;
  chartWidth: number;
  avoid?: ChipRect;
}): MilestoneDateChipLayout {
  const { width: widthPx, height: heightPx } = dragDateChipSize(
    input.dateLabel,
    input.fontSize,
    input.padX,
    input.padY,
  );

  const firstTopPx = input.anchorTopY - heightPx - MILESTONE_DATE_CHIP_GAP;

  const chipAt = (left: number, top: number): MilestoneDateChipLayout => ({
    leftPx: clampChipLeft(left, widthPx, input.chartWidth),
    topPx: top,
    widthPx,
    heightPx,
  });

  const avoid = input.avoid;
  if (!avoid) {
    return chipAt(input.anchorX, firstTopPx);
  }

  const aboveAvoidTop = avoid.topPx - heightPx - MILESTONE_DATE_CHIP_GAP;
  const rightOfAvoid = avoid.leftPx + avoid.widthPx;
  const leftOfAvoid = avoid.leftPx - widthPx;

  const tryReturn = (left: number, top: number): MilestoneDateChipLayout | null => {
    const chip = chipAt(left, top);
    return rectsOverlap(chip, avoid) ? null : chip;
  };

  const ordered: Array<{ left: number; top: number; ok: boolean }> = [
    { left: input.anchorX, top: firstTopPx, ok: true },
    { left: rightOfAvoid, top: firstTopPx, ok: rightOfAvoid + widthPx <= input.chartWidth },
    { left: input.anchorX, top: aboveAvoidTop, ok: true },
    {
      left: rightOfAvoid,
      top: aboveAvoidTop,
      ok: rightOfAvoid + widthPx <= input.chartWidth,
    },
    { left: leftOfAvoid, top: firstTopPx, ok: leftOfAvoid >= 0 },
    { left: leftOfAvoid, top: aboveAvoidTop, ok: leftOfAvoid >= 0 },
  ];

  for (const { left, top, ok } of ordered) {
    if (!ok) continue;
    const chip = tryReturn(left, top);
    if (chip) return chip;
  }

  const fallback = chipAt(input.anchorX, aboveAvoidTop);
  if (!rectsOverlap(fallback, avoid)) {
    return fallback;
  }
  return chipAt(input.anchorX, firstTopPx);
}

/** 帯の上に重ねる全文ラベルの行と位置。 */
export function layoutMilestoneHoverLabel(input: {
  fullName: string;
  fontSize: number;
  anchorX: number;
  labelTopY: number;
  chartWidth: number;
  maxHeightPx: number;
}): MilestoneHoverLabelLayout {
  const lineHeight = input.fontSize * LINE_HEIGHT_FACTOR;
  const fullWidth = monthHeaderLabelWidth(input.fullName, input.fontSize);
  const blockWidth = Math.min(fullWidth, input.chartWidth);
  let left = input.anchorX;
  if (left + blockWidth > input.chartWidth) {
    left = Math.max(0, input.chartWidth - blockWidth);
  }
  const wrapWidth = Math.max(1, Math.min(blockWidth, input.chartWidth - left));

  let lines = wrapLine(input.fullName, wrapWidth, input.fontSize);
  const maxLines = Math.max(1, Math.floor(input.maxHeightPx / lineHeight));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = truncateLastLine(
      lines[maxLines - 1]!,
      wrapWidth,
      input.fontSize,
    );
  }

  const heightPx = lines.length * lineHeight;

  return {
    lines,
    leftPx: left,
    topPx: input.labelTopY,
    widthPx: wrapWidth,
    heightPx,
  };
}