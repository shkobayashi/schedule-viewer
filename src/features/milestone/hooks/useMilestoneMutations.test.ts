/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_MILESTONE_GROUP_IDS, SAMPLE_MILESTONE_IDS } from "../../../sample/ids";
import { defaultScheduleFilterViewState } from "../../filter/model/scheduleFilterPersistence";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useMilestoneEditDialogs } from "./useMilestoneEditDialogs";
import { useMilestoneMutations } from "./useMilestoneMutations";

function categorySnapshot(): DocumentSnapshot {
  return snapshotFromDocument(sampleScheduleDocument("2026-10-10"));
}

function renderMutations(snapshot: DocumentSnapshot) {
  const documentRef = { current: snapshot };
  const commitDocument = (buildNext: (current: DocumentSnapshot) => DocumentSnapshot) => {
    documentRef.current = buildNext(documentRef.current);
  };
  const commitMilestones = (
    update: (prev: DocumentSnapshot["milestones"]) => DocumentSnapshot["milestones"],
  ) => {
    commitDocument((current) => ({ ...current, milestones: update(current.milestones) }));
  };
  const hook = renderHook(() => {
    const dialogs = useMilestoneEditDialogs({
      milestones: documentRef.current.milestones,
    });
    const [hiddenMilestoneGroupIds, setHiddenMilestoneGroupIds] = useState<string[]>([]);
    const [hiddenMilestoneIds, setHiddenMilestoneIds] = useState<string[]>([]);
    const [filters, setFilters] = useState(defaultScheduleFilterViewState().filters);
    const mutations = useMilestoneMutations({
      commitDocument,
      commitMilestones,
      documentRef,
      editingMilestoneId: dialogs.editingMilestoneId,
      setEditingMilestoneId: dialogs.setEditingMilestoneId,
      hiddenMilestoneGroupIds,
      setHiddenMilestoneGroupIds,
      setHiddenMilestoneIds,
      setFilters,
    });
    return { ...dialogs, ...mutations, filters, hiddenMilestoneIds };
  });
  return { ...hook, documentRef };
}

describe("useMilestoneMutations", () => {
  // feature: EDIT-07
  it("rejects an empty add, then adds a milestone", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    let missing: string | null = null;
    act(() => {
      missing = result.current.addMilestone({
        name: "  ",
        date: "2026-10-10",
        confidence: "committed",
        groupId: SAMPLE_MILESTONE_GROUP_IDS.default,
      });
    });
    expect(missing).toBe("名前を入力してください");
    let added: string | null = "pending";
    act(() => {
      added = result.current.addMilestone({
        name: "追加マイルストン",
        date: "2026-10-10",
        confidence: "tentative",
        groupId: SAMPLE_MILESTONE_GROUP_IDS.default,
      });
    });
    expect(added).toBeNull();
    expect(documentRef.current.milestones.some((item) => item.name === "追加マイルストン")).toBe(
      true,
    );
  });

  // feature: EDIT-07
  it("moves a milestone by days and skips a zero-day move", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    act(() => {
      result.current.moveMilestoneByDays(SAMPLE_MILESTONE_IDS.requirements, 0);
    });
    expect(
      documentRef.current.milestones.find(
        (item) => item.id === SAMPLE_MILESTONE_IDS.requirements,
      )?.date,
    ).toBe("2026-10-02");
    act(() => {
      result.current.moveMilestoneByDays(SAMPLE_MILESTONE_IDS.requirements, 3);
    });
    expect(
      documentRef.current.milestones.find(
        (item) => item.id === SAMPLE_MILESTONE_IDS.requirements,
      )?.date,
    ).toBe("2026-10-05");
  });

  // feature: EDIT-07
  it("saves an edit and deletes a milestone", () => {
    const snapshot = categorySnapshot();
    const { result, documentRef } = renderMutations(snapshot);
    act(() => {
      result.current.openMilestoneEdit(SAMPLE_MILESTONE_IDS.pocDone);
    });
    let saved = false;
    act(() => {
      saved = result.current.saveMilestoneEdit({
        name: "PoC完了改",
        date: "2026-11-14",
        confidence: "tentative",
        groupId: SAMPLE_MILESTONE_GROUP_IDS.default,
      });
    });
    expect(saved).toBe(true);
    expect(
      documentRef.current.milestones.find(
        (item) => item.id === SAMPLE_MILESTONE_IDS.pocDone,
      )?.name,
    ).toBe("PoC完了改");
    act(() => {
      result.current.deleteMilestone(SAMPLE_MILESTONE_IDS.release);
    });
    expect(
      documentRef.current.milestones.some(
        (item) => item.id === SAMPLE_MILESTONE_IDS.release,
      ),
    ).toBe(false);
  });
});
