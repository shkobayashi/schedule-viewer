import { describe, expect, it } from "vitest";
import { collectScheduleDiffEntries } from "./scheduleDiff";
import {
  emptyDiffNavigationMark,
  resolveDiffNavigation,
  type DiffNavigationContext,
} from "./diffNavigation";
import type { DiffNavTarget, ScheduleDiffEntry } from "./scheduleDiffEntry";
import {
  categoryCollapseKey,
  computeVisibleRows,
  groupCollapseKey,
  hierarchyCollapseKey,
} from "../../row/model/rows";
import type {
  Category,
  OutlineRoot,
  ScheduleDocument,
  ScheduleLevelDef,
  Task,
} from "../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";
import { defaultScheduleFilterViewState } from "../../filter/model/scheduleFilterPersistence";
import { collapsedSetFromIds } from "../../filter/model/scheduleFilterPersistence";

const TASK_A = "00000000-0000-4000-8000-00000000000a";
const TASK_B = "00000000-0000-4000-8000-00000000000b";
const TASK_MISSING = "00000000-0000-4000-8000-0000000000ff";
const CAT_A = "c1000001-0000-4000-8000-000000000001";
const CAT_MISSING = "c1000001-0000-4000-8000-0000000000ff";
const GRP_A = "d1000001-0000-4000-8000-000000000001";
const GRP_MISSING = "d1000001-0000-4000-8000-0000000000ff";
const MS_GROUP = "g1000001-0000-4000-8000-000000000001";
const MS_A = "m1000001-0000-4000-8000-000000000001";
const MS_B = "m1000001-0000-4000-8000-000000000002";
const BRANCH_A = "f2000001-0000-4000-8000-000000000001";
const LEVELS: ScheduleLevelDef[] = [
  { name: "まとまり", meaning: "見出し" },
  { name: "タスク", meaning: "作業" },
];

function task(overrides: Partial<Task> & Pick<Task, "id" | "name">): Task {
  return {
    start: "2026-04-01",
    end: "2026-04-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    ...overrides,
  };
}

function doc(
  categories: Category[],
  title = "計画",
  connections?: ScheduleDocument["connections"],
): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title,
    milestoneGroups: [],
    milestones: [],
    categories,
    connections,
  };
}

function design(tasks: Task[]): Category[] {
  return [{ id: CAT_A, name: "設計", groups: [{ id: GRP_A, name: "上流", tasks }] }];
}

function baseContext(
  screen: ScheduleDocument,
  overrides: Partial<DiffNavigationContext> = {},
): DiffNavigationContext {
  const filters = defaultScheduleFilterViewState().filters;
  const collapsed = new Set<string>();
  const visibleRows = computeVisibleRows(
    screen.categories,
    filters,
    collapsed,
    "2026-04-01",
    null,
  );
  return {
    visibleRows,
    categories: screen.categories,
    collapsed,
    filters,
    today: "2026-04-01",
    memberMap: null,
    lineageIds: null,
    hiddenMilestoneGroupIds: new Set(),
    hiddenMilestoneIds: new Set(),
    milestones: screen.milestones,
    scrollY: 0,
    rowHeight: 32,
    bodyHeight: 320,
    dateToX: () => 0,
    pxPerDay: 10,
    taskBarWidthPx: () => 100,
    ...overrides,
  };
}

