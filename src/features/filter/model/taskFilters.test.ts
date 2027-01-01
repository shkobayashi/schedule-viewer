import { describe, expect, it } from "vitest";
import { relaxFiltersForNewTask, taskMatchesFilter } from "./taskFilters";
import type { Task } from "../../../core/schedule/types";
import { NO_MILESTONE_FILTER, UNASSIGNED_FILTER } from "./scheduleFilters";
import type { ScheduleFilters } from "./scheduleFilters";
import {
  BUILTIN_STATUS_ITEMS,
  type StatusItem,
} from "../../../core/catalog/statusCatalog";
import { DEFAULT_FILTERS } from "./filterChips";

const baseTask: Task = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Alpha",
  start: "2026-01-01",
  end: "2026-01-02",
  assigneeIds: [],
  status: "not-started",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
};

const milestoneId = "00000000-0000-4000-8000-000000000099";

const filters: ScheduleFilters = {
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

describe("taskMatchesFilter noteSearch", () => {
  // feature: FILTER-02, FILTER-09
  it("matches note substring independently of name", () => {
    const task = { ...baseTask, note: "補足のキーワード" };
    expect(
      taskMatchesFilter(
        task,
        { ...filters, noteSearch: "キーワード" },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        task,
        { ...filters, noteSearch: "キーワード", search: "nomatch" },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });

  // feature: FILTER-02
  it("excludes tasks without note when noteSearch is set", () => {
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, noteSearch: "x" },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });
});

describe("taskMatchesFilter milestone", () => {
  // feature: FILTER-07
  it("matches task linked to selected milestone id", () => {
    const task = { ...baseTask, milestoneId };
    expect(
      taskMatchesFilter(
        task,
        { ...filters, milestone: milestoneId },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, milestone: milestoneId },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });

  // feature: FILTER-07
  it("keeps only tasks without milestone when filter is none", () => {
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, milestone: NO_MILESTONE_FILTER },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, milestoneId },
        { ...filters, milestone: NO_MILESTONE_FILTER },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
  });
});

describe("taskMatchesFilter tag", () => {
  // feature: FILTER-12
  it("keeps tasks with no tag when none are selected", () => {
    expect(taskMatchesFilter(baseTask, filters, "2026-01-01", null)).toBe(true);
  });

  // feature: FILTER-12
  it("keeps only tasks that have any selected tag", () => {
    const taggedA = { ...baseTask, tags: ["説明"] };
    const taggedB = { ...baseTask, id: "b", tags: ["共有"] };
    const both = { ...baseTask, id: "c", tags: ["説明", "共有"] };
    const selected = { ...filters, tags: ["説明", "共有"] };
    expect(taskMatchesFilter(taggedA, selected, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(taggedB, selected, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(both, selected, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(baseTask, selected, "2026-01-01", null)).toBe(
      false,
    );
    expect(
      taskMatchesFilter(taggedA, { ...filters, tags: ["共有"] }, "2026-01-01", null),
    ).toBe(false);
  });

  // feature: FILTER-12
  it("filters by the literal tag name all", () => {
    const tagged = { ...baseTask, tags: ["all"] };
    expect(
      taskMatchesFilter(tagged, { ...filters, tags: ["all"] }, "2026-01-01", null),
    ).toBe(true);
    expect(
      taskMatchesFilter(baseTask, { ...filters, tags: ["all"] }, "2026-01-01", null),
    ).toBe(false);
  });

  // feature: FILTER-12
  it("hides untagged tasks when every file tag is selected", () => {
    const tagged = { ...baseTask, tags: ["a"] };
    const allTags = { ...filters, tags: ["a", "b"] };
    expect(taskMatchesFilter(tagged, allTags, "2026-01-01", null)).toBe(true);
    expect(taskMatchesFilter(baseTask, allTags, "2026-01-01", null)).toBe(false);
  });
});

describe("taskMatchesFilter confidence", () => {
  // feature: FILTER-10
  it("keeps only the selected confidence", () => {
    expect(
      taskMatchesFilter(
        { ...baseTask, confidence: "tentative" },
        { ...filters, confidence: "tentative" },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, confidence: "tentative" },
        "2026-01-01",
        null,
      ),
    ).toBe(false);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, confidence: "committed" },
        "2026-01-01",
        null,
      ),
    ).toBe(true);
  });
});

