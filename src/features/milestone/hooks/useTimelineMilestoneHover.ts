// 責務: マイルストン帯のホバー対象を保持し、表示用の解決結果を返す。

import { useCallback, useEffect, useState } from "react";
import {
  resolveMilestoneHover,
  type MilestoneHoverState,
} from "../model/milestoneHoverLabel";
import type { MilestoneBandLayout } from "../model/milestoneBandLayout";
import type { ScheduleId } from "../../../model/types";

export function useTimelineMilestoneHover(input: {
  milestoneBandLayout: MilestoneBandLayout;
  milestoneLaneHeight: number;
  milestoneDiamondSize: number;
  milestoneFontSize: number;
  dateToViewportX: (d: Date) => number;
}): {
  milestoneHover: ReturnType<typeof resolveMilestoneHover>;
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

  useEffect(() => {
    if (milestoneHoverId != null && milestoneHover == null) {
      setMilestoneHoverId(null);
    }
  }, [milestoneHover, milestoneHoverId]);

  const onHoverMilestone = useCallback((hover: MilestoneHoverState | null) => {
    setMilestoneHoverId(hover?.id ?? null);
  }, []);

  return { milestoneHover, onHoverMilestone };
}