describe("resolveDiffNavigation", () => {
  it("reveals a changed task on screen", () => {
    const file = doc(design([task({ id: TASK_A, name: "基本設計" })]));
    const screen = doc(
      design([
        task({
          id: TASK_A,
          name: "基本設計",
          start: "2026-04-08",
          end: "2026-04-17",
        }),
      ]),
    );
    const [entry] = collectScheduleDiffEntries(screen, file);
    const outcome = resolveDiffNavigation(entry, baseContext(screen));
    expect(outcome.status).toBe("ok");
    if (outcome.status === "ok") {
      expect(outcome.reveal.kind).toBe("task");
      expect(outcome.mark.sidebar).toEqual({ type: "task", id: TASK_A });
    }
  });

  it("blocks a task hidden by collapse", () => {
    const file = doc(design([task({ id: TASK_A, name: "基本設計" })]));
    const screen = doc(
      design([
        task({
          id: TASK_A,
          name: "基本設計",
          start: "2026-04-08",
          end: "2026-04-17",
        }),
      ]),
    );
    const [entry] = collectScheduleDiffEntries(screen, file);
    const collapsed = collapsedSetFromIds([CAT_A], []);
    const outcome = resolveDiffNavigation(
      entry,
      baseContext(screen, {
        collapsed,
        visibleRows: computeVisibleRows(
          screen.categories,
          defaultScheduleFilterViewState().filters,
          collapsed,
          "2026-04-01",
          null,
        ),
      }),
    );
    expect(outcome).toEqual({
      status: "blocked",
      message: "折りたたみで隠れています",
    });
  });

  it("reveals the parent group for a deleted task", () => {
    const file = doc(design([task({ id: TASK_A, name: "基本設計" })]));
    const screen = doc(design([]));
    const entries = collectScheduleDiffEntries(screen, file);
    const deleted = entries.find((entry) => entry.nav.kind === "deleteTask");
    expect(deleted).toBeDefined();
    const outcome = resolveDiffNavigation(deleted!, baseContext(screen));
    expect(outcome.status).toBe("ok");
    if (outcome.status === "ok") {
      expect(outcome.reveal.kind).toBe("group");
      expect(outcome.mark.sidebar).toEqual({ type: "group", id: GRP_A });
    }
  });

  it("blocks order rows from navigation", () => {
    const first = task({ id: TASK_A, name: "A" });
    const second = task({ id: "00000000-0000-4000-8000-00000000000b", name: "B" });
    const file = doc(design([first, second]));
    const screen = doc(design([second, first]));
    const orderEntry = collectScheduleDiffEntries(screen, file).find(
      (entry) => entry.nav.kind === "order",
    );
    expect(orderEntry).toBeDefined();
    const outcome = resolveDiffNavigation(orderEntry!, baseContext(screen));
    expect(outcome.status).toBe("blocked");
  });

  it("reveals an added task", () => {
    const file = doc(design([]));
    const screen = doc(design([task({ id: TASK_A, name: "新規" })]));
    const added = collectScheduleDiffEntries(screen, file).find(
      (entry) => entry.nav.kind === "task",
    );
    expect(added).toBeDefined();
    const outcome = resolveDiffNavigation(added!, baseContext(screen));
    expect(outcome.status).toBe("ok");
    if (outcome.status === "ok") {
      expect(outcome.reveal.kind).toBe("task");
    }
  });

  it("blocks a task hidden by filter", () => {
    const file = doc(design([task({ id: TASK_A, name: "基本設計" })]));
    const screen = doc(
      design([
        task({
          id: TASK_A,
          name: "基本設計",
          status: "done" as const,
        }),
      ]),
    );
    const [entry] = collectScheduleDiffEntries(screen, file);
    const filters = {
      ...defaultScheduleFilterViewState().filters,
      status: "not-started" as const,
    };
    const outcome = resolveDiffNavigation(
      entry,
      baseContext(screen, {
        filters,
        visibleRows: computeVisibleRows(
          screen.categories,
          filters,
          new Set(),
          "2026-04-01",
          null,
        ),
      }),
    );
    expect(outcome).toEqual({
      status: "blocked",
      message: "絞り込みで出ていません",
    });
  });

  it("keeps scrollY when the task row is already visible", () => {
    const file = doc(design([task({ id: TASK_A, name: "基本設計" })]));
    const screen = doc(
      design([
        task({
          id: TASK_A,
          name: "基本設計",
          start: "2026-04-08",
          end: "2026-04-17",
        }),
      ]),
    );
    const [entry] = collectScheduleDiffEntries(screen, file);
    const outcome = resolveDiffNavigation(
      entry,
      baseContext(screen, { scrollY: 0 }),
    );
    expect(outcome.status).toBe("ok");
    if (outcome.status === "ok" && outcome.reveal.kind === "task") {
      expect(outcome.reveal.scrollY).toBe(0);
    }
    const scrolled = resolveDiffNavigation(
      entry,
      baseContext(screen, { scrollY: 200 }),
    );
    expect(scrolled.status).toBe("ok");
    if (scrolled.status === "ok" && scrolled.reveal.kind === "task") {
      expect(scrolled.reveal.scrollY).not.toBe(200);
    }
  });

  it("blocks milestone group navigation when the band line is off", () => {
    const groupId = "g1000001-0000-4000-8000-000000000001";
    const screen = doc(design([]));
    screen.milestoneGroups = [{ id: groupId, name: "リリース" }];
    screen.milestones = [
      {
        id: "m1000001-0000-4000-8000-000000000001",
        name: "GA",
        date: "2026-05-01",
        confidence: "committed",
        groupId,
      },
    ];
    const file = doc(design([]));
    file.milestoneGroups = [{ id: groupId, name: "旧" }];
    file.milestones = [];
    const entry = collectScheduleDiffEntries(screen, file).find(
      (entry) => entry.nav.kind === "milestoneGroup",
    );
    expect(entry).toBeDefined();
    const outcome = resolveDiffNavigation(
      entry!,
      baseContext(screen, {
        milestones: screen.milestones,
        hiddenMilestoneGroupIds: new Set([groupId]),
        hiddenMilestoneIds: new Set(),
      }),
    );
    expect(outcome).toEqual({
      status: "blocked",
      message: "帯の線がオフ",
    });
  });

  it("blocks milestone navigation when the mark is hidden", () => {
    const groupId = "g1000001-0000-4000-8000-000000000001";
    const milestoneId = "m1000001-0000-4000-8000-000000000001";
    const screen = doc(design([]));
    screen.milestoneGroups = [{ id: groupId, name: "G" }];
    screen.milestones = [
      {
        id: milestoneId,
        name: "GA",
        date: "2026-05-01",
        confidence: "committed",
        groupId,
      },
    ];
    const outcome = resolveDiffNavigation(
      {
        text: "マイルストン GA",
        nav: { kind: "milestone", milestoneId },
        badge: "変更",
        summaryName: "GA",
        location: null,
      },
      baseContext(screen, {
        hiddenMilestoneIds: new Set([milestoneId]),
      }),
    );
    expect(outcome).toEqual({
      status: "blocked",
      message: "帯の印がオフ",
    });
  });

  it("blocks deleted milestone navigation when the band is gone", () => {
    const groupId = "g1000001-0000-4000-8000-000000000001";
    const milestoneId = "m1000001-0000-4000-8000-000000000001";
    const file = doc(design([]));
    file.milestoneGroups = [{ id: groupId, name: "リリース" }];
    file.milestones = [
      {
        id: milestoneId,
        name: "GA",
        date: "2026-05-01",
        confidence: "committed",
        groupId,
      },
    ];
    const screen = doc(design([]));
    const deleted = collectScheduleDiffEntries(screen, file).find(
      (entry) => entry.nav.kind === "deleteMilestone",
    );
    expect(deleted).toBeDefined();
    const outcome = resolveDiffNavigation(deleted!, baseContext(screen));
    expect(outcome).toEqual({
      status: "blocked",
      message: "画面には無い",
    });
  });

  // feature: FILE-07
  it("reveals the earlier task for connection diff rows", () => {
    const file = doc(design([task({ id: TASK_A, name: "A" }), task({ id: TASK_B, name: "B" })]));
    const screen = doc(
      design([task({ id: TASK_A, name: "A" }), task({ id: TASK_B, name: "B" })]),
      undefined,
      [{ taskIds: [TASK_A, TASK_B], label: "新" }],
    );
    const connEntry = collectScheduleDiffEntries(screen, file).find(
      (entry) => entry.nav.kind === "connection",
    );
    expect(connEntry).toBeDefined();
    const outcome = resolveDiffNavigation(connEntry!, baseContext(screen));
    expect(outcome.status).toBe("ok");
    if (outcome.status === "ok") {
      expect(outcome.reveal.kind).toBe("task");
      if (outcome.reveal.kind === "task") {
        expect(outcome.reveal.taskId).toBe(TASK_A);
      }
    }
  });

  it("marks title changes", () => {
    const file = doc(design([task({ id: TASK_A, name: "A" })]), "旧");
    const screen = doc(design([task({ id: TASK_A, name: "A" })]), "新");
    const titleEntry = collectScheduleDiffEntries(screen, file).find(
      (entry) => entry.nav.kind === "title",
    );
    expect(titleEntry).toBeDefined();
    const outcome = resolveDiffNavigation(titleEntry!, baseContext(screen));
    expect(outcome.status).toBe("ok");
    if (outcome.status === "ok") {
      expect(outcome.reveal.kind).toBe("title");
      expect(outcome.mark.title).toBe(true);
    }
  });
});

