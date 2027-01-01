/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { SAMPLE_TASK_IDS } from "../../../sample/ids";
import { snapshotFromDocument } from "../../document/model/documentSnapshot";
import { useScheduleLineage } from "./useScheduleLineage";

function renderLineage(snapshot: DocumentSnapshot) {
  const documentRef = { current: snapshot };
  return renderHook(() =>
    useScheduleLineage({
      documentRef,
      title: snapshot.title,
      categories: snapshot.categories,
      milestoneGroups: snapshot.milestoneGroups,
      milestones: snapshot.milestones,
      levels: snapshot.levels,
      outline: snapshot.outline,
      connections: snapshot.connections,
      selectedTaskId: SAMPLE_TASK_IDS.t01,
      clearExplanationOnHumanViewChange: () => {},
    }),
  );
}

describe("useScheduleLineage", () => {
  // feature: FILTER-08
  it("keeps lineage when the origin task remains", () => {
    const snapshot = snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
    const { result } = renderLineage(snapshot);
    act(() => {
      result.current.showLineageWithConnections(SAMPLE_TASK_IDS.t01);
      result.current.pruneLineageForDocument(snapshot);
    });
    expect(result.current.lineageTaskId).toBe(SAMPLE_TASK_IDS.t01);
    expect(result.current.lineageIncludesConnections).toBe(true);
  });

  // feature: FILTER-08
  it("clears lineage and the connection flag when the origin task is gone", () => {
    const snapshot = snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
    const gone: DocumentSnapshot = {
      ...snapshot,
      categories: snapshot.categories.map((category) => ({
        ...category,
        groups: category.groups.map((group) => ({
          ...group,
          tasks: group.tasks.filter((task) => task.id !== SAMPLE_TASK_IDS.t01),
        })),
      })),
    };
    const { result } = renderLineage(snapshot);
    act(() => {
      result.current.showLineageWithConnections(SAMPLE_TASK_IDS.t01);
      result.current.pruneLineageForDocument(gone);
    });
    expect(result.current.lineageTaskId).toBeNull();
    expect(result.current.lineageIncludesConnections).toBe(false);
  });
});
