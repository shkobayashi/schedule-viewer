import { describe, expect, it } from "vitest";
import { buildTimelineBodyBackgroundContent } from "./TimelineBodyBackground";
import { buildTimelineStickyParentRowContent } from "../../../features/row/components/TimelineStickyParentRows";
import { TimelineChartBodyStage } from "./TimelineChartBodyStage";
import { useTimelineSpacePanArm } from "../useTimelineSpacePanArm";
import { useTimelineMilestoneHover } from "../../../features/milestone/hooks/useTimelineMilestoneHover";
import { buildTimelineLightningPolyline } from "../../../features/lightning-line/model/lightningPolyline";
import { timelineDragDateChipMetrics } from "../../../features/bar/model/timelineDragDateChipMetrics";
import { filterTimelineBodyGuideLineMilestones } from "../../../features/milestone/model/timelineBodyGuideMilestones";

describe("timeline T5 modules", () => {
  it("exports body stage builders and chart stage", () => {
    expect(typeof buildTimelineBodyBackgroundContent).toBe("function");
    expect(typeof buildTimelineStickyParentRowContent).toBe("function");
    expect(typeof TimelineChartBodyStage).toBe("function");
  });

  // feature: VIEW-04, NAV-01
  it("exports T5 hooks and pure helpers", () => {
    expect(typeof useTimelineSpacePanArm).toBe("function");
    expect(typeof useTimelineMilestoneHover).toBe("function");
    expect(typeof buildTimelineLightningPolyline).toBe("function");
    expect(typeof timelineDragDateChipMetrics).toBe("function");
    expect(typeof filterTimelineBodyGuideLineMilestones).toBe("function");
  });
});
