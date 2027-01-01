import { describe, expect, it } from "vitest";
import { TimelineConnectionArcs } from "../../../features/dependency-line/components/TimelineConnectionArcs";
import { TimelineDragDateLabels } from "../../../features/bar/components/TimelineDragDateLabels";
import {
  TimelineLinkPreviewArrow,
  TimelinePredecessorLinks,
} from "../../../features/dependency-line/components/TimelinePredecessorLinks";

describe("timeline pointer and link modules", () => {
  // feature: EDIT-02, EDIT-12
  it("exports drag-date and link Konva components", () => {
    expect(typeof TimelineDragDateLabels).toBe("function");
    expect(typeof TimelinePredecessorLinks).toBe("function");
    expect(typeof TimelineLinkPreviewArrow).toBe("function");
    expect(typeof TimelineConnectionArcs).toBe("function");
  });
});
