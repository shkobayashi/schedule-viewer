// 責務: マイルストン帯のホバー・ドラッグ中の日付チップの文言と配置を計算する。

import {
  addDays,
  fmtShort,
  isoDate,
  parseDate,
} from "../../../model/dates";
import {
  dragDateChipSize,
  dragMoveDeltaDays,
} from "../../../model/dragDates";

export function formatMilestoneDateChip(iso: string): string {
  return fmtShort(parseDate(iso));
}

export function milestoneDragPreviewIsoDate(
  originIsoDate: string,
  originX: number,
  nextX: number,
  pxPerDay: number,
): string {
  const deltaDays = dragMoveDeltaDays(originX, nextX, pxPerDay);
  return isoDate(addDays(parseDate(originIsoDate), deltaDays));
}

export function milestoneDragChipShouldShow(deltaPx: number): boolean {
  return deltaPx !== 0;
}

function clampChipLeft(
  leftPx: number,
  widthPx: number,
  chartWidth: number,
): number {
  if (chartWidth <= widthPx) return 0;
  return Math.min(Math.max(0, leftPx), chartWidth - widthPx);
}

function layoutMilestoneDateChip(input: {
  dateText: string;
  fontSize: number;
  padX: number;
  padY: number;
  gap: number;
  chartWidth: number;
  diamondX: number;
  diamondY: number;
  diamondSize: number;
}): {
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
  text: string;
} {
  const { width: widthPx, height: heightPx } = dragDateChipSize(
    input.dateText,
    input.fontSize,
    input.padX,
    input.padY,
  );
  const rawLeft = input.diamondX - widthPx / 2;
  const leftPx = clampChipLeft(rawLeft, widthPx, input.chartWidth);
  const diamondTop = input.diamondY - input.diamondSize / 2;
  const topPx = diamondTop - input.gap - heightPx;
  return { leftPx, topPx, widthPx, heightPx, text: input.dateText };
}

export function layoutMilestoneHoverDateChip(input: {
  dateText: string;
  fontSize: number;
  padX: number;
  padY: number;
  gap: number;
  chartWidth: number;
  truncated: boolean;
  diamondX: number;
  diamondY: number;
  diamondSize: number;
  nameLeftPx: number;
  nameWidthPx: number;
  nameTopPx: number;
  nameHeightPx: number;
  fullNameBlock: {
    leftPx: number;
    topPx: number;
    widthPx: number;
    heightPx: number;
  } | null;
}): {
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
  text: string;
} {
  return layoutMilestoneDateChip(input);
}

export function layoutMilestoneDragDateChip(input: {
  dateText: string;
  fontSize: number;
  padX: number;
  padY: number;
  gap: number;
  chartWidth: number;
  diamondX: number;
  diamondY: number;
  diamondSize: number;
}): {
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
  text: string;
} {
  return layoutMilestoneDateChip(input);
}