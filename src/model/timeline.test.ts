import { describe, expect, it } from "vitest";
import { parseDate } from "../shared/date/dates";
import { addDays } from "../shared/date/utcDays";
import {
  barColors,
  barLabelFill,
  computeTimelineRange,
  fitPxPerDayToViewport,
  fitViewAfterOpen,
  isOverdue,
  resolveTimelineOrigin,
} from "./timeline";
import type {
  Milestone,
  OutlineRoot,
  Task,
} from "../core/schedule/types";
import {
  BUILTIN_STATUS_ITEMS,
  type StatusItem,
} from "../core/catalog/statusCatalog";
import { paletteFor } from "../shared/design/palette";

describe("computeTimelineRange", () => {
  const ms: Milestone = {
    id: "b1000001-0000-4000-8000-000000000001",
    name: "中間確認",
    date: "2026-10-20",
    confidence: "committed",
    groupId: "a1000001-0000-4000-8000-000000000001",
  };

  // feature: VIEW-04
  it("uses outline task dates when categories are empty", () => {
    const outline: OutlineRoot = [
      {
        id: "f2000001-0000-4000-8000-000000000001",
        name: "北",
        children: [
          {
            id: "e2000001-0000-4000-8000-000000000001",
            name: "早い",
            start: "2026-10-01",
            end: "2026-10-04",
            assigneeIds: [],
            status: "in-progress",
            progress: 0,
            confidence: "committed",
            predecessors: [],
            milestoneId: null,
          },
          {
            id: "e2000001-0000-4000-8000-000000000006",
            name: "遅い",
            start: "2026-10-19",
            end: "2026-11-05",
            assigneeIds: [],
            status: "in-progress",
            progress: 0,
            confidence: "committed",
            predecessors: [],
            milestoneId: null,
          },
        ],
      },
    ];
    const range = computeTimelineRange([], [ms], "2026-10-15", outline);
    expect(range.timelineStart).toEqual(addDays(parseDate("2026-10-01"), -6));
    expect(range.timelineEnd).toEqual(addDays(parseDate("2026-11-05"), 7));
  });
});

describe("resolveTimelineOrigin", () => {
  const pinned = parseDate("2026-09-08");
  const pxPerDay = 22;

  // feature: EDIT-02, NAV-01
  it("keeps the origin when a later start would scroll past the left edge", () => {
    const next = resolveTimelineOrigin({
      pinnedStart: pinned,
      dataStart: parseDate("2026-09-12"),
      scrollX: 0,
      pxPerDay,
    });
    expect(next.pinnedStart.getTime()).toBe(pinned.getTime());
    expect(next.scrollX).toBe(0);
  });

  // feature: EDIT-02, NAV-01
  it("adopts a later start when the scroll can keep the same day in place", () => {
    const dataStart = parseDate("2026-09-12");
    const next = resolveTimelineOrigin({
      pinnedStart: pinned,
      dataStart,
      scrollX: 4 * pxPerDay,
      pxPerDay,
    });
    expect(next.pinnedStart.getTime()).toBe(dataStart.getTime());
    expect(next.scrollX).toBe(0);
  });

  // feature: EDIT-02, NAV-01
  it("adopts an earlier start and increases scroll", () => {
    const dataStart = parseDate("2026-09-06");
    const next = resolveTimelineOrigin({
      pinnedStart: pinned,
      dataStart,
      scrollX: 10,
      pxPerDay,
    });
    expect(next.pinnedStart.getTime()).toBe(dataStart.getTime());
    expect(next.scrollX).toBe(10 + 2 * pxPerDay);
  });
});

describe("fitViewAfterOpen", () => {
  it("returns null when viewport width is zero or negative", () => {
    expect(fitViewAfterOpen(0, 100, () => 0)).toBeNull();
    expect(fitViewAfterOpen(-1, 100, () => 0)).toBeNull();
  });

  it("fits with zero prefix days and resets scroll positions", () => {
    const baseTotalDays = 100;
    const fit = fitViewAfterOpen(800, baseTotalDays, () => 0);
    expect(fit).not.toBeNull();
    expect(fit!.scrollX).toBe(0);
    expect(fit!.scrollY).toBe(0);
    expect(fit!.pxPerDay).toBeCloseTo(800 / baseTotalDays, 1);
  });

  it("does not include prefix days unlike fit with a positive prefix", () => {
    const baseTotalDays = 100;
    const withPrefix = fitPxPerDayToViewport(800, 10, baseTotalDays, () => 0);
    const afterOpen = fitViewAfterOpen(800, baseTotalDays, () => 0);
    expect(afterOpen!.pxPerDay).toBeGreaterThan(withPrefix);
  });
});

describe("fitPxPerDayToViewport", () => {
  // feature: NAV-01, VIEW-04
  it("includes extra days when fitting to the viewport width", () => {
    const baseTotalDays = 100;
    const extraForPx = (px: number) => (px < 10 ? 5 : 0);
    const px = fitPxPerDayToViewport(800, 0, baseTotalDays, extraForPx);
    expect(px).toBeCloseTo(800 / (baseTotalDays + 5), 1);
  });

  // feature: NAV-01, VIEW-04
  it("includes prefix days before the data range when fitting", () => {
    const px = fitPxPerDayToViewport(800, 10, 100, () => 0);
    expect(px).toBeCloseTo(800 / 110, 1);
  });
});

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

describe("overdue and bar colors", () => {
  const today = "2026-01-07";

  // feature: VIEW-05
  it("marks only not-started and started overdue after end", () => {
    expect(isOverdue(task("not-started"), today, custom)).toBe(true);
    expect(isOverdue(task("in-progress"), today, custom)).toBe(true);
    expect(isOverdue(task("review"), today, custom)).toBe(true);
    expect(isOverdue(task("mystery"), today, custom)).toBe(false);
    expect(isOverdue(task("done"), today, custom)).toBe(false);
    expect(isOverdue(task("shipped"), today, custom)).toBe(false);
    expect(isOverdue(task("parked"), today, custom)).toBe(false);
  });

  // feature: VIEW-05
  it("does not mark a task ending today overdue", () => {
    expect(isOverdue(task("review", today), today, custom)).toBe(false);
  });

  // feature: VIEW-05
  it("keeps the status fill when overdue and only reddens the border", () => {
    const chart = paletteFor("light").chart;
    const normal = barColors(task("review", "2026-01-09"), today, "light", custom);
    const late = barColors(task("review"), today, "light", custom);
    expect(late.bg).toBe(normal.bg);
    expect(late.fill).toBe(normal.fill);
    expect(normal.bg).toBe("#FFF3C4");
    expect(late.border).toBe(chart.overdueOther.border);
  });

  // feature: VIEW-02
  it("chooses a readable label color from the fill", () => {
    const chart = paletteFor("light").chart;
    expect(barLabelFill(task("done"), today, "light", custom)).toBe(
      chart.barLabelOnFill,
    );
    expect(barLabelFill(task("review"), today, "light", custom)).toBe(
      chart.barLabelMuted,
    );
  });
});

