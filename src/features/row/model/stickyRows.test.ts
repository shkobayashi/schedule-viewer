import { describe, expect, it } from "vitest";
import {
  layoutStickyHeaders,
  scrollYToRevealTask,
  scrollYToShowSelectedTask,
} from "./stickyRows";
import type { SummarySpan } from "../../../features/summary-bar/model/summary";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../../model/types";

const H = 32;
const VIEWPORT = 200;

const summary: SummarySpan = {
  start: "2026-01-01",
  end: "2026-01-02",
  covered: [{ start: "2026-01-01", end: "2026-01-02" }],
};

function taskAt(index: number): Task {
  return {
    id: `task-${index}`,
    name: `task-${index}`,
    start: "2026-01-01",
    end: "2026-01-02",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

type RowSpec =
  | { kind: "category"; collapsed?: boolean }
  | { kind: "group"; collapsed?: boolean }
  | { kind: "task" };

function rowsFrom(specs: readonly RowSpec[]): VisibleRow[] {
  return specs.map((spec, index) => {
    const y = index * H;
    if (spec.kind === "category") {
      return {
        type: "category",
        id: `cat-${index}`,
        label: `cat-${index}`,
        y,
        collapsed: spec.collapsed ?? false,
        summary,
        rollupPercent: null,
      };
    }
    if (spec.kind === "group") {
      return {
        type: "group",
        id: `group-${index}`,
        categoryId: "cat",
        category: "cat",
        label: `group-${index}`,
        y,
        collapsed: spec.collapsed ?? false,
        summary,
        rollupPercent: null,
      };
    }
    return { type: "task", task: taskAt(index), y };
  });
}

/** カテゴリ2、展開グループ3、タスク10。y は index * 32。 */
const sample = rowsFrom([
  { kind: "category" },
  { kind: "group" },
  { kind: "task" },
  { kind: "task" },
  { kind: "group" },
  { kind: "task" },
  { kind: "task" },
  { kind: "task" },
  { kind: "category" },
  { kind: "group" },
  { kind: "task" },
  { kind: "task" },
  { kind: "task" },
  { kind: "task" },
  { kind: "task" },
]);

function layoutAt(scrollY: number, rows: readonly VisibleRow[] = sample, viewport = VIEWPORT) {
  return layoutStickyHeaders(rows, scrollY, H, viewport);
}

describe("layoutStickyHeaders", () => {
  // feature: NAV-01
  it("sticks nothing at the top of the list", () => {
    const layout = layoutAt(0);
    expect(layout.draws).toEqual([]);
    expect(layout.clipTop).toBe(0);
    expect(layout.hiddenIndexes).toEqual([]);
  });

  // feature: NAV-01
  it("sticks the open category as soon as scrollY is greater than zero", () => {
    const layout = layoutStickyHeaders(sample, 1, H, VIEWPORT);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.hiddenIndexes).toEqual([0, 1]);
  });

  // feature: NAV-01
  it("sticks nothing when content height equals the viewport", () => {
    const normal = layoutAt(16);
    expect(normal.draws.length).toBeGreaterThan(0);
    expect(normal.clipTop).toBe(64);
    const layout = layoutStickyHeaders(sample, 16, H, sample.length * H);
    expect(layout.draws).toEqual([]);
    expect(layout.clipTop).toBe(0);
  });

  // feature: NAV-01
  // spec: NAV-01-STICKY-CATEGORY-GROUP
  it("sticks the open category and its first group after a short scroll", () => {
    const layout = layoutAt(16);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.hiddenIndexes).toEqual([0, 1]);
  });

  // feature: NAV-01
  it("keeps those headers when the next task meets the band", () => {
    const layout = layoutAt(32);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.hiddenIndexes).toEqual([0, 1]);
    expect(sample[3].y - 32).toBe(64);
    expect(layout.hiddenIndexes).not.toContain(3);
  });

  // feature: NAV-01
  it("slides the next group into the group slot", () => {
    const layout = layoutAt(80);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 16, clipTop: 32, clipBottom: 48 },
      { index: 4, top: 48, clipTop: 48, clipBottom: 80 },
    ]);
    expect(layout.clipTop).toBe(80);
    expect(layout.hiddenIndexes).toEqual([0, 1, 4]);
  });

  // feature: NAV-01
  it("releases the finished group and keeps the next one", () => {
    const layout = layoutAt(96);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 4, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.hiddenIndexes).toEqual([0, 4]);
    expect(layout.hiddenIndexes).not.toContain(1);
    expect(layout.draws.some((draw) => draw.index === 1 || draw.index === 3)).toBe(false);
    expect(sample[5].y - 96).toBe(64);
  });

  // feature: NAV-01
  it("keeps the current headers before the next category arrives", () => {
    const layout = layoutAt(128);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 4, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.hiddenIndexes).not.toContain(8);
  });

  // feature: NAV-01
  it("swaps categories while the group stays in its slot", () => {
    const layout = layoutAt(240);
    expect(layout.draws).toEqual([
      { index: 0, top: -16, clipTop: 0, clipBottom: 16 },
      { index: 8, top: 16, clipTop: 16, clipBottom: 32 },
      { index: 4, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.hiddenIndexes).toEqual([0, 8, 4]);
  });

  // feature: NAV-01
  it("switches to the next category and group together", () => {
    const layout = layoutAt(256);
    expect(layout.draws).toEqual([
      { index: 8, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 9, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.draws.some((draw) => draw.index === 0 || draw.index === 4)).toBe(false);
    expect(layout.hiddenIndexes).not.toContain(0);
    expect(layout.hiddenIndexes).not.toContain(4);
  });

  // feature: NAV-01
  it("places the later task just below the sticky band", () => {
    const layout = layoutAt(320);
    expect(layout.draws).toEqual([
      { index: 8, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 9, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(layout.clipTop).toBe(64);
    expect(layout.hiddenIndexes).not.toContain(12);
    expect(sample[12].y - 320).toBe(64);
  });

  // feature: NAV-01
  // spec: NAV-01-STICKY-NONE-WHEN-FITS
  it("sticks nothing when the viewport is taller than the content", () => {
    const layout = layoutAt(400, sample, sample.length * H + 1);
    expect(layout.draws).toEqual([]);
    expect(layout.clipTop).toBe(0);
  });

  // feature: NAV-01
  // spec: NAV-01-STICKY-SKIP-COLLAPSED
  it("skips a collapsed group", () => {
    const rows = rowsFrom([
      { kind: "category" },
      { kind: "group", collapsed: true },
      { kind: "group" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
    ]);
    const layout = layoutStickyHeaders(rows, 80, H, VIEWPORT);
    expect(layout.draws.map((draw) => draw.index)).toEqual([0, 2]);
    expect(layout.hiddenIndexes).toEqual([0, 2]);
    expect(layout.hiddenIndexes).not.toContain(1);
  });

  // feature: NAV-01
  // spec: NAV-01-STICKY-SKIP-COLLAPSED
  it("skips a collapsed category", () => {
    const rows = rowsFrom([
      { kind: "category", collapsed: true },
      { kind: "category" },
      { kind: "group" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
    ]);
    const layout = layoutStickyHeaders(rows, 80, H, VIEWPORT);
    expect(layout.draws.map((draw) => draw.index)).toEqual([1, 2]);
    expect(layout.hiddenIndexes).not.toContain(0);
  });

  // feature: NAV-01
  it("sticks only the category when every group is collapsed", () => {
    const rows = rowsFrom([
      { kind: "category" },
      { kind: "group", collapsed: true },
      { kind: "group", collapsed: true },
      { kind: "group", collapsed: true },
    ]);
    const layout = layoutStickyHeaders(rows, 16, H, 50);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
    ]);
    expect(layout.clipTop).toBe(H);
    expect(layout.hiddenIndexes).toEqual([0]);
  });

  // feature: NAV-01
  it("returns no draws for an empty list", () => {
    const layout = layoutStickyHeaders([], 10, H, VIEWPORT);
    expect(layout.draws).toEqual([]);
    expect(layout.clipTop).toBe(0);
  });
});

type HierarchySpec = {
  levelIndex: number;
  depth: number;
  ancestorIds: string[];
  rowKind: "top" | "middle" | "taskParent";
  collapsed?: boolean;
  alsoTaskParent?: boolean;
};

function hierarchyRowsFrom(
  specs: readonly (HierarchySpec | { kind: "task" })[],
): VisibleRow[] {
  const rows: VisibleRow[] = [];
  for (let index = 0; index < specs.length; index += 1) {
    const spec = specs[index]!;
    const y = index * H;
    if ("kind" in spec && spec.kind === "task") {
      rows.push({ type: "task", task: taskAt(index), y });
      continue;
    }
    const h = spec as HierarchySpec;
    rows.push({
      type: "hierarchy",
      id: `h-${index}`,
      label: `h-${index}`,
      y,
      collapsed: h.collapsed ?? false,
      summary,
      rollupPercent: null,
      levelIndex: h.levelIndex,
      depth: h.depth,
      rowKind: h.rowKind,
      ancestorIds: h.ancestorIds,
      alsoTaskParent: h.alsoTaskParent ?? false,
    });
  }
  return rows;
}

/** 4段見出し + 各段に子。深いタスクは index 8。 */
const hierarchyDeep = hierarchyRowsFrom([
  { levelIndex: 0, depth: 0, ancestorIds: [], rowKind: "top" },
  { levelIndex: 1, depth: 1, ancestorIds: ["h-0"], rowKind: "middle" },
  { levelIndex: 2, depth: 2, ancestorIds: ["h-0", "h-1"], rowKind: "middle" },
  { levelIndex: 3, depth: 3, ancestorIds: ["h-0", "h-1", "h-2"], rowKind: "taskParent" },
  { kind: "task" },
  { kind: "task" },
  { levelIndex: 1, depth: 1, ancestorIds: ["h-0"], rowKind: "middle" },
  { levelIndex: 2, depth: 2, ancestorIds: ["h-0", "h-6"], rowKind: "middle" },
  { levelIndex: 3, depth: 3, ancestorIds: ["h-0", "h-6", "h-7"], rowKind: "taskParent" },
  { kind: "task" },
]);

describe("layoutStickyHeaders (hierarchy)", () => {
  // feature: NAV-01
  it("sticks the top hierarchy header at scrollY zero", () => {
    const layout = layoutStickyHeaders(hierarchyDeep, 0, H, VIEWPORT);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
    ]);
    expect(layout.clipTop).toBe(32);
  });

  // feature: NAV-01
  it("keeps clip edges on every stuck ancestor header", () => {
    const layout = layoutStickyHeaders(hierarchyDeep, 128, H, VIEWPORT);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 32, clipTop: 32, clipBottom: 64 },
      { index: 2, top: 64, clipTop: 64, clipBottom: 96 },
      { index: 3, top: 96, clipTop: 96, clipBottom: 128 },
    ]);
    expect(layout.clipTop).toBe(128);
  });

  // feature: NAV-01
  // spec: NAV-01-STICKY-OUTLINE-ANCESTORS
  it("sticks all ancestor headers when scrolled into a deep task", () => {
    const scrollY = 128;
    const layout = layoutStickyHeaders(hierarchyDeep, scrollY, H, VIEWPORT);
    expect(layout.draws.map((draw) => draw.index)).toEqual([0, 1, 2, 3]);
    expect(layout.clipTop).toBe(4 * H);
    expect(layout.hiddenIndexes).toEqual([0, 1, 2, 3]);
  });

  // feature: NAV-01
  it("sticks a single heading level when outline has one header row", () => {
    const rows = hierarchyRowsFrom([
      { levelIndex: 0, depth: 0, ancestorIds: [], rowKind: "top", alsoTaskParent: true },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
    ]);
    const layout = layoutStickyHeaders(rows, 16, H, VIEWPORT);
    expect(layout.draws.map((draw) => draw.index)).toEqual([0]);
    expect(layout.clipTop).toBe(H);
  });

  // feature: NAV-01
  it("slides the next sibling into its level slot", () => {
    const scrollY = 144;
    const layout = layoutStickyHeaders(hierarchyDeep, scrollY, H, VIEWPORT);
    expect(layout.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 16, clipTop: 32, clipBottom: 48 },
      { index: 6, top: 48, clipTop: 48, clipBottom: 80 },
      { index: 2, top: 64, clipTop: 64, clipBottom: 96 },
      { index: 3, top: 96, clipTop: 96, clipBottom: 128 },
    ]);
    expect(layout.clipTop).toBe(4 * H);
    expect(layout.hiddenIndexes).toEqual([0, 1, 6, 2, 3]);
  });

  // feature: NAV-01
  // spec: NAV-01-STICKY-SKIP-COLLAPSED
  it("skips a collapsed hierarchy header", () => {
    const rows = hierarchyRowsFrom([
      { levelIndex: 0, depth: 0, ancestorIds: [], rowKind: "top" },
      { levelIndex: 1, depth: 1, ancestorIds: ["h-0"], rowKind: "middle", collapsed: true },
      { levelIndex: 1, depth: 1, ancestorIds: ["h-0"], rowKind: "middle" },
      { levelIndex: 2, depth: 2, ancestorIds: ["h-0", "h-2"], rowKind: "taskParent" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
      { kind: "task" },
    ]);
    const layout = layoutStickyHeaders(rows, 80, H, VIEWPORT);
    expect(layout.draws.map((draw) => draw.index)).toEqual([0, 2]);
    expect(layout.hiddenIndexes).not.toContain(1);
  });

  // feature: NAV-01, EDIT-01, EDIT-14
  // spec: NAV-01-REVEAL-UNDER-STICKY
  it("places a task just below the full sticky band", () => {
    const taskY = hierarchyDeep[9].y;
    const scrollY = scrollYToRevealTask(hierarchyDeep, taskY, H, VIEWPORT);
    const layout = layoutStickyHeaders(hierarchyDeep, scrollY, H, VIEWPORT);
    expect(taskY - scrollY).toBeGreaterThanOrEqual(layout.clipTop);
    expect(taskY - scrollY).toBe(layout.clipTop);
  });
});

