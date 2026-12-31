/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { buildFilteredTasksPayload } from "../../mcp/model/screenContext";
import { defaultScheduleFilterViewState } from "../../filter/model/scheduleFilterPersistence";
import { mcpReadPayloadFieldsFromSnap } from "../../mcp/model/mcpScreenBridgeSnap";
import { DEFAULT_SIDEBAR_COLUMNS } from "../../settings/model/viewPreferences";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { emptyTaskSelection } from "../../task-edit/model/taskSelection";
import { useScheduleExplain } from "./useScheduleExplain";

function documentSnapshot(): DocumentSnapshot {
  const doc = sampleScheduleDocument();
  return {
    title: doc.title,
    categories: doc.categories,
    milestoneGroups: doc.milestoneGroups,
    milestones: doc.milestones,
    levels: doc.levels,
    outline: doc.outline,
    connections: doc.connections,
  };
}

function makeExplainHook() {
  const documentRef = { current: documentSnapshot() };
  const prunedHiddenMilestoneGroupIdsRef = { current: [] as string[] };
  const displayedCollapsedRef = { current: new Set<string>() };
  const visibleRowsRef = { current: [] };
  let taskSelection = emptyTaskSelection();
  const setTaskSelection = (
    next: typeof taskSelection | ((prev: typeof taskSelection) => typeof taskSelection),
  ) => {
    taskSelection = typeof next === "function" ? next(taskSelection) : next;
  };

  const rendered = renderHook(() =>
    useScheduleExplain({
      documentRef,
      prunedHiddenMilestoneGroupIdsRef,
      displayedCollapsedRef,
      visibleRowsRef,
      setTaskSelection,
    }),
  );

  return rendered.result.current;
}

describe("useScheduleExplain overlay ref for MCP read tools", () => {
  it("exposes overlay on explanationOverlayRef before React commits overlay state", () => {
    const explain = makeExplainHook();
    const outcome = explain.runExplainOverlayAction({
      translucent: true,
      summary: "説明の要約",
    });
    expect(outcome).toEqual({ ok: true, text: "半透明を重ねました。" });
    expect(explain.explanationOverlay).toBe(null);
    expect(explain.explanationOverlayRef.current).toEqual({
      translucent: true,
      summary: "説明の要約",
      marks: [],
      patterns: [],
    });
  });

  it("clears explanationOverlayRef before React commits after hide", () => {
    const explain = makeExplainHook();
    explain.runExplainOverlayAction({
      translucent: true,
      summary: "説明の要約",
    });
    const hide = explain.runExplainOverlayAction({ translucent: false });
    expect(hide).toEqual({ ok: true, text: "半透明を消しました。" });
    expect(explain.explanationOverlayRef.current).toBe(null);
  });

  it("builds filtered_tasks payload from live overlay ref without waiting on render", () => {
    const explain = makeExplainHook();
    explain.runExplainOverlayAction({
      translucent: true,
      summary: "説明の要約",
    });

    const staleSnap = {
      collapsed: new Set<string>(),
      userCollapsed: new Set<string>(),
      explanationView: null,
      displayScalePreference: "auto" as const,
      effectiveUiScale: 1,
      rowDensity: "comfortable" as const,
      showLightningLine: true,
      bubblesHidden: false,
      sidebarColumns: DEFAULT_SIDEBAR_COLUMNS,
      colorSchemePreference: "system" as const,
      resolvedColorScheme: "light" as const,
      calendar: null,
      categories: documentSnapshot().categories,
      outline: undefined,
      milestoneGuideLineIds: new Set<string>(),
      milestoneGuideCenterYById: new Map(),
      viewStart: new Date("2026-01-01T00:00:00.000Z"),
      viewTotalDays: 30,
      scrollX: 0,
      pxPerDay: 1,
      chartWidth: 100,
      scrollY: 0,
      rowHeight: 24,
      bodyHeight: 400,
      visibleRows: [],
      barHeight: 10,
      dateToX: () => 0,
      explanationOverlay: null,
    };

    const liveOverlay = explain.explanationOverlayRef.current;
    const fields = mcpReadPayloadFieldsFromSnap(
      { ...staleSnap, explanationOverlay: liveOverlay },
      null,
    );
    const payload = buildFilteredTasksPayload({
      ...fields,
      categories: staleSnap.categories,
      outline: staleSnap.outline,
      title: documentSnapshot().title,
      filters: defaultScheduleFilterViewState().filters,
      lineageTaskId: null,
      lineageIncludesConnections: false,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: documentSnapshot().milestoneGroups,
      milestones: documentSnapshot().milestones,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      statuses: [],
      colors: null,
      mcpMembers: [],
      levels: null,
      fields: undefined,
    });

    expect(payload.explanationOverlay).toEqual({
      translucent: true,
      summary: "説明の要約",
      marks: [],
    });
  });
});