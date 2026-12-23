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
  dateToX: (d: Date) => number;
  linkMode: boolean;
}): {
  milestoneHover: ReturnType<typeof resolveMilestoneHover>;
  onHoverMilestone: (hover: MilestoneHoverState | null) => void;
} {
  const [milestoneHoverId, setMilestoneHoverId] =
    useState<ScheduleId | null>(null);

  const resolvedHover =
    milestoneHoverId == null
      ? null
      : resolveMilestoneHover(
          milestoneHoverId,
          input.milestoneBandLayout,
          input.milestoneLaneHeight,
          input.milestoneDiamondSize,
          input.milestoneFontSize,
          input.dateToX,
        );

  const milestoneHover = input.linkMode ? null : resolvedHover;

  useEffect(() => {
    if (input.linkMode) {
      setMilestoneHoverId(null);
    }
  }, [input.linkMode]);

  useEffect(() => {
    if (milestoneHoverId != null && resolvedHover == null) {
      setMilestoneHoverId(null);
    }
  }, [resolvedHover, milestoneHoverId]);

  const onHoverMilestone = useCallback((hover: MilestoneHoverState | null) => {
    setMilestoneHoverId(hover?.id ?? null);
  }, []);

  return { milestoneHover, onHoverMilestone };
}