describe("scrollYToRevealTask", () => {
  // feature: NAV-01, EDIT-01, EDIT-14
  it("scrolls a task to just under the sticky headers", () => {
    expect(scrollYToRevealTask(sample, 64, H, VIEWPORT)).toBe(0);
    expect(scrollYToRevealTask(sample, 96, H, VIEWPORT)).toBe(32);
    expect(scrollYToRevealTask(sample, 384, H, VIEWPORT)).toBe(320);
  });

  // feature: NAV-01, EDIT-01, EDIT-14
  it("returns the task offset when the list fits", () => {
    expect(scrollYToRevealTask(sample, 96, H, sample.length * H + 40)).toBe(96);
    expect(scrollYToRevealTask(sample, 0, H, sample.length * H + 40)).toBe(0);
  });

  // feature: NAV-01, EDIT-01, EDIT-14
  it("returns a concrete scrollY that places the hierarchy task on the sticky band", () => {
    const taskY = hierarchyDeep[9].y;
    expect(taskY).toBe(288);
    expect(scrollYToRevealTask(hierarchyDeep, taskY, H, VIEWPORT)).toBe(160);
  });
});

describe("scrollYToShowSelectedTask", () => {
  // feature: EDIT-01, NAV-01
  // spec: NAV-01-SELECT-REVEAL
  it("keeps scroll when the task row is already visible", () => {
    const scrollY = 120;
    const taskY = 160;
    expect(scrollYToShowSelectedTask(sample, taskY, H, VIEWPORT, scrollY)).toBe(
      scrollY,
    );
  });

  // feature: EDIT-01, NAV-01
  it("reveals a task hidden above like scrollYToRevealTask", () => {
    const scrollY = 200;
    const taskY = 96;
    expect(scrollYToShowSelectedTask(sample, taskY, H, VIEWPORT, scrollY)).toBe(
      scrollYToRevealTask(sample, taskY, H, VIEWPORT),
    );
    expect(scrollYToShowSelectedTask(sample, taskY, H, VIEWPORT, scrollY)).toBe(32);
  });

  // feature: EDIT-01, NAV-01
  // spec: NAV-01-SELECT-REVEAL
  it("scrolls down only until the row bottom fits", () => {
    const scrollY = 0;
    const taskY = 384;
    const expected = scrollYToShowSelectedTask(sample, taskY, H, VIEWPORT, scrollY);
    expect(expected).toBe(216);
    expect(taskY - expected).toBe(168);
    const layout = layoutStickyHeaders(sample, expected, H, VIEWPORT);
    expect(layout.clipTop).toBe(64);
  });

  // feature: EDIT-01, NAV-01
  it("returns current scroll when the row list is empty", () => {
    expect(scrollYToShowSelectedTask([], 96, H, VIEWPORT, 40)).toBe(40);
  });

  // feature: EDIT-01, NAV-01
  it("clamps scroll to zero when the list fits the viewport", () => {
    expect(scrollYToShowSelectedTask(sample, 96, H, 520, 999)).toBe(0);
  });

  // feature: EDIT-01, NAV-01
  it("reveals with scrollYToRevealTask when a row is taller than the viewport", () => {
    expect(scrollYToShowSelectedTask(sample, 96, H, 20, 200)).toBe(32);
    expect(scrollYToRevealTask(sample, 96, H, 20)).toBe(32);
  });
});
