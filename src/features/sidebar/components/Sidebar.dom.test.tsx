// @vitest-environment jsdom
import { fireEvent, render, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { MilestoneBandLayout } from "../../milestone/model/milestoneBandLayout";
import { BUILTIN_STATUS_ITEMS } from "../../../model/statusCatalog";
import type { ExplanationOverlayState } from "../../../model/explainOverlay";
import type { Category, ScheduleId, Task, VisibleRow } from "../../../model/types";
import type { SidebarColumnsPreference } from "../../../model/viewPreferences";
import { Sidebar } from "./Sidebar";

const CAT_ID = "11111111-1111-4111-8111-111111111101" as ScheduleId;
const GROUP_ID = "22222222-2222-4222-8222-222222222201" as ScheduleId;
const TASK_CHOSA_ID = "33333333-3333-4333-8333-333333333301" as ScheduleId;
const TASK_JISSO_ID = "44444444-4444-4444-8444-444444444401" as ScheduleId;
const HIERARCHY_ID = "55555555-5555-4555-8555-555555555501" as ScheduleId;
const MILESTONE_ID = "66666666-6666-4666-8666-666666666601" as ScheduleId;
const MILESTONE_GROUP_ID = "77777777-7777-4777-8777-777777777701" as ScheduleId;

const EMPTY_MILESTONE_BAND_LAYOUT: MilestoneBandLayout = {
  blocks: [],
  totalHeight: 0,
  centerYById: new Map(),
  displayLabels: new Map(),
};

const SIDEBAR_COLUMNS_OFF: SidebarColumnsPreference = {
  start: false,
  end: false,
  duration: false,
  progress: false,
  status: false,
};

const SIDEBAR_COLUMNS_ALL: SidebarColumnsPreference = {
  start: true,
  end: true,
  duration: true,
  progress: true,
  status: true,
};

function task(
  id: ScheduleId,
  name: string,
  overrides: Partial<Task> = {},
): Task {
  return {
    id,
    name,
    start: "2026-04-02",
    end: "2026-04-04",
    assigneeIds: [],
    status: "in-progress",
    progress: 25,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    ...overrides,
  };
}

const taskChosa = task(TASK_CHOSA_ID, "調査", {
  progress: 25,
  status: "in-progress",
});

const taskJissou = task(TASK_JISSO_ID, "実装", {
  progress: 70,
  status: "not-started",
});

const defaultCategories: Category[] = [
  {
    id: CAT_ID,
    name: "設計",
    groups: [
      {
        id: GROUP_ID,
        name: "上流",
        tasks: [taskChosa, taskJissou],
      },
    ],
  },
];

const defaultRows: VisibleRow[] = [
  {
    type: "category",
    id: CAT_ID,
    label: "設計",
    y: 0,
    collapsed: false,
    summary: null,
    rollupPercent: 60,
  },
  {
    type: "group",
    id: GROUP_ID,
    categoryId: CAT_ID,
    category: "設計",
    label: "上流",
    y: 32,
    collapsed: false,
    summary: null,
    rollupPercent: 40,
  },
  { type: "task", task: taskChosa, y: 64 },
  { type: "task", task: taskJissou, y: 96 },
];

beforeAll(() => {
  class ResizeObserverStub {
    observe(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
});

type RenderSidebarOptions = {
  rows?: VisibleRow[];
  reorderBaseRows?: VisibleRow[];
  today?: string;
  sidebarColumns?: SidebarColumnsPreference;
  milestones?: import("../../../model/types").Milestone[];
  explanationOverlay?: ExplanationOverlayState | null;
  levelCount?: number;
  usesOutlineStorage?: boolean;
  onOpenTaskNote?: (taskId: ScheduleId) => void;
};

function renderSidebar(options: RenderSidebarOptions = {}) {
  const rows = options.rows ?? defaultRows;
  const reorderBaseRows = options.reorderBaseRows ?? rows;
  const onOpenTaskNote = options.onOpenTaskNote ?? vi.fn<(taskId: ScheduleId) => void>();

  const view = render(
    <Sidebar
      categories={defaultCategories}
      levelCount={options.levelCount ?? 1}
      usesOutlineStorage={options.usesOutlineStorage ?? false}
      allowCrossParentTaskMove={false}
      rows={rows}
      reorderBaseRows={reorderBaseRows}
      scrollY={0}
      viewportHeight={256}
      rowHeight={32}
      selectedTaskIds={new Set()}
      hoveredTaskId={null}
      diffMarkedSidebar={null}
      diffMarkedMilestoneGroupId={null}
      onSelectTask={vi.fn()}
      reorderingTaskId={null}
      reorderingCategoryId={null}
      reorderingGroupId={null}
      reorderMarkerY={null}
      canEditDocument
      onPreviewTaskReorder={vi.fn()}
      onCommitTaskReorder={vi.fn()}
      onPreviewCategoryReorder={vi.fn()}
      onCommitCategoryReorder={vi.fn()}
      onPreviewGroupReorder={vi.fn()}
      onCommitGroupReorder={vi.fn()}
      onCancelReorder={vi.fn()}
      milestoneBandHeight={0}
      milestoneBandLayout={EMPTY_MILESTONE_BAND_LAYOUT}
      milestones={options.milestones ?? []}
      memberCatalog={null}
      statuses={BUILTIN_STATUS_ITEMS}
      rowColors={null}
      colorScheme="light"
      onToggleCollapse={vi.fn()}
      onOpenTaskNote={onOpenTaskNote}
      onTaskContextMenu={vi.fn()}
      onHierarchyContextMenu={vi.fn()}
      onMilestoneGroupContextMenu={vi.fn()}
      onToggleMilestoneGroupGuideLines={vi.fn()}
      chartLinkKind={null}
      onHierarchyDoubleClick={vi.fn()}
      today={options.today ?? "2026-04-01"}
      uiScale={1}
      sidebarWidth={260}
      preferredSidebarWidth={260}
      sidebarWidthMax={null}
      onSidebarWidthChange={vi.fn()}
      onSidebarWidthCommit={vi.fn()}
      onSidebarWidthReset={vi.fn()}
      onSidebarWidthNudge={vi.fn()}
      onWheelRows={vi.fn()}
      sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
      sidebarColumns={options.sidebarColumns ?? SIDEBAR_COLUMNS_OFF}
      chartTopBannerHeight={0}
      explanationOverlay={options.explanationOverlay ?? null}
    />,
  );

  return { ...view, onOpenTaskNote, rows };
}

function categoryRow(container: HTMLElement): HTMLElement {
  const row = container.querySelector(".sidebar-row.category");
  expect(row).not.toBeNull();
  return row as HTMLElement;
}

function groupRow(container: HTMLElement): HTMLElement {
  const row = container.querySelector(".sidebar-row.group");
  expect(row).not.toBeNull();
  return row as HTMLElement;
}

function hierarchyOutlineRow(container: HTMLElement): HTMLElement {
  const row = container.querySelector(".sidebar-row.hierarchy");
  expect(row).not.toBeNull();
  return row as HTMLElement;
}

function taskRowByName(container: HTMLElement, name: string): HTMLElement {
  for (const row of container.querySelectorAll(".sidebar-row.task")) {
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === name) return row as HTMLElement;
  }
  throw new Error(`task row missing: ${name}`);
}

function rollupText(row: HTMLElement): string | null {
  return row.querySelector(".row-rollup-percent")?.textContent ?? null;
}

function guideIndex(line: Element): string {
  return (line as HTMLElement).style.getPropertyValue("--guide-index");
}

describe("Sidebar dom render", () => {
  // feature: VIEW-03, NAV-04
  it("shows category grip collapse triangle name and rollup 60%", () => {
    const { container } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);

    expect(
      within(design).getByRole("button", { name: "カテゴリを並べ替える" }),
    ).toBeTruthy();
    expect(within(design).getByRole("button", { name: "設計 を折りたたむ" }).textContent).toBe(
      "▼",
    );
    expect(within(design).getByText("設計")).toBeTruthy();
    expect(rollupText(design)).toBe("60%");
    expect(rollupText(upstream)).toBe("40%");
  });

  // feature: VIEW-03, NAV-04
  it("shows group grip collapse triangle name and rollup 40%", () => {
    const { container } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);

    expect(
      within(upstream).getByRole("button", { name: "グループを並べ替える" }),
    ).toBeTruthy();
    expect(
      within(upstream).getByRole("button", { name: "上流 を折りたたむ" }).textContent,
    ).toBe("▼");
    expect(within(upstream).getByText("上流")).toBeTruthy();
    expect(rollupText(upstream)).toBe("40%");
    expect(rollupText(design)).toBe("60%");
  });

  // feature: VIEW-03, NAV-04
  it("shows outline heading grip collapse triangle name and rollup 15%", () => {
    const outlineRows: VisibleRow[] = [
      {
        type: "hierarchy",
        id: HIERARCHY_ID,
        label: "見出し",
        y: 0,
        collapsed: false,
        summary: null,
        rollupPercent: 15,
        levelIndex: 1,
        depth: 1,
        rowKind: "middle",
        ancestorIds: [],
      },
    ];
    const { container } = renderSidebar({
      rows: outlineRows,
      levelCount: 3,
      usesOutlineStorage: true,
    });
    const heading = hierarchyOutlineRow(container);
    const grip = within(heading).getByRole("button", { name: "階層を並べ替える" });

    expect(grip.getAttribute("aria-disabled")).toBe("true");
    expect(
      within(heading).getByRole("button", { name: "見出し を折りたたむ" }).textContent,
    ).toBe("▼");
    expect(within(heading).getByText("見出し")).toBeTruthy();
    expect(rollupText(heading)).toBe("15%");
  });

  // feature: VIEW-03
  it("hides rollup percent when rollupPercent is null", () => {
    const { container, rerender } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);
    expect(rollupText(design)).toBe("60%");
    expect(rollupText(upstream)).toBe("40%");

    const rowsWithoutRollup: VisibleRow[] = [
      {
        ...(defaultRows[0] as Extract<VisibleRow, { type: "category" }>),
        rollupPercent: null,
      },
      defaultRows[1]!,
      defaultRows[2]!,
      defaultRows[3]!,
    ];
    rerender(
      <Sidebar
        categories={defaultCategories}
        levelCount={1}
        usesOutlineStorage={false}
        allowCrossParentTaskMove={false}
        rows={rowsWithoutRollup}
        reorderBaseRows={rowsWithoutRollup}
        scrollY={0}
        viewportHeight={256}
        rowHeight={32}
        selectedTaskIds={new Set()}
        hoveredTaskId={null}
        diffMarkedSidebar={null}
        diffMarkedMilestoneGroupId={null}
        onSelectTask={vi.fn()}
        reorderingTaskId={null}
        reorderingCategoryId={null}
        reorderingGroupId={null}
        reorderMarkerY={null}
        canEditDocument
        onPreviewTaskReorder={vi.fn()}
        onCommitTaskReorder={vi.fn()}
        onPreviewCategoryReorder={vi.fn()}
        onCommitCategoryReorder={vi.fn()}
        onPreviewGroupReorder={vi.fn()}
        onCommitGroupReorder={vi.fn()}
        onCancelReorder={vi.fn()}
        milestoneBandHeight={0}
        milestoneBandLayout={EMPTY_MILESTONE_BAND_LAYOUT}
        milestones={[]}
        memberCatalog={null}
        statuses={BUILTIN_STATUS_ITEMS}
        rowColors={null}
        colorScheme="light"
        onToggleCollapse={vi.fn()}
        onOpenTaskNote={vi.fn()}
        onTaskContextMenu={vi.fn()}
        onHierarchyContextMenu={vi.fn()}
        onMilestoneGroupContextMenu={vi.fn()}
        onToggleMilestoneGroupGuideLines={vi.fn()}
        chartLinkKind={null}
        onHierarchyDoubleClick={vi.fn()}
        today="2026-04-01"
        uiScale={1}
        sidebarWidth={260}
        preferredSidebarWidth={260}
        sidebarWidthMax={null}
        onSidebarWidthChange={vi.fn()}
        onSidebarWidthCommit={vi.fn()}
        onSidebarWidthReset={vi.fn()}
        onSidebarWidthNudge={vi.fn()}
        onWheelRows={vi.fn()}
        sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
        sidebarColumns={SIDEBAR_COLUMNS_OFF}
        chartTopBannerHeight={0}
        explanationOverlay={null}
      />,
    );

    const designAfter = categoryRow(container);
    const upstreamAfter = groupRow(container);
    expect(designAfter.querySelector(".row-rollup-percent")).toBeNull();
    expect(rollupText(upstreamAfter)).toBe("40%");
  });

  // feature: SET-01
  it("shows extra columns as 04/02, 04/04, 3日, 25%", () => {
    const { container, rerender } = renderSidebar();
    expect(container.querySelector(".sidebar-col.start")).toBeNull();

    rerender(
      <Sidebar
        categories={defaultCategories}
        levelCount={1}
        usesOutlineStorage={false}
        allowCrossParentTaskMove={false}
        rows={defaultRows}
        reorderBaseRows={defaultRows}
        scrollY={0}
        viewportHeight={256}
        rowHeight={32}
        selectedTaskIds={new Set()}
        hoveredTaskId={null}
        diffMarkedSidebar={null}
        diffMarkedMilestoneGroupId={null}
        onSelectTask={vi.fn()}
        reorderingTaskId={null}
        reorderingCategoryId={null}
        reorderingGroupId={null}
        reorderMarkerY={null}
        canEditDocument
        onPreviewTaskReorder={vi.fn()}
        onCommitTaskReorder={vi.fn()}
        onPreviewCategoryReorder={vi.fn()}
        onCommitCategoryReorder={vi.fn()}
        onPreviewGroupReorder={vi.fn()}
        onCommitGroupReorder={vi.fn()}
        onCancelReorder={vi.fn()}
        milestoneBandHeight={0}
        milestoneBandLayout={EMPTY_MILESTONE_BAND_LAYOUT}
        milestones={[]}
        memberCatalog={null}
        statuses={BUILTIN_STATUS_ITEMS}
        rowColors={null}
        colorScheme="light"
        onToggleCollapse={vi.fn()}
        onOpenTaskNote={vi.fn()}
        onTaskContextMenu={vi.fn()}
        onHierarchyContextMenu={vi.fn()}
        onMilestoneGroupContextMenu={vi.fn()}
        onToggleMilestoneGroupGuideLines={vi.fn()}
        chartLinkKind={null}
        onHierarchyDoubleClick={vi.fn()}
        today="2026-04-01"
        uiScale={1}
        sidebarWidth={260}
        preferredSidebarWidth={260}
        sidebarWidthMax={null}
        onSidebarWidthChange={vi.fn()}
        onSidebarWidthCommit={vi.fn()}
        onSidebarWidthReset={vi.fn()}
        onSidebarWidthNudge={vi.fn()}
        onWheelRows={vi.fn()}
        sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
        sidebarColumns={SIDEBAR_COLUMNS_ALL}
        chartTopBannerHeight={0}
        explanationOverlay={null}
      />,
    );

    const chosa = taskRowByName(container, "調査");
    const jissou = taskRowByName(container, "実装");
    expect(within(chosa).getByTitle("開始").textContent).toBe("04/02");
    expect(within(chosa).getByTitle("終了").textContent).toBe("04/04");
    expect(within(chosa).getByTitle("日数").textContent).toBe("3日");
    expect(within(chosa).getByTitle("進捗").textContent).toBe("25%");
    expect(within(chosa).getByTitle("進行中").textContent).toBe("進行中");
    expect(within(jissou).getByTitle("進捗").textContent).toBe("70%");
  });

  // feature: VIEW-10
  it("shows unassigned badge on a task with no assignee", () => {
    const { container } = renderSidebar();
    const chosa = taskRowByName(container, "調査");
    expect(chosa.querySelector(".assignee-badge")?.textContent).toBe("未割当");
  });

  // feature: VIEW-05
  it("marks overdue task name and leaves a task ending today unmarked", () => {
    const rows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      {
        type: "task",
        task: { ...taskChosa, end: "2026-04-04" },
        y: 64,
      },
      {
        type: "task",
        task: { ...taskJissou, end: "2026-04-05" },
        y: 96,
      },
    ];
    const { container } = renderSidebar({ rows, today: "2026-04-05" });
    const chosa = taskRowByName(container, "調査");
    const jissou = taskRowByName(container, "実装");
    expect(chosa.querySelector(".row-label")?.classList.contains("overdue")).toBe(true);
    expect(jissou.querySelector(".row-label")?.classList.contains("overdue")).toBe(false);
  });

  // feature: VIEW-06
  it("shows milestone exceed mark only when task end is after the milestone", () => {
    const milestones = [
      {
        id: MILESTONE_ID,
        name: "MS1",
        date: "2026-04-03",
        confidence: "committed" as const,
        groupId: MILESTONE_GROUP_ID,
      },
    ];
    const exceededRows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      {
        type: "task",
        task: { ...taskChosa, milestoneId: MILESTONE_ID, end: "2026-04-04" },
        y: 64,
      },
      defaultRows[3]!,
    ];
    const { container, rerender } = renderSidebar({ rows: exceededRows, milestones });
    const chosaExceeded = taskRowByName(container, "調査");
    expect(within(chosaExceeded).getByLabelText("超過")).toBeTruthy();

    const okRows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      {
        type: "task",
        task: { ...taskChosa, milestoneId: MILESTONE_ID, end: "2026-04-03" },
        y: 64,
      },
      defaultRows[3]!,
    ];
    rerender(
      <Sidebar
        categories={defaultCategories}
        levelCount={1}
        usesOutlineStorage={false}
        allowCrossParentTaskMove={false}
        rows={okRows}
        reorderBaseRows={okRows}
        scrollY={0}
        viewportHeight={256}
        rowHeight={32}
        selectedTaskIds={new Set()}
        hoveredTaskId={null}
        diffMarkedSidebar={null}
        diffMarkedMilestoneGroupId={null}
        onSelectTask={vi.fn()}
        reorderingTaskId={null}
        reorderingCategoryId={null}
        reorderingGroupId={null}
        reorderMarkerY={null}
        canEditDocument
        onPreviewTaskReorder={vi.fn()}
        onCommitTaskReorder={vi.fn()}
        onPreviewCategoryReorder={vi.fn()}
        onCommitCategoryReorder={vi.fn()}
        onPreviewGroupReorder={vi.fn()}
        onCommitGroupReorder={vi.fn()}
        onCancelReorder={vi.fn()}
        milestoneBandHeight={0}
        milestoneBandLayout={EMPTY_MILESTONE_BAND_LAYOUT}
        milestones={milestones}
        memberCatalog={null}
        statuses={BUILTIN_STATUS_ITEMS}
        rowColors={null}
        colorScheme="light"
        onToggleCollapse={vi.fn()}
        onOpenTaskNote={vi.fn()}
        onTaskContextMenu={vi.fn()}
        onHierarchyContextMenu={vi.fn()}
        onMilestoneGroupContextMenu={vi.fn()}
        onToggleMilestoneGroupGuideLines={vi.fn()}
        chartLinkKind={null}
        onHierarchyDoubleClick={vi.fn()}
        today="2026-04-01"
        uiScale={1}
        sidebarWidth={260}
        preferredSidebarWidth={260}
        sidebarWidthMax={null}
        onSidebarWidthChange={vi.fn()}
        onSidebarWidthCommit={vi.fn()}
        onSidebarWidthReset={vi.fn()}
        onSidebarWidthNudge={vi.fn()}
        onWheelRows={vi.fn()}
        sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
        sidebarColumns={SIDEBAR_COLUMNS_OFF}
        chartTopBannerHeight={0}
        explanationOverlay={null}
      />,
    );
    const chosaOk = taskRowByName(container, "調査");
    expect(chosaOk.querySelector('[aria-label="超過"]')).toBeNull();
  });

  // feature: VIEW-16
  it("shows explanation mark class on the marked task row", () => {
    const overlay: ExplanationOverlayState = {
      translucent: true,
      marks: [{ taskId: TASK_CHOSA_ID, kind: "change", label: "変更" }],
      patterns: [],
    };
    const { container } = renderSidebar({ explanationOverlay: overlay });
    const chosa = taskRowByName(container, "調査");
    const jissou = taskRowByName(container, "実装");
    expect(chosa.classList.contains("sidebar-row--explanation-mark")).toBe(true);
    expect(chosa.classList.contains("sidebar-row--explanation-mark-change")).toBe(true);
    expect(jissou.classList.contains("sidebar-row--explanation-mark")).toBe(false);
    expect(jissou.classList.contains("sidebar-row--explanation-mark-change")).toBe(false);
  });

  // feature: VIEW-11
  it("shows empty and filled note buttons", () => {
    const onOpenTaskNote = vi.fn<(taskId: ScheduleId) => void>();
    const { container, rerender } = renderSidebar({ onOpenTaskNote });
    const chosaEmpty = taskRowByName(container, "調査");
    const emptyBtn = within(chosaEmpty).getByRole("button", { name: "ノートを追加" });
    expect(emptyBtn.classList.contains("empty")).toBe(true);

    const rowsWithNote: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      { type: "task", task: { ...taskChosa, note: "メモ" }, y: 64 },
      defaultRows[3]!,
    ];
    rerender(
      <Sidebar
        categories={defaultCategories}
        levelCount={1}
        usesOutlineStorage={false}
        allowCrossParentTaskMove={false}
        rows={rowsWithNote}
        reorderBaseRows={rowsWithNote}
        scrollY={0}
        viewportHeight={256}
        rowHeight={32}
        selectedTaskIds={new Set()}
        hoveredTaskId={null}
        diffMarkedSidebar={null}
        diffMarkedMilestoneGroupId={null}
        onSelectTask={vi.fn()}
        reorderingTaskId={null}
        reorderingCategoryId={null}
        reorderingGroupId={null}
        reorderMarkerY={null}
        canEditDocument
        onPreviewTaskReorder={vi.fn()}
        onCommitTaskReorder={vi.fn()}
        onPreviewCategoryReorder={vi.fn()}
        onCommitCategoryReorder={vi.fn()}
        onPreviewGroupReorder={vi.fn()}
        onCommitGroupReorder={vi.fn()}
        onCancelReorder={vi.fn()}
        milestoneBandHeight={0}
        milestoneBandLayout={EMPTY_MILESTONE_BAND_LAYOUT}
        milestones={[]}
        memberCatalog={null}
        statuses={BUILTIN_STATUS_ITEMS}
        rowColors={null}
        colorScheme="light"
        onToggleCollapse={vi.fn()}
        onOpenTaskNote={onOpenTaskNote}
        onTaskContextMenu={vi.fn()}
        onHierarchyContextMenu={vi.fn()}
        onMilestoneGroupContextMenu={vi.fn()}
        onToggleMilestoneGroupGuideLines={vi.fn()}
        chartLinkKind={null}
        onHierarchyDoubleClick={vi.fn()}
        today="2026-04-01"
        uiScale={1}
        sidebarWidth={260}
        preferredSidebarWidth={260}
        sidebarWidthMax={null}
        onSidebarWidthChange={vi.fn()}
        onSidebarWidthCommit={vi.fn()}
        onSidebarWidthReset={vi.fn()}
        onSidebarWidthNudge={vi.fn()}
        onWheelRows={vi.fn()}
        sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
        sidebarColumns={SIDEBAR_COLUMNS_OFF}
        chartTopBannerHeight={0}
        explanationOverlay={null}
      />,
    );

    const chosaFilled = taskRowByName(container, "調査");
    const filledBtn = within(chosaFilled).getByRole("button", {
      name: "ノートを表示・編集",
    });
    expect(filledBtn.classList.contains("has-note")).toBe(true);
    fireEvent.click(filledBtn);
    expect(onOpenTaskNote).toHaveBeenCalledTimes(1);
    expect(onOpenTaskNote).toHaveBeenCalledWith(TASK_CHOSA_ID);
  });

  // feature: VIEW-13
  it("shows known status label and unknown status id badge", () => {
    const { container, rerender } = renderSidebar({
      sidebarColumns: { ...SIDEBAR_COLUMNS_OFF, status: true },
    });
    const chosaKnown = taskRowByName(container, "調査");
    expect(within(chosaKnown).getByText("進行中")).toBeTruthy();

    const legacyRows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      { type: "task", task: { ...taskChosa, status: "legacy" }, y: 64 },
      defaultRows[3]!,
    ];
    rerender(
      <Sidebar
        categories={defaultCategories}
        levelCount={1}
        usesOutlineStorage={false}
        allowCrossParentTaskMove={false}
        rows={legacyRows}
        reorderBaseRows={legacyRows}
        scrollY={0}
        viewportHeight={256}
        rowHeight={32}
        selectedTaskIds={new Set()}
        hoveredTaskId={null}
        diffMarkedSidebar={null}
        diffMarkedMilestoneGroupId={null}
        onSelectTask={vi.fn()}
        reorderingTaskId={null}
        reorderingCategoryId={null}
        reorderingGroupId={null}
        reorderMarkerY={null}
        canEditDocument
        onPreviewTaskReorder={vi.fn()}
        onCommitTaskReorder={vi.fn()}
        onPreviewCategoryReorder={vi.fn()}
        onCommitCategoryReorder={vi.fn()}
        onPreviewGroupReorder={vi.fn()}
        onCommitGroupReorder={vi.fn()}
        onCancelReorder={vi.fn()}
        milestoneBandHeight={0}
        milestoneBandLayout={EMPTY_MILESTONE_BAND_LAYOUT}
        milestones={[]}
        memberCatalog={null}
        statuses={BUILTIN_STATUS_ITEMS}
        rowColors={null}
        colorScheme="light"
        onToggleCollapse={vi.fn()}
        onOpenTaskNote={vi.fn()}
        onTaskContextMenu={vi.fn()}
        onHierarchyContextMenu={vi.fn()}
        onMilestoneGroupContextMenu={vi.fn()}
        onToggleMilestoneGroupGuideLines={vi.fn()}
        chartLinkKind={null}
        onHierarchyDoubleClick={vi.fn()}
        today="2026-04-01"
        uiScale={1}
        sidebarWidth={260}
        preferredSidebarWidth={260}
        sidebarWidthMax={null}
        onSidebarWidthChange={vi.fn()}
        onSidebarWidthCommit={vi.fn()}
        onSidebarWidthReset={vi.fn()}
        onSidebarWidthNudge={vi.fn()}
        onWheelRows={vi.fn()}
        sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
        sidebarColumns={{ ...SIDEBAR_COLUMNS_OFF, status: true }}
        chartTopBannerHeight={0}
        explanationOverlay={null}
      />,
    );

    const chosaLegacy = taskRowByName(container, "調査");
    const badge = chosaLegacy.querySelector(".status-unknown-badge");
    expect(badge?.textContent).toBe("legacy");
    expect(badge?.getAttribute("aria-label")).toBe("一覧に無いステータス、legacy");
  });

  // feature: VIEW-01
  it("draws hierarchy guide lines for category group and last task", () => {
    const { container } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);
    const jissou = taskRowByName(container, "実装");

    const designRail = design.querySelector(".hierarchy-guide-rail");
    expect(designRail).not.toBeNull();
    expect((designRail as HTMLElement).style.getPropertyValue("--guide-step")).toBe("5");

    const designStem = design.querySelector(".hierarchy-guide-line.stem");
    expect(designStem).not.toBeNull();
    expect(guideIndex(designStem!)).toBe("0");

    const upstreamFull = upstream.querySelector(".hierarchy-guide-line.full");
    expect(upstreamFull).not.toBeNull();
    expect(guideIndex(upstreamFull!)).toBe("0");

    const upstreamStem = upstream.querySelector(".hierarchy-guide-line.stem");
    expect(upstreamStem).not.toBeNull();
    expect(guideIndex(upstreamStem!)).toBe("1");
    expect(upstream.querySelector(".hierarchy-guide-elbow")).not.toBeNull();

    const jissouHalves = [...jissou.querySelectorAll(".hierarchy-guide-line.half")];
    expect(jissouHalves.map((line) => guideIndex(line)).sort()).toEqual(["0", "1"]);
    expect(jissou.querySelector(".hierarchy-guide-elbow")).not.toBeNull();
  });
});