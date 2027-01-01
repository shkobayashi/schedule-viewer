/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ExplanationViewState } from "../../explain/model/explainView";
import { BUILTIN_STATUS_ITEMS } from "../../../core/catalog/statusCatalog";
import { buildSelectedBubblesPayload } from "../../mcp/model/screenContext";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import { emptyTaskSelection } from "../../task-edit/model/taskSelection";
import { dispatchPaletteCommandId } from "../../commands/model/dispatchPaletteCommand";
import { useScheduleFilters, type UseScheduleFiltersParams } from "./useScheduleFilters";

const BUBBLE_ID = "b1000001-0000-4000-8000-000000000001" as ScheduleId;

function mount(overrides: Partial<UseScheduleFiltersParams> = {}) {
  const clearExplanationOnHumanViewChange = vi.fn();
  const setTaskSelection = vi.fn();
  const clearSpeechBubbleSelection = vi.fn();
  const params: UseScheduleFiltersParams = {
    title: "t",
    categories: [],
    milestoneGroups: [],
    milestones: [],
    levels: undefined,
    outline: undefined,
    memberCatalog: null,
    memberCatalogSettled: true,
    statuses: BUILTIN_STATUS_ITEMS,
    statusCatalogSettled: true,
    effectiveFieldDefs: [],
    fieldExtensionCatalogSettled: true,
    explanationView: null,
    clearExplanationOnHumanViewChange,
    setTaskSelection,
    clearSpeechBubbleSelection,
    ...overrides,
  };
  const hook = renderHook(() => useScheduleFilters(params));
  return { hook, clearExplanationOnHumanViewChange, clearSpeechBubbleSelection };
}