describe("taskMatchesFilter explainTaskIds", () => {
  const explainIds = new Set([baseTask.id]);
  const catalog = new Map([
    ["member-1", { id: "member-1", name: "佐藤" }],
  ]);

  it("keeps only listed ids and ignores user filters and lineage", () => {
    const other: Task = {
      ...baseTask,
      id: "00000000-0000-4000-8000-000000000002",
    };
    const lineage = new Set([other.id]);
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, assignee: "member-1" },
        "2026-01-01",
        catalog,
        undefined,
        lineage,
        undefined,
        undefined,
        explainIds,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        other,
        { ...filters, assignee: "all" },
        "2026-01-01",
        null,
        undefined,
        null,
        undefined,
        undefined,
        explainIds,
      ),
    ).toBe(false);
  });
});

describe("taskMatchesFilter assignee", () => {
  const catalog = new Map([
    ["member-1", { id: "member-1", name: "佐藤" }],
    ["member-2", { id: "member-2", name: "田中" }],
  ]);

  // feature: FILTER-03
  it("matches when selected member is anywhere in assigneeIds", () => {
    const multi = { ...baseTask, assigneeIds: ["member-2", "member-1"] };
    expect(
      taskMatchesFilter(
        multi,
        { ...filters, assignee: "member-1" },
        "2026-01-01",
        catalog,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, assigneeIds: ["member-2"] },
        { ...filters, assignee: "member-1" },
        "2026-01-01",
        catalog,
      ),
    ).toBe(false);
  });

  // feature: FILTER-03
  it("unassigned filter keeps empty and unknown-only tasks", () => {
    expect(
      taskMatchesFilter(
        baseTask,
        { ...filters, assignee: UNASSIGNED_FILTER },
        "2026-01-01",
        catalog,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, assigneeIds: ["ghost"] },
        { ...filters, assignee: UNASSIGNED_FILTER },
        "2026-01-01",
        catalog,
      ),
    ).toBe(true);
    expect(
      taskMatchesFilter(
        { ...baseTask, assigneeIds: ["ghost", "member-1"] },
        { ...filters, assignee: UNASSIGNED_FILTER },
        "2026-01-01",
        catalog,
      ),
    ).toBe(false);
  });
});

const addedTask: Task = {
  id: "00000000-0000-4000-8000-000000000010",
  name: "新しい作業",
  start: "2026-09-30",
  end: "2026-10-01",
  assigneeIds: [],
  status: "not-started",
  progress: 0,
  confidence: "tentative",
  predecessors: [],
  milestoneId: null,
};

