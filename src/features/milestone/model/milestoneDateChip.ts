// 責務: マイルストン帯のホバー・ドラッグ中の日付チップの文言と配置を計算する。

import {
  addDays,
  fmtShort,
  isoDate,
  parseDate,
} from "../../../model/dates";
import {
  dragDateChipSize,
  dragDateRectsClear,
  dragMoveDeltaDays,
  type Rect,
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

function chipRect(
  leftPx: number,
  topPx: number,
  widthPx: number,
  heightPx: number,
): Rect {
  return { x: leftPx, y: topPx, width: widthPx, height: heightPx };
}

function verticalCenterTop(
  refTopPx: number,
  refHeightPx: number,
  chipHeightPx: number,
): number {
  return refTopPx + (refHeightPx - chipHeightPx) / 2;
}

function nameOrDiamondRef(input: {
  nameWidthPx: number;
  nameTopPx: number;
  nameHeightPx: number;
  diamondY: number;
  diamondSize: number;
}): { topPx: number; heightPx: number } {
  if (input.nameWidthPx > 0) {
    return { topPx: input.nameTopPx, heightPx: input.nameHeightPx };
  }
  return {
    topPx: input.diamondY - input.diamondSize / 2,
    heightPx: input.diamondSize,
  };
}

function chipRightOfNameLeft(input: {
  gap: number;
  nameWidthPx: number;
  nameLeftPx: number;
  diamondX: number;
  diamondSize: number;
}): number {
  if (input.nameWidthPx > 0) {
    return input.nameLeftPx + input.nameWidthPx + input.gap;
  }
  return input.diamondX + input.diamondSize / 2 + input.gap;
}

function overlapsFullNameBlock(
  chip: Rect,
  fullNameBlock: { leftPx: number; topPx: number; widthPx: number; heightPx: number },
  gap: number,
): boolean {
  const blockRect = chipRect(
    fullNameBlock.leftPx,
    fullNameBlock.topPx,
    fullNameBlock.widthPx,
    fullNameBlock.heightPx,
  );
  return !dragDateRectsClear(chip, blockRect, gap);
}

function fitsChartHorizontally(
  leftPx: number,
  widthPx: number,
  chartWidth: number,
): boolean {
  return leftPx >= 0 && leftPx + widthPx <= chartWidth;
}

function hoverAvoidRects(input: {
  diamondX: number;
  diamondY: number;
  diamondSize: number;
  nameLeftPx: number;
  nameWidthPx: number;
  nameTopPx: number;
  nameHeightPx: number;
}): Rect[] {
  const rects: Rect[] = [
    chipRect(
      input.diamondX - input.diamondSize / 2,
      input.diamondY - input.diamondSize / 2,
      input.diamondSize,
      input.diamondSize,
    ),
  ];
  if (input.nameWidthPx > 0) {
    rects.push(
      chipRect(
        input.nameLeftPx,
        input.nameTopPx,
        input.nameWidthPx,
        input.nameHeightPx,
      ),
    );
  }
  return rects;
}

function chipClearsRects(chip: Rect, rects: readonly Rect[], gap: number): boolean {
  for (const rect of rects) {
    if (!dragDateRectsClear(chip, rect, gap)) {
      return false;
    }
  }
  return true;
}

function horizontalPreferBaseThenClamp(
  baseLeft: number,
  widthPx: number,
  chartWidth: number,
): number {
  if (fitsChartHorizontally(baseLeft, widthPx, chartWidth)) {
    return baseLeft;
  }
  return clampChipLeft(baseLeft, widthPx, chartWidth);
}

function tryShortNameHoverCandidate(
  candidate: { leftPx: number; topPx: number },
  widthPx: number,
  heightPx: number,
  chartWidth: number,
  avoidRects: readonly Rect[],
  gap: number,
  options?: { clampHorizontal?: boolean; baseLeft?: number },
): { leftPx: number; topPx: number } | null {
  if (candidate.topPx < 0) {
    return null;
  }
  const leftPx =
    options?.clampHorizontal === true
      ? horizontalPreferBaseThenClamp(
          options.baseLeft ?? candidate.leftPx,
          widthPx,
          chartWidth,
        )
      : candidate.leftPx;
  if (!fitsChartHorizontally(leftPx, widthPx, chartWidth)) {
    return null;
  }
  const chip = chipRect(leftPx, candidate.topPx, widthPx, heightPx);
  if (!chipClearsRects(chip, avoidRects, gap)) {
    return null;
  }
  return { leftPx, topPx: candidate.topPx };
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
  const { width: widthPx, height: heightPx } = dragDateChipSize(
    input.dateText,
    input.fontSize,
    input.padX,
    input.padY,
  );
  const ref = nameOrDiamondRef(input);
  const centerTopPx = verticalCenterTop(ref.topPx, ref.heightPx, heightPx);
  const baseLeft = chipRightOfNameLeft(input);

  if (!input.truncated || input.fullNameBlock == null) {
    const avoidRects = hoverAvoidRects(input);
    const diamondHalf = input.diamondSize / 2;
    const shortCandidates: Array<{
      leftPx: number;
      topPx: number;
      clampHorizontal?: boolean;
    }> = [
      { leftPx: baseLeft, topPx: centerTopPx },
      {
        leftPx: input.diamondX - diamondHalf - input.gap - widthPx,
        topPx: centerTopPx,
      },
      {
        leftPx: baseLeft,
        topPx: ref.topPx - input.gap - heightPx,
        clampHorizontal: true,
      },
      {
        leftPx: baseLeft,
        topPx: ref.topPx + ref.heightPx + input.gap,
        clampHorizontal: true,
      },
    ];
    for (const candidate of shortCandidates) {
      const placed = tryShortNameHoverCandidate(
        candidate,
        widthPx,
        heightPx,
        input.chartWidth,
        avoidRects,
        input.gap,
        candidate.clampHorizontal
          ? { clampHorizontal: true, baseLeft }
          : undefined,
      );
      if (placed != null) {
        return {
          ...placed,
          widthPx,
          heightPx,
          text: input.dateText,
        };
      }
    }
    const fallbackLeft = clampChipLeft(baseLeft, widthPx, input.chartWidth);
    return {
      leftPx: fallbackLeft,
      topPx: centerTopPx,
      widthPx,
      heightPx,
      text: input.dateText,
    };
  }

  const block = input.fullNameBlock;

  const truncatedCandidates: Array<{ leftPx: number; topPx: number }> = [
    {
      leftPx: block.leftPx + block.widthPx + input.gap,
      topPx: centerTopPx,
    },
    {
      leftPx: baseLeft,
      topPx: block.topPx - input.gap - heightPx,
    },
    {
      leftPx: block.leftPx - input.gap - widthPx,
      topPx: centerTopPx,
    },
    {
      leftPx: baseLeft,
      topPx: block.topPx + block.heightPx + input.gap,
    },
  ];

  for (const candidate of truncatedCandidates) {
    if (candidate.topPx < 0) continue;
    const leftPx = clampChipLeft(candidate.leftPx, widthPx, input.chartWidth);
    const chip = chipRect(leftPx, candidate.topPx, widthPx, heightPx);
    if (!overlapsFullNameBlock(chip, block, input.gap)) {
      return {
        leftPx,
        topPx: candidate.topPx,
        widthPx,
        heightPx,
        text: input.dateText,
      };
    }
  }

  const below = truncatedCandidates[3]!;
  return {
    leftPx: clampChipLeft(below.leftPx, widthPx, input.chartWidth),
    topPx: below.topPx,
    widthPx,
    heightPx,
    text: input.dateText,
  };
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
  const { width: widthPx, height: heightPx } = dragDateChipSize(
    input.dateText,
    input.fontSize,
    input.padX,
    input.padY,
  );
  const diamondTop = input.diamondY - input.diamondSize / 2;
  const diamondBottom = input.diamondY + input.diamondSize / 2;
  let topPx = diamondTop - input.gap - heightPx;
  if (topPx < 0) {
    topPx = diamondBottom + input.gap;
  }
  const rawLeft = input.diamondX - widthPx / 2;
  const leftPx = clampChipLeft(rawLeft, widthPx, input.chartWidth);
  return { leftPx, topPx, widthPx, heightPx, text: input.dateText };
}