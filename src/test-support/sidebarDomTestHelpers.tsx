// 責務: Sidebar の DOM 単体試験向けに、描画と行探索の補助を提供する。
import { render } from "@testing-library/react";
import { beforeAll, expect, vi } from "vitest";
import type { MilestoneBandLayout } from "../features/milestone/model/milestoneBandLayout";
import { BUILTIN_STATUS_ITEMS } from "../core/catalog/statusCatalog";
import type { ExplanationOverlayState } from "../features/explain/model/explainOverlay";
import type {
  Category,
  Milestone,
  ScheduleId,
  Task,
} from "../core/schedule/types";
import type { VisibleRow } from "../features/row/model/visibleRow";
import type { SidebarColumnsPreference } from "../features/settings/model/viewPreferences";
import { SidebarRowReorderHost } from "./sidebarRowReorderHost";

export const CAT_ID = "11111111-1111-4111-8111-111111111101" as ScheduleId;
export const GROUP_ID = "22222222-2222-4222-8222-222222222201" as ScheduleId;
export const TASK_CHOSA_ID = "33333333-3333-4333-8333-333333333301" as ScheduleId;
export const TASK_JISSO_ID = "44444444-4444-4444-8444-444444444401" as ScheduleId;
export const HIERARCHY_ID = "55555555-5555-4555-8555-555555555501" as ScheduleId;
export const MILESTONE_ID = "66666666-6666-4666-8666-666666666601" as ScheduleId;
export const MILESTONE_GROUP_ID = "77777777-7777-4777-8777-777777777701" as ScheduleId;

export const EMPTY_MILESTONE_BAND_LAYOUT: MilestoneBandLayout = {
  blocks: [],
  totalHeight: 0,
  centerYById: new Map(),
  displayLabels: new Map(),
};

export const SIDEBAR_COLUMNS_OFF: SidebarColumnsPreference = {
  start: false,
  end: false,
  duration: false,
  progress: false,
  status: false,
};

export const SIDEBAR_COLUMNS_ALL: SidebarColumnsPreference = {
  start: true,
  end: true,
  duration: true,
  progress: true,
  status: true,
};