function navEntry(nav: DiffNavTarget): ScheduleDiffEntry {
  return {
    text: "行",
    nav,
    badge: "変更",
    summaryName: "行",
    location: null,
  };
}

function outlineDoc(outline: OutlineRoot): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "計画",
    milestoneGroups: [],
    milestones: [],
    categories: [],
    levels: LEVELS,
    outline,
  };
}

function outlineContext(
  screen: ScheduleDocument,
  overrides: Partial<DiffNavigationContext> = {},
): DiffNavigationContext {
  const filters = defaultScheduleFilterViewState().filters;
  const collapsed = overrides.collapsed ?? new Set<string>();
  const visibleRows =
    overrides.visibleRows ??
    computeVisibleRows(
      screen.categories,
      filters,
      collapsed,
      "2026-04-01",
      null,
      32,
      overrides.lineageIds ?? null,
      undefined,
      {
        levels: screen.levels ?? null,
        outline: screen.outline,
        useLegacyCategoryRows: false,
        levelCount: 2,
      },
    );
  return {
    ...baseContext(screen, overrides),
    outline: screen.outline,
    visibleRows,
    collapsed,
  };
}

const TASK_MARK = {
  sidebar: { type: "task" as const, id: TASK_A },
  chartMilestoneId: null,
  milestoneGroupId: null,
  title: false,
};

