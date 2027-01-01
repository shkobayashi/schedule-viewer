// 責務: マイルストン帯の日付チップの文言と、アンカー位置（帯 Stage・viewport x）を純粋に解決する。

import { dragDateChipSize } from "../../../shared/chart-space/model/dragDateChipSize";
import { fmtShort, parseDate } from "../../../shared/date/dates";
import type { ScheduleId } from "../../../core/schedule/types";
import { addDays } from "../../../shared/date/utcDays";
import type { MilestoneBandLayout } from "./milestoneBandLayout";
import {
  milestoneDiamondTopY,
  milestoneGroupLocalYFromLane,
  milestoneGroupLocalYToBandStageY,
  type MilestoneBandStageY,
} from "./milestoneBandY";
import { milestoneDragDeltaDays } from "./milestoneDragDeltaDays";

export type ResolvedMilestoneDateChip = {
  text: string;
  anchorX: number;
  anchorY: MilestoneBandStageY;
};

function milestoneDiamondCenterBandStageY(
  milestoneId: ScheduleId,
  milestoneBandLayout: MilestoneBandLayout,
  milestoneLaneHeight: number,
): MilestoneBandStageY | null {
  for (const block of milestoneBandLayout.blocks) {
    const milestone = block.milestones.find((item) => item.id === milestoneId);
    if (!milestone) continue;
    const lane = block.lanes.get(milestone.id) ?? 0;
    return milestoneGroupLocalYToBandStageY(
      milestoneGroupLocalYFromLane(lane, milestoneLaneHeight),
      block.offsetY,
    );
  }
  return null;
}

/** ホバー中マイルストンの保存日付チップ。名前の長さに関係なく表示する。 */
export function resolveMilestoneDateChipHover(
  milestoneHoverId: ScheduleId,
  milestoneBandLayout: MilestoneBandLayout,
  milestoneLaneHeight: number,
  milestoneDiamondSize: number,
  dateToViewportX: (d: Date) => number,
): ResolvedMilestoneDateChip | null {
  for (const block of milestoneBandLayout.blocks) {
    const milestone = block.milestones.find(
      (item) => item.id === milestoneHoverId,
    );
    if (!milestone) continue;
    const lane = block.lanes.get(milestone.id) ?? 0;
    const centerY = milestoneGroupLocalYToBandStageY(
      milestoneGroupLocalYFromLane(lane, milestoneLaneHeight),
      block.offsetY,
    );
    const anchorX = dateToViewportX(parseDate(milestone.date));
    return {
      text: fmtShort(parseDate(milestone.date)),
      anchorX,
      anchorY: milestoneDiamondTopY(centerY, milestoneDiamondSize),
    };
  }
  return null;
}

/** 日付ドラッグ中の確定プレビュー日付チップ。横位置は現在の viewport x、縦はひし形上端で固定。 */
export function resolveMilestoneDateChipDrag(input: {
  originalDateIso: string;
  startViewportX: number;
  currentViewportX: number;
  viewportXToDate: (viewportX: number) => Date;
  milestoneId: ScheduleId;
  milestoneBandLayout: MilestoneBandLayout;
  milestoneLaneHeight: number;
  milestoneDiamondSize: number;
}): ResolvedMilestoneDateChip | null {
  const centerY = milestoneDiamondCenterBandStageY(
    input.milestoneId,
    input.milestoneBandLayout,
    input.milestoneLaneHeight,
  );
  if (centerY === null) return null;
  const delta = milestoneDragDeltaDays(
    input.viewportXToDate,
    input.startViewportX,
    input.currentViewportX,
  );
  const previewDate = addDays(parseDate(input.originalDateIso), delta);
  return {
    text: fmtShort(previewDate),
    anchorX: input.currentViewportX,
    anchorY: milestoneDiamondTopY(centerY, input.milestoneDiamondSize),
  };
}

/** 日付チップの矩形サイズ（呼び出し側が uiScale 済みの typography を渡す）。 */
export function milestoneDateChipSize(
  text: string,
  fontSize: number,
  padX: number,
  padY: number,
): { width: number; height: number } {
  return dragDateChipSize(text, fontSize, padX, padY);
}