export function task(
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

export const taskChosa = task(TASK_CHOSA_ID, "調査", {
  progress: 25,
  status: "in-progress",
});

export const taskJissou = task(TASK_JISSO_ID, "実装", {
  progress: 70,
  status: "not-started",
});

export const defaultCategories: Category[] = [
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

export const defaultRows: VisibleRow[] = [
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

export type RenderSidebarOptions = {
  rows?: VisibleRow[];
  reorderBaseRows?: VisibleRow[];
  today?: string;
  sidebarColumns?: SidebarColumnsPreference;
  milestones?: Milestone[];
  explanationOverlay?: ExplanationOverlayState | null;
  levelCount?: number;
  usesOutlineStorage?: boolean;
  onOpenTaskNote?: (taskId: ScheduleId) => void;
  scrollY?: number;
  viewportHeight?: number;
  rowHeight?: number;
  uiScale?: number;
  sidebarWidth?: number;
  preferredSidebarWidth?: number;
  categories?: Category[];
  reorderingTaskId?: ScheduleId | null;
  reorderingCategoryId?: ScheduleId | null;
  reorderingGroupId?: ScheduleId | null;
  onSidebarWidthChange?: (unscaled: number) => void;
  onSidebarWidthCommit?: () => void;
  onSidebarWidthReset?: () => void;
  onSidebarWidthNudge?: (delta: number) => void;
  onPreviewTaskReorder?: (
    taskId: ScheduleId,
    targetGroupId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCommitTaskReorder?: (
    taskId: ScheduleId,
    targetGroupId: ScheduleId,
    insertIndex: number,
  ) => void;
  onPreviewCategoryReorder?: (categoryId: ScheduleId, insertIndex: number) => void;
  onCommitCategoryReorder?: (categoryId: ScheduleId, insertIndex: number) => void;
  onPreviewGroupReorder?: (
    groupId: ScheduleId,
    targetCategoryId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCommitGroupReorder?: (
    groupId: ScheduleId,
    targetCategoryId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCancelReorder?: () => void;
  onWheelRows?: (event: WheelEvent) => void;
  onSelectTask?: (
    taskId: ScheduleId,
    mod: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
  ) => void;
  onHierarchyDoubleClick?: (
    kind: "category" | "group" | "outline",
    id: ScheduleId,
  ) => void;
};

export function sidebarElement(options: RenderSidebarOptions = {}) {
  const rows = options.rows ?? defaultRows;
  const reorderBaseRows = options.reorderBaseRows ?? rows;

  return (
    <SidebarRowReorderHost
      categories={options.categories ?? defaultCategories}
      levelCount={options.levelCount ?? 1}
      usesOutlineStorage={options.usesOutlineStorage ?? false}
      allowCrossParentTaskMove={false}
      rows={rows}
      reorderBaseRows={reorderBaseRows}
      scrollY={options.scrollY ?? 0}
      viewportHeight={options.viewportHeight ?? 256}
      rowHeight={options.rowHeight ?? 32}
      selectedTaskIds={new Set()}
      hoveredTaskId={null}
      diffMarkedSidebar={null}
      diffMarkedMilestoneGroupId={null}
      onSelectTask={options.onSelectTask ?? vi.fn()}
      reorderingTaskId={options.reorderingTaskId ?? null}
      reorderingCategoryId={options.reorderingCategoryId ?? null}
      reorderingGroupId={options.reorderingGroupId ?? null}
      reorderMarkerY={null}
      canEditDocument
      onPreviewTaskReorder={options.onPreviewTaskReorder ?? vi.fn()}
      onCommitTaskReorder={options.onCommitTaskReorder ?? vi.fn()}
      onPreviewCategoryReorder={options.onPreviewCategoryReorder ?? vi.fn()}
      onCommitCategoryReorder={options.onCommitCategoryReorder ?? vi.fn()}
      onPreviewGroupReorder={options.onPreviewGroupReorder ?? vi.fn()}
      onCommitGroupReorder={options.onCommitGroupReorder ?? vi.fn()}
      onCancelReorder={options.onCancelReorder ?? vi.fn()}
      milestoneBandHeight={0}
      milestoneBandLayout={EMPTY_MILESTONE_BAND_LAYOUT}
      milestones={options.milestones ?? []}
      memberCatalog={null}
      statuses={BUILTIN_STATUS_ITEMS}
      rowColors={null}
      colorScheme="light"
      onToggleCollapse={vi.fn()}
      onOpenTaskNote={options.onOpenTaskNote ?? vi.fn()}
      onTaskContextMenu={vi.fn()}
      onHierarchyContextMenu={vi.fn()}
      onMilestoneGroupContextMenu={vi.fn()}
      onToggleMilestoneGroupGuideLines={vi.fn()}
      chartLinkKind={null}
      onHierarchyDoubleClick={options.onHierarchyDoubleClick ?? vi.fn()}
      today={options.today ?? "2026-04-01"}
      uiScale={options.uiScale ?? 1}
      sidebarWidth={options.sidebarWidth ?? 260}
      preferredSidebarWidth={options.preferredSidebarWidth ?? 260}
      sidebarWidthMax={null}
      onSidebarWidthChange={options.onSidebarWidthChange ?? vi.fn()}
      onSidebarWidthCommit={options.onSidebarWidthCommit ?? vi.fn()}
      onSidebarWidthReset={options.onSidebarWidthReset ?? vi.fn()}
      onSidebarWidthNudge={options.onSidebarWidthNudge ?? vi.fn()}
      onWheelRows={options.onWheelRows ?? vi.fn()}
      sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
      sidebarColumns={options.sidebarColumns ?? SIDEBAR_COLUMNS_OFF}
      chartTopBannerHeight={0}
      explanationOverlay={options.explanationOverlay ?? null}
    />
  );
}

const RENDER_SIDEBAR_CALLBACK_KEYS = [
  "onOpenTaskNote",
  "onSidebarWidthChange",
  "onSidebarWidthCommit",
  "onSidebarWidthReset",
  "onSidebarWidthNudge",
  "onPreviewTaskReorder",
  "onCommitTaskReorder",
  "onPreviewCategoryReorder",
  "onCommitCategoryReorder",
  "onPreviewGroupReorder",
  "onCommitGroupReorder",
  "onCancelReorder",
  "onWheelRows",
  "onSelectTask",
  "onHierarchyDoubleClick",
] as const satisfies readonly (keyof RenderSidebarOptions)[];

export function renderSidebar(options: RenderSidebarOptions = {}) {
  const rows = options.rows ?? defaultRows;
  const reorderBaseRows = options.reorderBaseRows ?? rows;
  const callbacks: Pick<RenderSidebarOptions, (typeof RENDER_SIDEBAR_CALLBACK_KEYS)[number]> =
    {};
  for (const key of RENDER_SIDEBAR_CALLBACK_KEYS) {
    callbacks[key] = (options[key] ?? vi.fn()) as never;
  }
  const resolvedOptions: RenderSidebarOptions = { ...options, rows, reorderBaseRows, ...callbacks };

  const view = render(sidebarElement(resolvedOptions));

  const rerenderSidebar = (next: RenderSidebarOptions = {}) => {
    const merged: RenderSidebarOptions = { ...resolvedOptions, ...next };
    for (const key of RENDER_SIDEBAR_CALLBACK_KEYS) {
      if (next[key] === undefined) merged[key] = callbacks[key] as never;
    }
    Object.assign(resolvedOptions, merged);
    view.rerender(sidebarElement(merged));
  };

  return { ...view, ...callbacks, rows, rerenderSidebar };
}

export function categoryRow(container: HTMLElement): HTMLElement {
  const row = container.querySelector(".sidebar-row.category");
  expect(row).not.toBeNull();
  return row as HTMLElement;
}

export function groupRow(container: HTMLElement): HTMLElement {
  const row = container.querySelector(".sidebar-row.group");
  expect(row).not.toBeNull();
  return row as HTMLElement;
}

export function hierarchyOutlineRow(container: HTMLElement): HTMLElement {
  const row = container.querySelector(".sidebar-row.hierarchy");
  expect(row).not.toBeNull();
  return row as HTMLElement;
}

export function taskRowByName(container: HTMLElement, name: string): HTMLElement {
  for (const row of container.querySelectorAll(".sidebar-row.task")) {
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === name) return row as HTMLElement;
  }
  throw new Error(`task row missing: ${name}`);
}

export function rollupText(row: HTMLElement): string | null {
  return row.querySelector(".row-rollup-percent")?.textContent ?? null;
}

export function guideIndex(line: Element): string {
  return (line as HTMLElement).style.getPropertyValue("--guide-index");
}