describe("relaxFiltersForNewTask", () => {
  // feature: EDIT-08, EDIT-14
  it("relaxes filters that would hide a newly added task", () => {
    const next = relaxFiltersForNewTask(
      {
        assignee: "member-1",
        status: "done",
        confidence: "committed",
        overdue: "overdue",
        relation: "broken",
        milestone: milestoneId,
        tags: ["説明"],
        search: " 別の名前",
        noteSearch: "メモ",
      },
      addedTask,
      "2026-09-30",
      null,
    );
    expect(next).toEqual({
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
    });
    expect(
      relaxFiltersForNewTask(
        { ...filters, status: "in-progress", tags: ["説明"] },
        addedTask,
        "2026-09-30",
        null,
      ).status,
    ).toBe("all");
  });

  // feature: EDIT-08, FILTER-01
  it("keeps a search when only surrounding spaces differ", () => {
    expect(
      relaxFiltersForNewTask(
        { ...filters, search: "  新しい  " },
        addedTask,
        "2026-09-30",
        null,
      ).search,
    ).toBe("  新しい  ");
  });

  // feature: EDIT-08
  it("keeps filters that still show a newly added task", () => {
    const kept: ScheduleFilters = {
      assignee: UNASSIGNED_FILTER,
      status: "not-started",
      confidence: "tentative",
      overdue: "all",
      relation: "all",
      milestone: NO_MILESTONE_FILTER,
      tags: [],
      search: "新しい",
      noteSearch: "",
      fieldFilters: {},
    };
    expect(
      relaxFiltersForNewTask(kept, addedTask, "2026-09-30", null),
    ).toEqual(kept);
    expect(
      relaxFiltersForNewTask(
        { ...filters, status: "not-done", overdue: "overdue" },
        { ...addedTask, end: "2026-09-01" },
        "2026-09-30",
        null,
      ),
    ).toMatchObject({ status: "not-done", overdue: "overdue" });
  });

  // feature: EDIT-14, FILTER-10
  it("keeps filters that match the duplicated task", () => {
    const copy: Task = {
      ...addedTask,
      name: "確定の複製",
      assigneeIds: ["member-1"],
      status: "in-progress",
      confidence: "committed",
      milestoneId,
      note: "引き継ぎ",
      end: "2026-09-01",
    };
    const kept: ScheduleFilters = {
      assignee: "member-1",
      status: "in-progress",
      confidence: "committed",
      overdue: "overdue",
      relation: "broken",
      milestone: milestoneId,
      tags: [],
      search: "複製",
      noteSearch: "引き継",
      fieldFilters: {},
    };
    expect(
      relaxFiltersForNewTask(
        kept,
        copy,
        "2026-09-30",
        null,
        new Set([copy.id]),
      ),
    ).toEqual(kept);
    expect(
      relaxFiltersForNewTask(
        { ...filters, confidence: "tentative", noteSearch: "無い" },
        copy,
        "2026-09-30",
        null,
      ),
    ).toMatchObject({ confidence: "all", tags: [], noteSearch: "" });
  });

  // feature: FILTER-12, EDIT-14
  it("keeps tag filter when the duplicated task has that tag", () => {
    const copy: Task = {
      ...addedTask,
      tags: ["共有"],
    };
    expect(
      relaxFiltersForNewTask(
        { ...filters, tags: ["共有"] },
        copy,
        "2026-09-30",
        null,
        new Set([copy.id]),
      ).tags,
    ).toEqual(["共有"]);
  });

  // feature: FILTER-12, EDIT-14
  it("keeps all selected tags when duplicated task matches one of them", () => {
    const copy: Task = {
      ...addedTask,
      tags: ["共有"],
    };
    expect(
      relaxFiltersForNewTask(
        { ...filters, tags: ["共有", "説明"] },
        copy,
        "2026-09-30",
        null,
        new Set([copy.id]),
      ).tags,
    ).toEqual(["共有", "説明"]);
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

describe("status filter", () => {
  const today = "2026-01-07";
  const filters = (status: string) => ({ ...DEFAULT_FILTERS, status });

  // feature: FILTER-04
  it("drops only done items for not-done", () => {
    expect(
      taskMatchesFilter(task("shipped"), filters("not-done"), today, null, undefined, null, custom),
    ).toBe(false);
    expect(
      taskMatchesFilter(task("parked"), filters("not-done"), today, null, undefined, null, custom),
    ).toBe(true);
    expect(
      taskMatchesFilter(task("review"), filters("not-done"), today, null, undefined, null, custom),
    ).toBe(true);
  });

  it("matches one id exactly", () => {
    expect(
      taskMatchesFilter(task("review"), filters("review"), today, null, undefined, null, custom),
    ).toBe(true);
    expect(
      taskMatchesFilter(task("done"), filters("review"), today, null, undefined, null, custom),
    ).toBe(false);
  });

  // feature: FILTER-04
  it("relaxes a status filter that hides a new task", () => {
    const relaxed = relaxFiltersForNewTask(
      filters("review"),
      task("not-started"),
      today,
      null,
      undefined,
      custom,
    );
    expect(relaxed.status).toBe("all");
  });
});