const CATEGORY_OK = {
  status: "ok" as const,
  reveal: { kind: "category" as const, categoryId: CAT_A, scrollY: 0 },
  mark: {
    sidebar: { type: "category" as const, id: CAT_A },
    chartMilestoneId: null,
    milestoneGroupId: null,
    title: false,
  },
};
const GROUP_OK = {
  status: "ok" as const,
  reveal: { kind: "group" as const, groupId: GRP_A, scrollY: 0 },
  mark: {
    sidebar: { type: "group" as const, id: GRP_A },
    chartMilestoneId: null,
    milestoneGroupId: null,
    title: false,
  },
};
const TASK_A_OK = {
  status: "ok" as const,
  reveal: {
    kind: "task" as const,
    taskId: TASK_A,
    scrollY: 0,
    scrollXDate: new Date(Date.UTC(2026, 3, 1)),
    barWidthPx: 100,
  },
  mark: TASK_MARK,
};
const TASK_B_OK = {
  status: "ok" as const,
  reveal: {
    kind: "task" as const,
    taskId: TASK_B,
    scrollY: 0,
    scrollXDate: new Date(Date.UTC(2026, 3, 1)),
    barWidthPx: 100,
  },
  mark: {
    sidebar: { type: "task" as const, id: TASK_B },
    chartMilestoneId: null,
    milestoneGroupId: null,
    title: false,
  },
};

