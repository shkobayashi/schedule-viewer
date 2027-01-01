class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver = ResizeObserverStub;

import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { Toolbar } from "./Toolbar";
import { sampleScheduleDocument } from "../../sample/schedule";
import type { ScheduleFilters } from "../../features/filter/model/scheduleFilters";

const OPEN_FILTERS: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "",
  noteSearch: "",
  fieldFilters: {},
};

function minimalToolbarProps(
  overrides: Partial<ComponentProps<typeof Toolbar>> = {},
): ComponentProps<typeof Toolbar> {
  const doc = sampleScheduleDocument();
  return {
    title: doc.title,
    filters: OPEN_FILTERS,
    searchField: "name",
    onSearchFieldChange: vi.fn(),
    milestones: doc.milestones,
    milestoneGroups: doc.milestoneGroups,
    hiddenMilestoneGroupIds: [],
    hiddenMilestoneIds: [],
    onMilestoneGroupVisible: vi.fn(),
    onMilestoneMarkVisible: vi.fn(),
    onShowAllMilestoneMarks: vi.fn(),
    assigneeFilterOptions: [],
    scheduleTags: [],
    statuses: [],
    tier: "day",
    lineageName: null,
    canStartLineage: true,
    canStartLineageWithConnections: true,
    onToggleLineage: vi.fn(),
    onShowLineageWithConnections: vi.fn(),
    linkSourceName: null,
    linkKind: null,
    canStartLink: true,
    onLinkMainButton: vi.fn(),
    onRequestChartLink: vi.fn(),
    onFiltersChange: vi.fn(),
    onPatchFieldFilter: vi.fn(),
    onUpdateFieldFilters: vi.fn(),
    onGoToday: vi.fn(),
    onSetTier: vi.fn(),
    onFit: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    canUndo: false,
    canRedo: false,
    onOpenGuide: vi.fn(),
    onOpenShortcuts: vi.fn(),
    onShowJson: vi.fn(),
    onShowDiff: vi.fn(),
    onCopyDiff: vi.fn(),
    onExportHtml: vi.fn(),
    onOpen: vi.fn(),
    onSave: vi.fn(),
    onSaveAs: vi.fn(),
    onOpenSettings: vi.fn(),
    canDelete: true,
    onAdd: vi.fn(),
    onAddMilestone: vi.fn(),
    onDelete: vi.fn(),
    onCommitTitle: () => ({ kind: "unchanged" as const }),
    onTitleEditingChange: vi.fn(),
    onTitleBlankCommit: vi.fn(),
    titleEditRequestToken: 0,
    ...overrides,
  };
}

describe("Toolbar link split", () => {
  // feature: EDIT-12, EDIT-23
  it("requests predecessor from the main button and connection from the menu", () => {
    const onLinkMainButton = vi.fn();
    const onRequestChartLink = vi.fn();
    render(
      <Toolbar
        {...minimalToolbarProps({ onLinkMainButton, onRequestChartLink })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^線を引く/ }));
    expect(onLinkMainButton).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "線の種類" }));
    const menu = screen.getByRole("menu");
    expect(menu).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: /繋がり/ }));
    expect(onRequestChartLink).toHaveBeenCalledWith("connection");
  });

  it("returns focus to the kind toggle when the menu closes on outside click", () => {
    render(<Toolbar {...minimalToolbarProps()} />);
    const toggle = screen.getByRole("button", { name: "線の種類" });
    fireEvent.click(toggle);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });
});