// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { SummarySpan } from "../../../features/summary-bar/model/summary";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../../model/types";
import { useStickyRowLayout } from "./useStickyRowLayout";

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

function layoutWithScrollY(scrollY: number) {
  return renderHook(() =>
    useStickyRowLayout({
      rows: sample,
      scrollY,
      rowHeight: H,
      viewportHeight: VIEWPORT,
    }),
  );
}

describe("useStickyRowLayout", () => {
  // feature: NAV-01
  it("returns empty sticky layout at the top of the list", () => {
    const { result } = layoutWithScrollY(0);
    expect(result.current.draws).toEqual([]);
    expect(result.current.hiddenIndexes).toEqual([]);
    expect(result.current.clipTop).toBe(0);
  });

  // feature: NAV-01
  // spec: NAV-01-STICKY-CATEGORY-GROUP
  it("returns concrete sticky draws after a short scroll", () => {
    const { result } = layoutWithScrollY(16);
    expect(result.current.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 32, clipTop: 32, clipBottom: 64 },
    ]);
    expect(result.current.hiddenIndexes).toEqual([0, 1]);
    expect(result.current.clipTop).toBe(64);
  });

  // feature: NAV-01
  it("returns concrete sliding group draws at scrollY 80", () => {
    const { result } = layoutWithScrollY(80);
    expect(result.current.draws).toEqual([
      { index: 0, top: 0, clipTop: 0, clipBottom: 32 },
      { index: 1, top: 16, clipTop: 32, clipBottom: 48 },
      { index: 4, top: 48, clipTop: 48, clipBottom: 80 },
    ]);
    expect(result.current.hiddenIndexes).toEqual([0, 1, 4]);
    expect(result.current.clipTop).toBe(80);
  });
});