describe("resolveDiffNavigation remaining targets", () => {
  const twoTasks = doc(
    design([
      task({ id: TASK_A, name: "A" }),
      task({ id: TASK_B, name: "B", status: "done" }),
    ]),
  );
  const doneOnly = doc(design([task({ id: TASK_A, name: "A", status: "done" })]));
  const notStarted = {
    ...defaultScheduleFilterViewState().filters,
    status: "not-started" as const,
  };
  const milestoneScreen = doc(design([task({ id: TASK_A, name: "A" })]));
  milestoneScreen.milestoneGroups = [{ id: MS_GROUP, name: "リリース" }];
  milestoneScreen.milestones = [
    {
      id: MS_A,
      name: "GA",
      date: "2026-05-01",
      confidence: "committed",
      groupId: MS_GROUP,
    },
    {
      id: MS_B,
      name: "RC",
      date: "2026-04-20",
      confidence: "committed",
      groupId: MS_GROUP,
    },
  ];
  const outlineScreen = outlineDoc([
    {
      id: BRANCH_A,
      name: "北",
      children: [
        task({ id: TASK_A, name: "調査A" }),
        task({ id: TASK_B, name: "調査B" }),
      ],
    },
  ]);

  function filteredContext(screen: ScheduleDocument) {
    return baseContext(screen, {
      filters: notStarted,
      visibleRows: computeVisibleRows(
        screen.categories,
        notStarted,
        new Set(),
        "2026-04-01",
        null,
      ),
    });
  }

  function collapsedContext(screen: ScheduleDocument, collapsed: ReadonlySet<string>) {
    return baseContext(screen, {
      collapsed,
      visibleRows: computeVisibleRows(
        screen.categories,
        defaultScheduleFilterViewState().filters,
        collapsed,
        "2026-04-01",
        null,
      ),
    });
  }

  // feature: FILE-07
  it.each([
    {
      name: "present category and missing category",
      nav: { kind: "category" as const, categoryId: CAT_A },
      ctx: () => baseContext(twoTasks),
      expected: CATEGORY_OK,
      absentNav: { kind: "category" as const, categoryId: CAT_MISSING },
      absent: { status: "blocked" as const, message: "画面には無い" },
    },
    {
      name: "present group and missing group",
      nav: { kind: "group" as const, groupId: GRP_A },
      ctx: () => baseContext(twoTasks),
      expected: GROUP_OK,
      absentNav: { kind: "group" as const, groupId: GRP_MISSING },
      absent: { status: "blocked" as const, message: "画面には無い" },
    },
    {
      name: "group hidden only when its row is absent and collapsed",
      nav: { kind: "group" as const, groupId: GRP_A },
      ctx: () => baseContext(twoTasks),
      expected: GROUP_OK,
      absentNav: { kind: "group" as const, groupId: GRP_A },
      absentCtx: () =>
        baseContext(twoTasks, {
          collapsed: new Set([groupCollapseKey(GRP_A)]),
          visibleRows: [],
        }),
      absent: { status: "blocked" as const, message: "折りたたみで隠れています" },
    },
    {
      name: "filtered task and the task that remains",
      nav: { kind: "task" as const, taskId: TASK_A },
      ctx: () => filteredContext(twoTasks),
      expected: TASK_A_OK,
      absentNav: { kind: "task" as const, taskId: TASK_B },
      absent: { status: "blocked" as const, message: "絞り込みで出ていません" },
    },
    {
      name: "filtered category and the same category without the filter",
      nav: { kind: "category" as const, categoryId: CAT_A },
      ctx: () => baseContext(doneOnly),
      expected: CATEGORY_OK,
      absentNav: { kind: "category" as const, categoryId: CAT_A },
      absentCtx: () => filteredContext(doneOnly),
      absent: { status: "blocked" as const, message: "絞り込みで出ていません" },
    },
    {
      name: "filtered group and the same group without the filter",
      nav: { kind: "group" as const, groupId: GRP_A },
      ctx: () => baseContext(doneOnly),
      expected: GROUP_OK,
      absentNav: { kind: "group" as const, groupId: GRP_A },
      absentCtx: () => filteredContext(doneOnly),
      absent: { status: "blocked" as const, message: "絞り込みで出ていません" },
    },
    {
      name: "connection when only the earlier task is visible",
      nav: { kind: "connection" as const, taskIdA: TASK_B, taskIdB: TASK_A },
      ctx: () => filteredContext(twoTasks),
      expected: TASK_A_OK,
      absentNav: { kind: "connection" as const, taskIdA: TASK_A, taskIdB: TASK_B },
      absentCtx: () => collapsedContext(twoTasks, collapsedSetFromIds([CAT_A], [])),
      absent: { status: "blocked" as const, message: "折りたたみで隠れています" },
    },
    {
      name: "connection order when both ends are visible",
      nav: { kind: "connection" as const, taskIdA: TASK_A, taskIdB: TASK_B },
      ctx: () => baseContext(twoTasks),
      expected: TASK_A_OK,
      absentNav: { kind: "connection" as const, taskIdA: TASK_B, taskIdB: TASK_A },
      absent: TASK_A_OK,
    },
    {
      name: "connection when neither end is on screen",
      nav: { kind: "task" as const, taskId: TASK_A },
      ctx: () => baseContext(twoTasks),
      expected: TASK_A_OK,
      absentNav: {
        kind: "connection" as const,
        taskIdA: TASK_MISSING,
        taskIdB: TASK_MISSING,
      },
      absent: { status: "blocked" as const, message: "画面には無い" },
    },
    {
      name: "present milestone and missing milestone",
      nav: { kind: "milestone" as const, milestoneId: MS_A },
      ctx: () => baseContext(milestoneScreen, { milestones: milestoneScreen.milestones }),
      expected: {
        status: "ok" as const,
        reveal: {
          kind: "milestone" as const,
          milestoneId: MS_A,
          scrollXDate: new Date(Date.UTC(2026, 4, 1)),
        },
        mark: {
          sidebar: null,
          chartMilestoneId: MS_A,
          milestoneGroupId: null,
          title: false,
        },
      },
      absentNav: { kind: "milestone" as const, milestoneId: TASK_MISSING },
      absent: { status: "blocked" as const, message: "画面には無い" },
    },
    {
      name: "present milestone group and missing milestone group",
      nav: { kind: "milestoneGroup" as const, milestoneGroupId: MS_GROUP },
      ctx: () => baseContext(milestoneScreen, { milestones: milestoneScreen.milestones }),
      expected: {
        status: "ok" as const,
        reveal: { kind: "milestoneGroup" as const, milestoneGroupId: MS_GROUP },
        mark: {
          sidebar: null,
          chartMilestoneId: null,
          milestoneGroupId: MS_GROUP,
          title: false,
        },
      },
      absentNav: {
        kind: "milestoneGroup" as const,
        milestoneGroupId: "g1000001-0000-4000-8000-0000000000ff",
      },
      absent: { status: "blocked" as const, message: "画面には無い" },
    },
    {
      name: "deleted milestone while the band remains and while the band is off",
      nav: {
        kind: "deleteMilestone" as const,
        milestoneId: MS_A,
        date: "2026-05-01",
        groupId: MS_GROUP,
      },
      ctx: () => baseContext(milestoneScreen, { milestones: milestoneScreen.milestones }),
      expected: {
        status: "ok" as const,
        reveal: {
          kind: "milestone" as const,
          milestoneId: MS_A,
          scrollXDate: new Date(Date.UTC(2026, 4, 1)),
        },
        mark: {
          sidebar: null,
          chartMilestoneId: null,
          milestoneGroupId: MS_GROUP,
          title: false,
        },
      },
      absentNav: {
        kind: "deleteMilestone" as const,
        milestoneId: MS_A,
        date: "2026-05-01",
        groupId: MS_GROUP,
      },
      absentCtx: () =>
        baseContext(milestoneScreen, {
          milestones: milestoneScreen.milestones,
          hiddenMilestoneGroupIds: new Set([MS_GROUP]),
        }),
      absent: { status: "blocked" as const, message: "帯の線がオフ" },
    },
    {
      name: "present task and missing task",
      nav: { kind: "task" as const, taskId: TASK_A },
      ctx: () => baseContext(twoTasks),
      expected: TASK_A_OK,
      absentNav: { kind: "task" as const, taskId: TASK_MISSING },
      absent: { status: "blocked" as const, message: "画面には無い" },
    },
    {
      name: "deleted group reveals the parent category and deleted category is absent",
      nav: { kind: "deleteGroup" as const, categoryId: CAT_A },
      ctx: () => baseContext(twoTasks),
      expected: CATEGORY_OK,
      absentNav: { kind: "deleteCategory" as const },
      absent: { status: "blocked" as const, message: "画面には無い" },
    },
    {
      name: "none and deleted milestone group",
      nav: { kind: "task" as const, taskId: TASK_A },
      ctx: () => baseContext(twoTasks),
      expected: TASK_A_OK,
      absentNav: { kind: "none" as const },
      absent: { status: "blocked" as const, message: "" },
    },
    {
      name: "lineage keeps one task and hides the other",
      nav: { kind: "task" as const, taskId: TASK_B },
      ctx: () => {
        const lineageIds = new Set([TASK_B]);
        return baseContext(twoTasks, {
          lineageIds,
          visibleRows: computeVisibleRows(
            twoTasks.categories,
            defaultScheduleFilterViewState().filters,
            new Set(),
            "2026-04-01",
            null,
            32,
            lineageIds,
          ),
        });
      },
      expected: TASK_B_OK,
      absentNav: { kind: "task" as const, taskId: TASK_A },
      absent: { status: "blocked" as const, message: "絞り込みで出ていません" },
    },
    {
      name: "outline task and the same task under a collapsed branch",
      nav: { kind: "task" as const, taskId: TASK_A },
      ctx: () => outlineContext(outlineScreen),
      expected: TASK_A_OK,
      absentNav: { kind: "task" as const, taskId: TASK_A },
      absentCtx: () =>
        outlineContext(outlineScreen, {
          collapsed: new Set([hierarchyCollapseKey(BRANCH_A)]),
        }),
      absent: { status: "blocked" as const, message: "折りたたみで隠れています" },
    },
    {
      name: "outline connection uses document order",
      nav: { kind: "connection" as const, taskIdA: TASK_B, taskIdB: TASK_A },
      ctx: () => outlineContext(outlineScreen),
      expected: TASK_A_OK,
      absentNav: { kind: "task" as const, taskId: TASK_B },
      absent: TASK_B_OK,
    },
    {
      name: "collapsed category keeps the category row and hides the group",
      nav: { kind: "category" as const, categoryId: CAT_A },
      ctx: () => collapsedContext(twoTasks, new Set([categoryCollapseKey(CAT_A)])),
      expected: CATEGORY_OK,
      absentNav: { kind: "group" as const, groupId: GRP_A },
      absent: { status: "blocked" as const, message: "折りたたみで隠れています" },
    },
  ])("$name", ({ nav, ctx, expected, absentNav, absentCtx, absent }) => {
    const context = ctx();
    expect(resolveDiffNavigation(navEntry(nav), context)).toEqual(expected);
    expect(
      resolveDiffNavigation(navEntry(absentNav), absentCtx ? absentCtx() : context),
    ).toEqual(absent);
  });

  // feature: FILE-07
  it("returns an empty mark and blocks a deleted milestone group", () => {
    expect(emptyDiffNavigationMark()).toEqual({
      sidebar: null,
      chartMilestoneId: null,
      milestoneGroupId: null,
      title: false,
    });
    expect(
      resolveDiffNavigation(
        navEntry({ kind: "deleteMilestoneGroup" }),
        baseContext(twoTasks),
      ),
    ).toEqual({ status: "blocked", message: "画面には無い" });
    expect(
      resolveDiffNavigation(
        navEntry({ kind: "milestoneGroup", milestoneGroupId: MS_GROUP }),
        baseContext(milestoneScreen, { milestones: milestoneScreen.milestones }),
      ),
    ).toMatchObject({
      status: "ok",
      reveal: { kind: "milestoneGroup", milestoneGroupId: MS_GROUP },
    });
  });
});
