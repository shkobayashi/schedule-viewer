/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_MILESTONE_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useMilestoneEditDialogs } from "./useMilestoneEditDialogs";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-10"));
}

describe("useMilestoneEditDialogs", () => {
  // feature: EDIT-07
  it("opens and closes the edit target", () => {
    const snapshot = categorySnapshot();
    const { result } = renderHook(() =>
      useMilestoneEditDialogs({ milestones: snapshot.milestones }),
    );
    act(() => {
      result.current.openMilestoneEdit(SAMPLE_MILESTONE_IDS.requirements);
    });
    expect(result.current.editingMilestone?.name).toBe("要件確定");
    act(() => {
      result.current.closeMilestoneEdit();
    });
    expect(result.current.editingMilestone).toBeNull();
  });

  // feature: EDIT-07
  it("drops an edit target whose milestone is gone from the document", () => {
    const snapshot = categorySnapshot();
    const { result } = renderHook(() =>
      useMilestoneEditDialogs({ milestones: snapshot.milestones }),
    );
    act(() => {
      result.current.openMilestoneEdit(SAMPLE_MILESTONE_IDS.requirements);
    });
    act(() => {
      result.current.pruneMilestoneEditForDocument({
        ...snapshot,
        milestones: snapshot.milestones.filter(
          (milestone) => milestone.id !== SAMPLE_MILESTONE_IDS.requirements,
        ),
      });
    });
    expect(result.current.editingMilestoneId).toBeNull();
  });
});