describe("useScheduleFilters bubblesHidden", () => {
  // feature: EDIT-24
  it("hideSpeechBubbles_keepsCollapsedIds", () => {
    const { hook } = mount();
    act(() => {
      hook.result.current.applyPartialFilterViewState({
        collapsedBubbleIds: [BUBBLE_ID],
      });
    });
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(hook.result.current.bubblesHidden).toBe(true);
    expect(hook.result.current.collapsedBubbleIds).toEqual([BUBBLE_ID]);
  });

  // feature: EDIT-24
  it("hideSpeechBubbles_clearsSelection", () => {
    const { hook, clearSpeechBubbleSelection } = mount();
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(clearSpeechBubbleSelection).toHaveBeenCalledOnce();
  });

  // feature: EDIT-10, EDIT-24
  it("hideSpeechBubbles_leavesDocumentUnchanged", () => {
    const setTaskSelection = vi.fn();
    const { hook } = mount({ setTaskSelection });
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(setTaskSelection).not.toHaveBeenCalled();
    expect(hook.result.current.getFilterViewState().filters).toEqual(
      expect.objectContaining({ assignee: "all" }),
    );
    act(() => {
      setTaskSelection.mockClear();
      hook.result.current.setFilters((prev) => prev);
    });
    expect(setTaskSelection).not.toHaveBeenCalledWith(emptyTaskSelection());
  });

  it("hideSpeechBubbles_clearsExplanationWhenActive", () => {
    const explanationView: ExplanationViewState = {
      taskIds: new Set(),
      collapseOverride: null,
      collapsedBubbleOverride: null,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    const { hook, clearExplanationOnHumanViewChange } = mount({ explanationView });
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
  });

  it("showSpeechBubbles_clearsExplanationWhenActive", () => {
    const explanationView: ExplanationViewState = {
      taskIds: new Set(),
      collapseOverride: null,
      collapsedBubbleOverride: null,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    const { hook, clearExplanationOnHumanViewChange } = mount({ explanationView });
    act(() => {
      hook.result.current.applyPartialFilterViewState({ bubblesHidden: true });
    });
    clearExplanationOnHumanViewChange.mockClear();
    act(() => {
      hook.result.current.showSpeechBubbles();
    });
    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    expect(hook.result.current.bubblesHidden).toBe(false);
  });

  it("toggleSpeechBubblesHidden_whenHidden_clearsExplanationViaPalettePath", () => {
    const explanationView: ExplanationViewState = {
      taskIds: new Set(),
      collapseOverride: null,
      collapsedBubbleOverride: null,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    const { hook, clearExplanationOnHumanViewChange } = mount({ explanationView });
    const onToggleBubblesHidden = vi.fn(() => {
      hook.result.current.toggleSpeechBubblesHidden();
    });
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    clearExplanationOnHumanViewChange.mockClear();
    onToggleBubblesHidden.mockClear();
    act(() => {
      dispatchPaletteCommandId("toggleBubblesHidden", {
      onOpen: vi.fn(),
      onOpenInNewWindow: vi.fn(),
      onSave: vi.fn(),
      onSaveAs: vi.fn(),
      onExportHtml: vi.fn(),
      onExportWorkspace: vi.fn(),
      onShowJson: vi.fn(),
      onShowDiff: vi.fn(),
      onCopyDiff: vi.fn(),
      onClearRecentHistory: vi.fn(),
      onOpenRecent: vi.fn(),
      onEditTitle: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleFilterPanel: vi.fn(),
      onOpenGuide: vi.fn(),
      onOpenShortcuts: vi.fn(),
      onOpenSettings: vi.fn(),
      onGoToday: vi.fn(),
      onSetTier: vi.fn(),
      onFit: vi.fn(),
      onUndo: vi.fn(),
      onRedo: vi.fn(),
      onAdjustDisplayScale: vi.fn(),
      onFocusEditTask: vi.fn(),
      onDeleteTask: vi.fn(),
      onToggleLinkMode: vi.fn(),
      onToggleConnectionLinkMode: vi.fn(),
      onOpenTaskNote: vi.fn(),
      onToggleLineage: vi.fn(),
      onAddTask: vi.fn(),
      onAddMilestone: vi.fn(),
      onDuplicateTask: vi.fn(),
      onCreateSpeechBubbleForRow: vi.fn(),
      onEditSpeechBubble: vi.fn(),
      onDeleteSpeechBubble: vi.fn(),
      onToggleSpeechBubbleBold: vi.fn(),
      onSetSpeechBubbleFontSizeSm: vi.fn(),
      onSetSpeechBubbleFontSizeMd: vi.fn(),
      onSetSpeechBubbleFontSizeLg: vi.fn(),
      onSelectPreviousSpeechBubble: vi.fn(),
      onSelectNextSpeechBubble: vi.fn(),
      onToggleBubblesHidden,
      selectedTaskId: null,
      speechBubbleAddRowId: null,
      selectedBubbleId: null,
      });
    });
    expect(onToggleBubblesHidden).toHaveBeenCalledOnce();
    expect(clearExplanationOnHumanViewChange).toHaveBeenCalledOnce();
    expect(hook.result.current.bubblesHidden).toBe(false);
  });

  it("hideSpeechBubbles_selectedBubblesReadIsEmpty", () => {
    const taskId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" as ScheduleId;
    const categoryId = "c1000001-0000-4000-8000-000000000001" as ScheduleId;
    const groupId = "d1000001-0000-4000-8000-000000000001" as ScheduleId;
    const baseTask = {
      id: taskId,
      name: "設計",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [] as string[],
      status: "not-started" as const,
      progress: 0,
      confidence: "committed" as const,
      predecessors: [] as string[],
      milestoneId: null,
    };
    const categories = [
      {
        id: categoryId,
        name: "要件",
        groups: [
          {
            id: groupId,
            name: "詳細",
            tasks: [baseTask],
          },
        ],
      },
    ];
    const { hook, clearSpeechBubbleSelection } = mount({ categories });
    const visibleRow: VisibleRow = {
      type: "task",
      y: 0,
      task: baseTask,
    };
    const bubbles = [
      {
        id: BUBBLE_ID,
        target: { kind: "row" as const, id: taskId },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "memo",
      },
    ];
    const beforeHide = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_ID],
      visibleRows: [visibleRow],
    });
    expect(beforeHide.bubbles).toHaveLength(1);
    act(() => {
      hook.result.current.hideSpeechBubbles();
    });
    expect(clearSpeechBubbleSelection).toHaveBeenCalledOnce();
    const afterHide = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [],
      visibleRows: [visibleRow],
    });
    expect(afterHide.bubbles).toEqual([]);
  });
});