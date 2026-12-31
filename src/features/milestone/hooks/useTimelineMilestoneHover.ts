// 責務: マイルストン帯のホバー対象を保持し、表示用の解決結果を返す。

import { useCallback, useEffect, useState } from "react";
import {
  resolveMilestoneHover,
  type MilestoneHoverState,
} from "../model/milestoneHoverLabel";
import type { MilestoneBandLayout } from "../model/milestoneBandLayout";
import { resolveMilestoneDateChipHover } from "../model/milestoneDateChip";
import type { ScheduleId } from "../../../core/schedule/types";

function milestoneOnBandLayout(
  milestoneId: ScheduleId,
  milestoneBandLayout: MilestoneBandLayout,
): boolean {
  for (const block of milestoneBandLayout.blocks) {
    if (block.milestones.some((item) => item.id === milestoneId)) {
      return true;
    }
  }
  return false;
}

export function useTimelineMilestoneHover(input: {
  milestoneBandLayout: MilestoneBandLayout;
  milestoneLaneHeight: number;
  milestoneDiamondSize: number;
  milestoneFontSize: number;
  dateToViewportX: (d: Date) => number;
}): {
  milestoneHover: ReturnType<typeof resolveMilestoneHover>;
  milestoneDateChipHover: ReturnType<typeof resolveMilestoneDateChipHover>;
  onHoverMilestone: (hover: MilestoneHoverState | null) => void;
} {
  const [milestoneHoverId, setMilestoneHoverId] =
    useState<ScheduleId | null>(null);

  const milestoneHover =
    milestoneHoverId == null
      ? null
      : resolveMilestoneHover(
          milestoneHoverId,
          input.milestoneBandLayout,
          input.milestoneLaneHeight,
          input.milestoneDiamondSize,
          input.milestoneFontSize,
          input.dateToViewportX,
        );

  const milestoneDateChipHover =
    milestoneHoverId == null
      ? null
      : resolveMilestoneDateChipHover(
          milestoneHoverId,
          input.milestoneBandLayout,
          input.milestoneLaneHeight,
          input.milestoneDiamondSize,
          input.dateToViewportX,
        );

  useEffect(() => {
    if (
      milestoneHoverId != null &&
      !milestoneOnBandLayout(milestoneHoverId, input.milestoneBandLayout)
    ) {
      setMilestoneHoverId(null);
    }
  }, [milestoneHoverId, input.milestoneBandLayout]);

  const onHoverMilestone = useCallback((hover: MilestoneHoverState | null) => {
    setMilestoneHoverId(hover?.id ?? null);
  }, []);

  return { milestoneHover, milestoneDateChipHover, onHoverMilestone };
}