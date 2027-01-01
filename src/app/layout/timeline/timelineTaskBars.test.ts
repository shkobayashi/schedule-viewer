import { describe, expect, it } from "vitest";
import { TimelineSummaryBar } from "../../../features/summary-bar/components/TimelineSummaryBar";
import { TimelineTaskBar } from "../../../features/bar/components/TimelineTaskBar";
import { TimelineResizeHandles } from "../../../features/bar/components/TimelineResizeHandles";
import {
  TASK_BAR_HANDLE_WIDTH,
  exclusiveResizeHit,
  swallowResizeClick,
} from "../../../features/bar/components/timelineBarResizeHit";

describe("timeline task bar modules", () => {
  // feature: VIEW-04, EDIT-02
  it("exports Konva bar components and shared resize helpers", () => {
    expect(typeof TimelineSummaryBar).toBe("function");
    expect(typeof TimelineTaskBar).toBe("function");
    expect(typeof TimelineResizeHandles).toBe("function");
    expect(TASK_BAR_HANDLE_WIDTH).toBeGreaterThan(0);
    expect(typeof exclusiveResizeHit).toBe("function");
    expect(typeof swallowResizeClick).toBe("function");
  });
});
