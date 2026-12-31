import { describe, expect, it } from "vitest";
import {
  BUILTIN_STATUS_ITEMS,
  type StatusItem,
} from "../../../core/catalog/statusCatalog";
import type { Task } from "../../../core/schedule/types";
import { lightningDate } from "./lightningDate";

const review: StatusItem = {
  id: "review",
  name: "確認待ち",
  color: {
    light: { bg: "#FFF3C4", border: "#B58900" },
    dark: { bg: "#4a4020", border: "#d9b43a" },
  },
  role: "started",
  description: "作業は終わり、確認を待っている。",
};
const shipped: StatusItem = {
  id: "shipped",
  name: "出荷済み",
  color: {
    light: { bg: "#D6F0E0", border: "#2f7d57" },
    dark: { bg: "#254434", border: "#5fbf8f" },
  },
  role: "done",
  description: "出荷した。",
};
const parked: StatusItem = {
  id: "parked",
  name: "保留",
  color: {
    light: { bg: "#E2E6ED", border: "#7d8799" },
    dark: { bg: "#454b5c", border: "#8a94a6" },
  },
  role: "unmanaged",
  description: "進捗を追わない。",
};
const custom = [...BUILTIN_STATUS_ITEMS, review, shipped, parked];

function task(
  status: string,
  end = "2026-01-05",
  start = "2026-01-01",
  progress = 0,
): Task {
  return {
    id: `t-${status}-${end}`,
    name: status,
    start,
    end,
    assigneeIds: [],
    status,
    progress,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

describe("lightningDate", () => {
  const today = "2026-01-07";

  // feature: VIEW-07
  // spec: VIEW-07-FOLD-ROLE-PERIOD
  it("folds by role and period", () => {
    const before = { start: "2026-01-10", end: "2026-01-20" };
    const during = { start: "2026-01-01", end: "2026-01-10" };
    const after = { start: "2026-01-01", end: "2026-01-05" };

    expect(
      lightningDate({ ...task("not-started"), ...before }, today, custom),
    ).toBe(today);
    expect(
      lightningDate({ ...task("not-started"), ...during }, today, custom),
    ).toBe("2026-01-01");
    expect(
      lightningDate({ ...task("not-started"), ...after }, today, custom),
    ).toBe("2026-01-05");

    expect(lightningDate({ ...task("in-progress"), ...before }, today, custom)).toBe(
      "2026-01-10",
    );
    expect(lightningDate({ ...task("in-progress"), ...during }, today, custom)).toBe(
      today,
    );
    expect(lightningDate({ ...task("in-progress"), ...after }, today, custom)).toBe(
      "2026-01-05",
    );

    expect(lightningDate({ ...task("done"), ...before }, today, custom)).toBe(
      "2026-01-20",
    );
    expect(lightningDate({ ...task("done"), ...during }, today, custom)).toBe(
      "2026-01-10",
    );
    expect(lightningDate({ ...task("done"), ...after }, today, custom)).toBe(today);

    expect(lightningDate({ ...task("parked"), ...before }, today, custom)).toBe(
      today,
    );
    expect(lightningDate({ ...task("parked"), ...during }, today, custom)).toBe(
      today,
    );
    expect(lightningDate({ ...task("parked"), ...after }, today, custom)).toBe(
      today,
    );
  });

  // feature: VIEW-07
  // spec: VIEW-07-UNKNOWN-TODAY
  it("keeps unknown ids at today in every period", () => {
    expect(lightningDate(task("mystery"), today, custom)).toBe(today);
    expect(
      lightningDate(
        { ...task("mystery"), start: "2026-01-10", end: "2026-01-20" },
        today,
        custom,
      ),
    ).toBe(today);
    expect(
      lightningDate(
        { ...task("mystery"), start: "2026-01-01", end: "2026-01-10" },
        today,
        custom,
      ),
    ).toBe(today);
  });

  // feature: VIEW-07
  // spec: VIEW-07-IGNORE-PROGRESS
  it("ignores progress", () => {
    const t = task("in-progress");
    expect(lightningDate(t, today, custom)).toBe("2026-01-05");
    const withProgress = { ...t, progress: 10 } as typeof t & { progress: number };
    expect(lightningDate(withProgress, today, custom)).toBe("2026-01-05");
  });

  // feature: VIEW-07
  // spec: VIEW-07-FUTURE-START
  it("folds started tasks with a future start to the start date", () => {
    const future = { ...task("in-progress", "2026-02-01"), start: "2026-01-20" };
    expect(lightningDate(future, today, custom)).toBe("2026-01-20");
  });

  // feature: VIEW-07
  // spec: VIEW-07-END-TODAY
  it("does not place lightning past end when end is today", () => {
    const base = { start: "2026-01-01", end: today };
    expect(
      lightningDate({ ...task("not-started", today), ...base }, today, custom),
    ).toBe("2026-01-01");
    expect(
      lightningDate({ ...task("in-progress", today), ...base }, today, custom),
    ).toBe(today);
    expect(lightningDate({ ...task("done", today), ...base }, today, custom)).toBe(
      today,
    );
    expect(
      lightningDate({ ...task("parked", today), ...base }, today, custom),
    ).toBe(today);
    expect(
      lightningDate({ ...task("mystery", today), ...base }, today, custom),
    ).toBe(today);
  });
});