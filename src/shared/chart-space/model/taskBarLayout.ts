// 責務: 日付列とマイルストン菱形の矩形を、チャート座標で求める。

import { parseDate } from "../../date/dates";

export type TaskBarBodyRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function dateColumnRectInHeader(input: {
  dateIso: string;
  dateToX: (d: Date) => number;
  pxPerDay: number;
  headerHeight: number;
}): TaskBarBodyRect {
  const x = input.dateToX(parseDate(input.dateIso));
  return {
    x,
    y: 0,
    width: input.pxPerDay,
    height: input.headerHeight,
  };
}

/** マイルストン帯 Stage 内の Group の x（菱形の中心 x と同じ）。 */
export function milestoneMarkGroupX(
  dateIso: string,
  dateToX: (d: Date) => number,
): number {
  return dateToX(parseDate(dateIso));
}

/** ブロック内レーンの中心 y（Group の y と同じ）。 */
export function milestoneMarkLaneCenterY(
  lane: number,
  laneHeight: number,
): number {
  return lane * laneHeight + laneHeight / 2;
}

export function milestoneBandBlockRectInBand(input: {
  offsetY: number;
  height: number;
  timelineWidth: number;
}): TaskBarBodyRect {
  return {
    x: 0,
    y: input.offsetY,
    width: input.timelineWidth,
    height: input.height,
  };
}

export function milestoneDiamondRectInBand(input: {
  dateIso: string;
  dateToX: (d: Date) => number;
  centerY: number;
  diamondSize: number;
}): TaskBarBodyRect {
  const centerX = milestoneMarkGroupX(input.dateIso, input.dateToX);
  const half = input.diamondSize / 2;
  return {
    x: centerX - half,
    y: input.centerY - half,
    width: input.diamondSize,
    height: input.diamondSize,
  };
}