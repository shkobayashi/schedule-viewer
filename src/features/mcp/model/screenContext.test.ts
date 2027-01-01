import { describe, expect, it } from "vitest";
import levels2Sample from "../../../../examples/hierarchy/levels-2.schedule.json";
import { lineageTaskIds } from "../../filter/model/dependencies";
import {
  isOutlineBranch,
  isTaskNode,
  type OutlineRoot,
} from "../../../core/schedule/hierarchy";
import { mcpLevelsFromDocument } from "../../hierarchy-edit/model/hierarchyLevelEdit";
import {
  buildActiveFilterConditions,
  buildFilteredTasksPayload,
  colorEntriesForMcp,
  memberEntriesForMcp,
  fieldEntriesForMcp,
  statusEntriesForMcp,
  buildScheduleDiffPayload,
  buildMcpViewForReadTools,
  defaultMcpViewForReadToolsInput,
  buildScreenContextPayload,
  buildSelectedTaskPayload,
  buildSelectedTasksPayload,
  buildSelectedBubblesPayload,
  type ChartBarBubbleVisibilityInput,
  type ChartLinkBubbleVisibilityInput,
  type ChartMilestoneBubbleVisibilityInput,
  mcpMembersForReadTools,
  mcpPayloadToToolBody,
  mcpReadToolsPayloadToToolBody,
  MCP_SCREEN_CAPTURE_FAILED_MESSAGE,
  MCP_SCREEN_CAPTURE_TOO_LARGE_MESSAGE,
} from "./screenContext";
import {
  categoryCollapseKey,
  groupCollapseKey,
  hierarchyCollapseKey,
} from "../../row/model/rows";
import { listTasksMatchingFilter } from "../../filter/model/taskFilters";
import { documentToJsonString } from "../../../core/schedule/serialize";
import { parseDate } from "../../../shared/date/dates";
import { layoutMilestoneBand } from "../../milestone/model/milestoneBandLayout";
import { defaultScheduleFilterViewState } from "../../filter/model/scheduleFilterPersistence";
import { BUILTIN_STATUS_ITEMS, type StatusItem } from "../../../core/catalog/statusCatalog";
import type { ColorItem } from "../../../core/catalog/colorCatalog";
import type { Member } from "../../../core/catalog/memberTypes";
import { updateStatusItem } from "../../catalogs/model/statusEdit";
import {
  SCHEDULE_SCHEMA_VERSION,
  type Category,
  type ScheduleDocument,
  type SpeechBubble,
  type Task,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import { UNASSIGNED_FILTER } from "../../filter/model/scheduleFilters";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";
import { DEFAULT_FILTERS } from "../../filter/model/filterChips";
import {
  CALENDAR_SCHEMA_VERSION,
  type CalendarDocument,
} from "../../../core/catalog/calendarTypes";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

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
};

function patchOutlineTaskFieldValues(
  outline: OutlineRoot,
  taskId: string,
  fieldValues: Record<string, string>,
): OutlineRoot {
  return outline.map((node) => {
    if (isTaskNode(node)) {
      if (node.id !== taskId) return node;
      return {
        ...node,
        fieldValues: { ...node.fieldValues, ...fieldValues },
      };
    }
    if (isOutlineBranch(node)) {
      return {
        ...node,
        children: patchOutlineTaskFieldValues(node.children, taskId, fieldValues),
      };
    }
    return node;
  });
}

function categoryWithTasks(tasks: Task[]): Category[] {
  return [
    {
      id: "00000000-0000-4000-8000-000000000010",
      name: "Cat",
      groups: [
        {
          id: "00000000-0000-4000-8000-000000000020",
          name: "Grp",
          tasks,
        },
      ],
    },
  ];
}

function categoryWithTwoGroups(
  firstGroupTasks: Task[],
  secondGroupTasks: Task[],
): Category[] {
  return [
    {
      id: "00000000-0000-4000-8000-000000000010",
      name: "Cat",
      groups: [
        {
          id: "00000000-0000-4000-8000-000000000020",
          name: "Grp1",
          tasks: firstGroupTasks,
        },
        {
          id: "00000000-0000-4000-8000-000000000021",
          name: "Grp2",
          tasks: secondGroupTasks,
        },
      ],
    },
  ];
}

describe("buildFilteredTasksPayload", () => {
  // feature: MCP-01
  it("keeps broken-link endpoints only when relation is broken", () => {
    const pred: Task = {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Pred",
      start: "2026-01-05",
      end: "2026-01-10",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const succ: Task = {
      id: "00000000-0000-4000-8000-000000000002",
      name: "Succ",
      start: "2026-01-01",
      end: "2026-01-03",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [pred.id],
      milestoneId: null,
    };
    const categories = categoryWithTasks([pred, succ]);
    const brokenFilters = { ...filters, relation: "broken" as const };
    const payload = buildFilteredTasksPayload({
      categories,
      filters: brokenFilters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
    });
    expect(payload.tasks.map((t) => t.id).sort()).toEqual(
      [pred.id, succ.id].sort(),
    );
    expect(
      listTasksMatchingFilter(
        categories,
        filters,
        "2026-01-15",
        null,
        null,
      ).length,
    ).toBe(2);
  });

  it("filters outline tasks by fieldFilters when field defs are supplied", () => {
    const taskId = "e2000001-0000-4000-8000-000000000001";
    const doc = JSON.parse(
      JSON.stringify(levels2Sample),
    ) as ScheduleDocument;
    doc.schemaVersion = SCHEDULE_SCHEMA_VERSION;
    doc.categories = [];
    const fields: ScheduleFieldDef[] = [
      { key: "memo", name: "メモ", type: "text" },
    ];
    const outline = patchOutlineTaskFieldValues(doc.outline ?? [], taskId, {
      memo: "レビュー",
    });
    const fieldFilters = {
      memo: { empty: "any" as const, text: "レビュー" },
    };
    const payload = buildFilteredTasksPayload({
      categories: [],
      outline,
      levels: doc.levels,
      fields,
      filters: { ...DEFAULT_FILTERS, fieldFilters },
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: doc.milestoneGroups,
      milestones: doc.milestones,
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
    });
    expect(payload.tasks.map((t) => t.id)).toEqual([taskId]);
  });

  // feature: MCP-01, FILTER-03
  it("keeps unassigned and unknown assignee when assignee filter is unassigned", () => {
    const unknown: Task = {
      id: "00000000-0000-4000-8000-000000000003",
      name: "Unknown",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: ["missing-member"],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const categories = categoryWithTasks([
      {
        id: "00000000-0000-4000-8000-000000000004",
        name: "Free",
        start: "2026-01-01",
        end: "2026-01-02",
        assigneeIds: [],
        status: "not-started",
        progress: 0,
        confidence: "committed",
        predecessors: [],
        milestoneId: null,
      },
      unknown,
    ]);
    const assigneeFilters = { ...filters, assignee: UNASSIGNED_FILTER };
    const payload = buildFilteredTasksPayload({
      categories,
      filters: assigneeFilters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: ["mg-off"],
      hiddenMilestoneIds: [],
      milestoneGroups: [{ id: "mg-off", name: "帯A" }],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
    });
    expect(payload.tasks).toHaveLength(2);
    expect(payload.activeConditions).toEqual([
      { type: "assignee", id: UNASSIGNED_FILTER, name: "割り当てなし" },
      {
        type: "milestoneBandHidden",
        groups: [{ id: "mg-off", name: "帯A" }],
      },
    ]);
  });

  it("includes hidden milestone marks in activeConditions", () => {
    const milestoneId = "00000000-0000-4000-8000-000000000099";
    const payload = buildFilteredTasksPayload({
      categories: categoryWithTasks([]),
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [milestoneId],
      milestoneGroups: [{ id: "mg1", name: "G" }],
      milestones: [
        {
          id: milestoneId,
          name: "M",
          date: "2026-01-01",
          confidence: "committed",
          groupId: "mg1",
        },
      ],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
    });
    expect(payload.activeConditions).toEqual([
      {
        type: "milestoneMarkHidden",
        milestones: [{ id: milestoneId, name: "M（2026-01-01）" }],
      },
    ]);
  });

  it("respects lineage in task list", () => {
    const a: Task = {
      id: "00000000-0000-4000-8000-000000000005",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const b: Task = {
      id: "00000000-0000-4000-8000-000000000006",
      name: "B",
      start: "2026-01-03",
      end: "2026-01-04",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [a.id],
      milestoneId: null,
    };
    const c: Task = {
      id: "00000000-0000-4000-8000-000000000007",
      name: "C",
      start: "2026-01-05",
      end: "2026-01-06",
      assigneeIds: [],
      status: "done",
      progress: 100,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const categories = categoryWithTasks([a, b, c]);
    const lineageIds = lineageTaskIds(categories, a.id);
    const statusFilters = { ...filters, status: "not-started" as const };
    const payload = buildFilteredTasksPayload({
      categories,
      filters: statusFilters,
      lineageTaskId: a.id,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds,
    });
    expect(payload.tasks.map((t) => t.id).sort()).toEqual([a.id, b.id].sort());
    expect(payload.activeConditions.map((c) => c.type)).toEqual([
      "status",
      "lineage",
    ]);
  });

  // feature: MCP-01, FILTER-08
  it("adds includesConnections to activeConditions only when connection lineage is on", () => {
    const a: Task = {
      id: "00000000-0000-4000-8000-000000000010",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const categories = categoryWithTasks([a]);
    const without = buildFilteredTasksPayload({
      categories,
      filters,
      lineageTaskId: a.id,
      lineageIncludesConnections: false,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: new Set([a.id]),
    });
    const lineageCondition = without.activeConditions.find((c) => c.type === "lineage");
    expect(lineageCondition).toBeDefined();
    expect(lineageCondition).not.toHaveProperty("includesConnections");

    const withConnections = buildFilteredTasksPayload({
      categories,
      filters,
      lineageTaskId: a.id,
      lineageIncludesConnections: true,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: new Set([a.id]),
    });
    expect(withConnections.activeConditions).toContainEqual({
      type: "lineage",
      taskId: a.id,
      taskName: "A",
      includesConnections: true,
    });
  });
});

describe("buildSelectedTaskPayload", () => {
  it("returns selected task outside filter", () => {
    const a: Task = {
      id: "00000000-0000-4000-8000-000000000005",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const c: Task = {
      id: "00000000-0000-4000-8000-000000000007",
      name: "C",
      start: "2026-01-05",
      end: "2026-01-06",
      assigneeIds: [],
      status: "done",
      progress: 100,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const categories = categoryWithTasks([a, c]);
    const statusFilters = { ...filters, status: "not-started" as const };
    const payload = buildSelectedTaskPayload({
      categories,
      filters: statusFilters,
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: c.id,
    });
    expect(payload.selectedTask?.id).toBe(c.id);
  });

  // feature: MCP-01, EDIT-01
  it("returns null when selection is not exactly one task", () => {
    const payload = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
    });
    expect(payload.selectedTask).toBeNull();
  });
});

function taskFixture(id: string, name: string): Task {
  return {
    id,
    name,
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

describe("buildSelectedTasksPayload", () => {
  // feature: MCP-01, EDIT-01
  it("returns empty array when nothing is selected", () => {
    const payload = buildSelectedTasksPayload({
      categories: categoryWithTasks([taskFixture("a", "A")]),
      selectedTaskIds: [],
    });
    expect(payload.selectedTasks).toEqual([]);
  });

  // feature: MCP-01, EDIT-01
  it("matches single-task payload for one selection", () => {
    const t = taskFixture(
      "00000000-0000-4000-8000-000000000099",
      "Only",
    );
    const categories = categoryWithTasks([t]);
    const single = buildSelectedTaskPayload({
      categories,
      filters,
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: t.id,
    });
    const multi = buildSelectedTasksPayload({
      categories,
      selectedTaskIds: [t.id],
    });
    expect(multi.selectedTasks).toEqual([single.selectedTask]);
  });

  // feature: MCP-01, EDIT-01
  it("orders by document order not selection order", () => {
    const inFirst = taskFixture(
      "00000000-0000-4000-8000-000000000001",
      "FirstGrp",
    );
    const inSecond = taskFixture(
      "00000000-0000-4000-8000-000000000002",
      "SecondGrp",
    );
    const categories = categoryWithTwoGroups([inFirst], [inSecond]);
    const payload = buildSelectedTasksPayload({
      categories,
      selectedTaskIds: [inSecond.id, inFirst.id],
    });
    expect(payload.selectedTasks.map((t) => t.id)).toEqual([
      inFirst.id,
      inSecond.id,
    ]);
  });

  // feature: MCP-01, EDIT-01
  it("includes tasks outside any filter because it does not use filters", () => {
    const done = taskFixture("00000000-0000-4000-8000-000000000004", "Done");
    done.status = "done";
    done.progress = 100;
    const categories = categoryWithTasks([done]);
    const statusFilters = { ...filters, status: "not-started" as const };
    expect(
      listTasksMatchingFilter(
        categories,
        statusFilters,
        "2026-01-15",
        null,
        null,
      ),
    ).toHaveLength(0);
    const payload = buildSelectedTasksPayload({
      categories,
      selectedTaskIds: [done.id],
    });
    expect(payload.selectedTasks).toHaveLength(1);
    expect(payload.selectedTasks[0]!.id).toBe(done.id);
  });

  // feature: MCP-01, EDIT-01
  it("omits ids that are not tasks in the document", () => {
    const a = taskFixture("00000000-0000-4000-8000-000000000005", "A");
    const categories = categoryWithTasks([a]);
    const milestoneOnlyId = "00000000-0000-4000-8000-0000000000aa";
    const payload = buildSelectedTasksPayload({
      categories,
      selectedTaskIds: [
        a.id,
        milestoneOnlyId,
        "00000000-0000-4000-8000-0000000000ff",
        "00000000-0000-4000-8000-0000000000ee",
      ],
    });
    expect(payload.selectedTasks.map((t) => t.id)).toEqual([a.id]);
  });
});

describe("buildActiveFilterConditions", () => {
  it("omits default filter values and keeps panel order", () => {
    const conditions = buildActiveFilterConditions({
      filters: {
        ...filters,
        relation: "broken",
        search: "foo",
        noteSearch: "bar",
        tags: ["t1"],
      },
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      lineageTaskId: null,
      categories: [],
      memberCatalog: null,
    });
    expect(conditions.map((c) => c.type)).toEqual([
      "relation",
      "tags",
      "searchName",
      "searchNote",
    ]);
  });
});

describe("split MCP payloads", () => {
  it("each tool body contains only its own fields", () => {
    const diff = buildScheduleDiffPayload({
      scheduleDiffText: "差分",
      scheduleDiffIsError: false,
    });
    const diffText = JSON.parse(
      (mcpPayloadToToolBody(diff) as { content: { text: string }[] }).content[0]
        .text,
    );
    expect(diffText).toEqual({ scheduleDiff: { text: "差分", isError: false } });
    expect(diffText).not.toHaveProperty("tasks");
    expect(diffText).not.toHaveProperty("selectedTask");

    const selected = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
    });
    const selectedText = JSON.parse(
      (mcpPayloadToToolBody(selected) as { content: { text: string }[] })
        .content[0].text,
    );
    expect(selectedText).toHaveProperty("selectedTaskId");
    expect(selectedText).not.toHaveProperty("scheduleDiff");
    expect(selectedText).not.toHaveProperty("activeConditions");

    const selectedMany = buildSelectedTasksPayload({
      categories: [],
      selectedTaskIds: [],
    });
    const selectedManyText = JSON.parse(
      (mcpPayloadToToolBody(selectedMany) as { content: { text: string }[] })
        .content[0].text,
    );
    expect(selectedManyText).toMatchObject({
      levels: mcpLevelsFromDocument({}),
      statuses: statusEntriesForMcp(BUILTIN_STATUS_ITEMS),
      colors: [],
      members: [],
      fields: [],
      selectedTasks: [],
    });
    expect(selectedManyText.view).toBeDefined();
    expect(selectedManyText).not.toHaveProperty("selectedTaskId");
    expect(selectedManyText).not.toHaveProperty("scheduleDiff");
  });
});

describe("status catalog in MCP payloads", () => {
  const custom: StatusItem[] = [
    ...BUILTIN_STATUS_ITEMS,
    {
      id: "review",
      name: "確認待ち",
      color: BUILTIN_STATUS_ITEMS[0].color,
      role: "started",
      description: "作業は終わり、確認を待っている。",
    },
  ];

  // feature: MCP-01
  it("puts the catalog first, once, with status bar colors", () => {
    const payload = buildSelectedTasksPayload({
      categories: [],
      selectedTaskIds: [],
      statuses: custom,
    });
    expect(Object.keys(payload)[0]).toBe("levels");
    expect(payload.statuses[payload.statuses.length - 1]).toMatchObject({
      id: "review",
      name: "確認待ち",
      role: "started",
      description: "作業は終わり、確認を待っている。",
    });
    expect(payload.statuses[0].color.light).toEqual(
      expect.objectContaining({ bg: expect.any(String), border: expect.any(String) }),
    );
    expect(payload.statuses[0].color.dark).toEqual(
      expect.objectContaining({ bg: expect.any(String), border: expect.any(String) }),
    );
  });

  // feature: MCP-01
  it("names the status filter from the catalog", () => {
    const conditions = buildActiveFilterConditions({
      filters: { ...filters, status: "review" },
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      lineageTaskId: null,
      categories: [],
      memberCatalog: null,
      statuses: custom,
    });
    expect(conditions).toContainEqual({
      type: "status",
      value: "review",
      label: "確認待ち",
    });
  });

  it("includes instruction only when it is non-blank", () => {
    const withInstruction: StatusItem[] = [
      ...BUILTIN_STATUS_ITEMS,
      {
        id: "review",
        name: "確認待ち",
        color: BUILTIN_STATUS_ITEMS[0].color,
        role: "started",
        description: "作業は終わり、確認を待っている。",
        instruction: "進捗は 100 にする。",
      },
    ];
    const entries = statusEntriesForMcp(withInstruction);
    expect(entries[3].instruction).toBe("進捗は 100 にする。");
    expect(entries[0]).not.toHaveProperty("instruction");
    const blankInstruction = statusEntriesForMcp(
      updateStatusItem(withInstruction, 3, { instruction: "  " }),
    );
    expect(blankInstruction[3]).not.toHaveProperty("instruction");
  });

  // feature: MCP-01
  it("starts the filtered tasks payload with the catalog", () => {
    const payload = buildFilteredTasksPayload({
      categories: [],
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      statuses: custom,
    });
    expect(Object.keys(payload)[0]).toBe("levels");
    expect(payload.statuses).toHaveLength(4);
  });
});

describe("field catalog in MCP payloads", () => {
  const fields: ScheduleFieldDef[] = [
    {
      key: "demo_memo",
      name: "メモ",
      type: "text",
      meaning: "補足",
      instruction: "短く書く。",
      required: true,
    },
  ];

  // feature: MCP-01
  it("includes fields once and fieldValues on tasks", () => {
    const taskRow: Task = {
      id: "00000000-0000-4000-8000-00000000000a",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
      fieldValues: { demo_memo: "ok" },
    };
    const categories = [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "設計",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000001",
            name: "上流",
            tasks: [taskRow],
          },
        ],
      },
    ];
    const payload = buildFilteredTasksPayload({
      categories,
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      fields,
    });
    expect(payload.fields).toEqual(fieldEntriesForMcp(fields));
    expect(payload.tasks[0].fieldValues).toEqual({ demo_memo: "ok" });
    expect(Object.keys(payload)).toEqual([
      "levels",
      "statuses",
      "colors",
      "members",
      "fields",
      "view",
      "activeConditions",
      "tasks",
    ]);
  });

  // feature: MCP-01
  it("returns empty colors array when no catalog", () => {
    const payload = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
      colors: null,
    });
    expect(payload.colors).toEqual([]);
  });

  // feature: MCP-01
  it("returns empty fields array when no definitions", () => {
    const payload = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
      fields: [],
    });
    expect(payload.fields).toEqual([]);
  });

  // feature: MCP-01
  it("includes fields and fieldValues on selected_task", () => {
    const taskRow: Task = {
      id: "00000000-0000-4000-8000-00000000000a",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
      fieldValues: { demo_memo: "ok" },
    };
    const categories = [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "設計",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000001",
            name: "上流",
            tasks: [taskRow],
          },
        ],
      },
    ];
    const payload = buildSelectedTaskPayload({
      categories,
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: taskRow.id,
      fields,
    });
    expect(payload.fields).toEqual(fieldEntriesForMcp(fields));
    expect(payload.selectedTask?.fieldValues).toEqual({ demo_memo: "ok" });
  });

  // feature: MCP-01
  it("includes fields and fieldValues on selected_tasks", () => {
    const taskRow: Task = {
      id: "00000000-0000-4000-8000-00000000000a",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
      fieldValues: { demo_memo: "x" },
    };
    const categories = [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "設計",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000001",
            name: "上流",
            tasks: [taskRow],
          },
        ],
      },
    ];
    const payload = buildSelectedTasksPayload({
      categories,
      selectedTaskIds: [taskRow.id],
      fields,
    });
    expect(payload.fields).toEqual(fieldEntriesForMcp(fields));
    expect(payload.selectedTasks[0].fieldValues).toEqual({ demo_memo: "x" });
  });

  // feature: MCP-01
  it("omits empty choices and empty default from field entries", () => {
    const sparse: ScheduleFieldDef[] = [
      {
        key: "sparse",
        name: "S",
        type: "choice",
        choices: [],
        default: "",
      },
    ];
    expect(fieldEntriesForMcp(sparse)).toEqual([
      { key: "sparse", name: "S", type: "choice" },
    ]);
  });
});

describe("color catalog in MCP payloads", () => {
  const sampleColors: ColorItem[] = [
    {
      id: "focus",
      name: "注力",
      description: "今いちばん手を付ける作業。",
      color: {
        light: { bg: "#FEF3C7" },
        dark: { bg: "#78350F" },
      },
    },
  ];

  // feature: MCP-01
  it("maps catalog entries with light and dark bg only", () => {
    expect(colorEntriesForMcp(sampleColors)).toEqual([
      {
        id: "focus",
        name: "注力",
        description: "今いちばん手を付ける作業。",
        color: {
          light: { bg: "#FEF3C7" },
          dark: { bg: "#78350F" },
        },
      },
    ]);
    expect(colorEntriesForMcp(sampleColors)[0]).not.toHaveProperty("role");
  });

  // feature: MCP-01
  it("returns empty colors on all three read payloads when unset", () => {
    const base = {
      categories: [] as Category[],
      colors: null as ColorItem[] | null,
      mcpMembers: null as Member[] | null,
    };
    expect(
      buildFilteredTasksPayload({
        ...base,
        filters,
        lineageTaskId: null,
        hiddenMilestoneGroupIds: [],
        hiddenMilestoneIds: [],
        milestoneGroups: [],
        milestones: [],
        today: "2026-01-01",
        memberCatalog: null,
        lineageIds: null,
      }).colors,
    ).toEqual([]);
    expect(
      buildFilteredTasksPayload({
        ...base,
        filters,
        lineageTaskId: null,
        hiddenMilestoneGroupIds: [],
        hiddenMilestoneIds: [],
        milestoneGroups: [],
        milestones: [],
        today: "2026-01-01",
        memberCatalog: null,
        lineageIds: null,
      }).members,
    ).toEqual([]);
    expect(
      buildSelectedTaskPayload({
        ...base,
        filters,
        today: "2026-01-01",
        memberCatalog: null,
        lineageIds: null,
        selectedTaskId: null,
      }).colors,
    ).toEqual([]);
    expect(
      buildSelectedTasksPayload({
        ...base,
        selectedTaskIds: [],
      }).colors,
    ).toEqual([]);
  });

  // feature: MCP-01
  it("omits empty member description and orders members after colors in payload", () => {
    const members: Member[] = [
      { id: "a", name: "Alice", description: "  backend  " },
      { id: "b", name: "Bob" },
    ];
    const payload = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
      mcpMembers: members,
    });
    expect(payload.members).toEqual([
      { id: "a", name: "Alice", description: "backend" },
      { id: "b", name: "Bob" },
    ]);
    expect(Object.keys(payload)).toEqual([
      "levels",
      "statuses",
      "colors",
      "members",
      "fields",
      "view",
      "selectedTaskId",
      "selectedTask",
    ]);
    expect(memberEntriesForMcp(members)).toEqual(payload.members);
    expect(payload.selectedTask).toBeNull();
  });

  // feature: MCP-01
  it("does not put member description on task entries", () => {
    const members: Member[] = [
      { id: "a", name: "Alice", description: "backend" },
    ];
    const task: Task = {
      id: "00000000-0000-4000-8000-00000000000a",
      name: "Task",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: ["a"],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    };
    const categories = [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "設計",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000001",
            name: "上流",
            tasks: [task],
          },
        ],
      },
    ];
    const payload = buildSelectedTaskPayload({
      categories,
      filters,
      today: "2026-01-01",
      memberCatalog: new Map([["a", members[0]!]]),
      lineageIds: null,
      selectedTaskId: task.id,
      mcpMembers: members,
    });
    expect(payload.selectedTask).not.toHaveProperty("description");
  });

  // feature: MCP-01
  it("orders members after colors on selected_tasks and filtered_tasks", () => {
    const members: Member[] = [{ id: "a", name: "Alice" }];
    const base = {
      categories: [] as Category[],
      colors: null as ColorItem[] | null,
      mcpMembers: members,
    };
    expect(
      Object.keys(
        buildSelectedTasksPayload({ ...base, selectedTaskIds: [] }),
      ),
    ).toEqual([
      "levels",
      "statuses",
      "colors",
      "members",
      "fields",
      "view",
      "selectedTasks",
    ]);
    expect(
      Object.keys(
        buildFilteredTasksPayload({
          ...base,
          filters,
          lineageTaskId: null,
          hiddenMilestoneGroupIds: [],
          hiddenMilestoneIds: [],
          milestoneGroups: [],
          milestones: [],
          today: "2026-01-01",
          memberCatalog: null,
          lineageIds: null,
        }),
      ).slice(0, 6),
    ).toEqual(["levels", "statuses", "colors", "members", "fields", "view"]);
  });

  // feature: MCP-01
  it("includes colorId on tasks when set in categories", () => {
    const taskWith: Task = {
      id: "00000000-0000-4000-8000-00000000000a",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
      colorId: "focus",
    };
    const taskWithout: Task = {
      ...taskWith,
      id: "00000000-0000-4000-8000-00000000000b",
      name: "B",
      colorId: undefined,
    };
    const categories = [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "設計",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000001",
            name: "上流",
            tasks: [taskWith, taskWithout],
          },
        ],
      },
    ];
    const payload = buildFilteredTasksPayload({
      categories,
      colors: sampleColors,
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
    });
    expect(payload.tasks[0].colorId).toBe("focus");
    expect(payload.tasks[1]).not.toHaveProperty("colorId");
  });

  // feature: MCP-01
  it("includes colorId on outline tasks when set", () => {
    const outline: OutlineRoot = [
      {
        id: "h1",
        name: "見出し",
        children: [
          {
            id: "00000000-0000-4000-8000-00000000000a",
            name: "タスク",
            start: "2026-01-01",
            end: "2026-01-02",
            assigneeIds: [],
            status: "not-started",
            progress: 0,
            confidence: "committed",
            predecessors: [],
            milestoneId: null,
            colorId: "focus",
          },
          {
            id: "00000000-0000-4000-8000-00000000000b",
            name: "色なし",
            start: "2026-01-01",
            end: "2026-01-02",
            assigneeIds: [],
            status: "not-started",
            progress: 0,
            confidence: "committed",
            predecessors: [],
            milestoneId: null,
          },
        ],
      },
    ];
    const payload = buildSelectedTasksPayload({
      categories: [],
      outline,
      selectedTaskIds: [
        "00000000-0000-4000-8000-00000000000a",
        "00000000-0000-4000-8000-00000000000b",
      ],
      colors: sampleColors,
    });
    expect(payload.selectedTasks[0].colorId).toBe("focus");
    expect(payload.selectedTasks[1]).not.toHaveProperty("colorId");
  });

  // feature: MCP-01
  it("includes unknown colorId on task when not in catalog", () => {
    const taskRow: Task = {
      id: "00000000-0000-4000-8000-00000000000a",
      name: "A",
      start: "2026-01-01",
      end: "2026-01-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
      colorId: "missing",
    };
    const payload = buildSelectedTasksPayload({
      categories: [
        {
          id: "c1",
          name: "C",
          groups: [
            {
              id: "g1",
              name: "G",
              tasks: [taskRow],
            },
          ],
        },
      ],
      selectedTaskIds: [taskRow.id],
      colors: sampleColors,
    });
    expect(payload.selectedTasks[0].colorId).toBe("missing");
  });
});

describe("current_schedule JSON shape", () => {
  // feature: MCP-01
  it("has no top-level fields property", () => {
    const json = JSON.parse(
      documentToJsonString({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: "t",
        milestoneGroups: [],
        milestones: [],
        categories: [],
      }),
    );
    expect(json).not.toHaveProperty("fields");
  });

  // feature: EDIT-24, MCP-01
  it("current_schedule_writesBarAttach", () => {
    const json = JSON.parse(
      documentToJsonString({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: "t",
        milestoneGroups: [],
        milestones: [],
        categories: [],
        bubbles: [
          {
            id: "b1000001-0000-4000-8000-000000000002",
            target: { kind: "bar", id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
            attach: { side: "right" as const, ratio: 0.5 },
            dx: 5,
            dy: -6,
            width: 88,
            text: "棒メモ",
          },
        ],
      }),
    );
    expect(json.bubbles[0].target).toEqual({
      kind: "bar",
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    expect(json.bubbles[0].attach).toEqual({ side: "right", ratio: 0.5 });
    expect(json.bubbles[0]).not.toHaveProperty("anchor");
  });

  // feature: MCP-01, FILE-01, EDIT-24
  it("current_schedule_writesAttachOmitsAnchor", () => {
    const json = JSON.parse(
      documentToJsonString({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: "t",
        milestoneGroups: [],
        milestones: [],
        categories: [],
        bubbles: [
          {
            id: "b1000001-0000-4000-8000-000000000001",
            target: { kind: "row", id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
            attach: { side: "bottom" as const, ratio: 0.5 },
            dx: 0,
            dy: 0,
            width: 80,
            text: "memo",
          },
        ],
      }),
    );
    expect(json.bubbles[0]).toEqual({
      id: "b1000001-0000-4000-8000-000000000001",
      target: { kind: "row", id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
      attach: { side: "bottom", ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 80,
      text: "memo",
    });
    expect(json.bubbles[0]).not.toHaveProperty("anchor");
  });

  // feature: EDIT-24, MCP-01
  it("current_schedule_writesPredecessorPeer", () => {
    const FROM = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const TO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const json = JSON.parse(
      documentToJsonString({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: "t",
        milestoneGroups: [],
        milestones: [],
        categories: [],
        bubbles: [
          {
            id: "b1000001-0000-4000-8000-000000000003",
            target: { kind: "predecessor" as const, id: TO, peer: FROM },
            attach: { side: "right" as const, ratio: 0.5 },
            dx: 5,
            dy: -6,
            width: 88,
            text: "線メモ",
          },
        ],
      }),
    );
    expect(json.bubbles[0].target).toEqual({
      kind: "predecessor",
      id: TO,
      peer: FROM,
    });
    expect(json.bubbles[0].attach).toEqual({ side: "right", ratio: 0.5 });
    expect(json.bubbles[0]).not.toHaveProperty("anchor");
  });

  it("current_schedule_rootOmitsBubblesHidden", () => {
    const json = JSON.parse(
      documentToJsonString({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: "t",
        milestoneGroups: [],
        milestones: [],
        categories: [],
        bubbles: [
          {
            id: "b1000001-0000-4000-8000-000000000001",
            target: { kind: "row", id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
            attach: { side: "left" as const, ratio: 0.25 },
            dx: 0,
            dy: 0,
            width: 80,
            text: "memo",
          },
        ],
      }),
    );
    expect(json).not.toHaveProperty("bubblesHidden");
  });
});

describe("buildScreenContextPayload", () => {
  it("still aggregates legacy fields for compatibility", () => {
    const payload = buildScreenContextPayload({
      categories: categoryWithTasks([]),
      filters,
      searchField: "name",
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
      scheduleDiffText: "差はありません",
      scheduleDiffIsError: false,
    });
    expect(payload.scheduleDiff.text).toBe("差はありません");
    expect(payload.tasks).toEqual([]);
  });
});

describe("view in MCP read payloads", () => {
  const catId = "00000000-0000-4000-8000-000000000010";
  const grpId = "00000000-0000-4000-8000-000000000020";
  const taskInCat = taskFixture(
    "00000000-0000-4000-8000-000000000030",
    "InCat",
  );

  it("filtered_tasks_keepsTasksWhenExplanationViewActive", () => {
    const categories = categoryWithTasks([taskInCat]);
    const payload = buildFilteredTasksPayload({
      categories,
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      explanationView: {
        taskIds: new Set([taskInCat.id]),
        collapseOverride: null,
        collapsedBubbleOverride: null,
        milestoneGroupIds: null,
        milestoneIds: null,
      },
    });
    expect(payload.view.explanation?.taskIds).toEqual([taskInCat.id]);
    expect(payload.tasks.map((t) => t.id)).toEqual([taskInCat.id]);
  });

  it("activeConditions_unchangedWhenEffectiveUiScaleDiffers", () => {
    const categories = categoryWithTasks([taskInCat]);
    const baseInput = {
      categories,
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
    };
    const atScale1 = buildFilteredTasksPayload({
      ...baseInput,
      effectiveUiScale: 1,
    });
    const atScale2 = buildFilteredTasksPayload({
      ...baseInput,
      effectiveUiScale: 2,
    });
    expect(atScale2.activeConditions).toEqual(atScale1.activeConditions);
  });

  // feature: MCP-01
  it("lists collapsed category id and name while filtered_tasks keeps its tasks", () => {
    const categories = categoryWithTasks([taskInCat]);
    const payload = buildFilteredTasksPayload({
      categories,
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      collapsed: new Set([categoryCollapseKey(catId)]),
    });
    expect(payload.view.collapsed).toEqual([
      { kind: "category", id: catId, name: "Cat" },
    ]);
    expect(payload.tasks.map((t) => t.id)).toEqual([taskInCat.id]);
  });

  // feature: MCP-01
  it("adds view.visible and collapsed visibility when viewport is supplied", () => {
    const categories = categoryWithTasks([taskInCat]);
    const payload = buildFilteredTasksPayload({
      categories,
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      collapsed: new Set([categoryCollapseKey(catId)]),
      viewport: {
        timelineStart: parseDate("2026-01-01"),
        totalDays: 30,
        scrollX: 0,
        pxPerDay: 10,
        chartWidth: 50,
        scrollY: 0,
        rowHeight: 32,
        bodyHeight: 64,
        visibleRows: [
          {
            type: "category",
            id: catId,
            label: "Cat",
            y: 0,
            collapsed: true,
            summary: null,
            rollupPercent: null,
          },
        ],
      },
    });
    expect(payload.view.visible?.dates).toEqual({
      start: "2026-01-01",
      end: "2026-01-05",
    });
    expect(payload.view.visible?.rows).toEqual([
      { kind: "category", id: catId, name: "Cat" },
    ]);
    expect(payload.tasks[0]?.visibility).toBe("collapsed");
    expect(
      payload.view.visible?.rows.some((row) => row.kind === "task"),
    ).toBe(false);
  });

  // feature: MCP-01
  it("does not add visibility on selected_task when the task has no visible row", () => {
    const categories = categoryWithTasks([taskInCat]);
    const payload = buildSelectedTaskPayload({
      categories,
      filters: { ...filters, search: "nomatch" },
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: taskInCat.id,
      collapsed: new Set(),
      viewport: {
        timelineStart: parseDate("2026-01-01"),
        totalDays: 30,
        scrollX: 0,
        pxPerDay: 10,
        chartWidth: 50,
        scrollY: 0,
        rowHeight: 32,
        bodyHeight: 64,
        visibleRows: [],
      },
    });
    expect(payload.selectedTask?.id).toBe(taskInCat.id);
    expect(payload.selectedTask).not.toHaveProperty("visibility");
  });

  // feature: MCP-01
  it("lists collapsed group id and name", () => {
    const categories = categoryWithTasks([taskInCat]);
    const payload = buildFilteredTasksPayload({
      categories,
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-15",
      memberCatalog: null,
      lineageIds: null,
      collapsed: new Set([groupCollapseKey(grpId)]),
    });
    expect(payload.view.collapsed).toEqual([
      { kind: "group", id: grpId, name: "Grp" },
    ]);
  });

  // feature: MCP-01
  it("lists collapsed outline heading as heading kind", () => {
    const headingId = "00000000-0000-4000-8000-0000000000h1";
    const outline: OutlineRoot = [
      {
        id: headingId,
        name: "見出しだけ",
        children: [taskFixture("00000000-0000-4000-8000-0000000000h2", "下")],
      },
    ];
    const payload = buildSelectedTasksPayload({
      categories: [],
      outline,
      selectedTaskIds: [],
      collapsed: new Set([hierarchyCollapseKey(headingId)]),
    });
    expect(payload.view.collapsed).toEqual([
      { kind: "heading", id: headingId, name: "見出しだけ" },
    ]);
  });

  // feature: MCP-01
  it("uses an empty collapsed array when nothing is folded", () => {
    const payload = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
    });
    expect(payload.view.collapsed).toEqual([]);
  });

  // feature: MCP-01
  it("omits collapsed ids that are not in the document", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      collapsed: new Set([
        categoryCollapseKey("00000000-0000-4000-8000-000000000099"),
      ]),
    });
    expect(view.collapsed).toEqual([]);
  });

  // feature: MCP-01
  it("puts effective scale when preference is auto and it is not a fixed step", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      displayScalePreference: "auto",
      effectiveUiScale: 1.12,
    });
    expect(view.displayScale).toEqual({ preference: "auto", effective: 1.12 });
  });

  // feature: MCP-01
  it("matches effective scale to a fixed preference step", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      displayScalePreference: 1.25,
      effectiveUiScale: 1.25,
    });
    expect(view.displayScale).toEqual({ preference: 1.25, effective: 1.25 });
  });

  // feature: MCP-01
  it("sets row density to compact", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      rowDensity: "compact",
    });
    expect(view.rowDensity).toBe("compact");
  });

  // feature: MCP-01, EDIT-24
  it("view_reportsBubblesHidden", () => {
    const hidden = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      bubblesHidden: true,
    });
    expect(hidden.bubblesHidden).toBe(true);
    const shown = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      bubblesHidden: false,
    });
    expect(shown.bubblesHidden).toBe(false);
  });

  // feature: MCP-01
  it("sets lightning to false when the line is off", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      showLightningLine: false,
    });
    expect(view.lightning).toBe(false);
  });

  // feature: MCP-01
  it("keeps all five column keys and only status on", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      sidebarColumns: {
        start: false,
        end: false,
        duration: false,
        progress: false,
        status: true,
      },
    });
    expect(Object.keys(view.columns).sort()).toEqual(
      ["duration", "end", "progress", "start", "status"].sort(),
    );
    expect(view.columns).toEqual({
      start: false,
      end: false,
      duration: false,
      progress: false,
      status: true,
    });
  });

  // feature: MCP-01
  it("resolves color scheme to dark when preference is system", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      colorSchemePreference: "system",
      resolvedColorScheme: "dark",
    });
    expect(view.colorScheme).toEqual({
      preference: "system",
      effective: "dark",
    });
  });

  // feature: MCP-01
  it("keeps light for both preference and effective when light is chosen", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      colorSchemePreference: "light",
      resolvedColorScheme: "light",
    });
    expect(view.colorScheme).toEqual({
      preference: "light",
      effective: "light",
    });
  });

  // feature: MCP-01
  it("uses default weekends and empty dated arrays when calendar is unset", () => {
    const view = buildMcpViewForReadTools(defaultMcpViewForReadToolsInput([]));
    expect(view.calendar).toEqual({
      source: "default",
      weekends: ["sat", "sun"],
      nonWorkingDays: [],
      workingDays: [],
    });
    expect(view.calendar).not.toHaveProperty("schemaVersion");
    expect(view.calendar).not.toHaveProperty("path");
  });

  // feature: MCP-01, EDIT-24
  it("view_collapsedBubbles_listsCollapsedSpeechBubblesInDocumentOrder", () => {
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      bubbles: [
        {
          id: "b1",
          target: { kind: "row", id: "t1" },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 80,
          text: "first",
        },
        {
          id: "b2",
          target: { kind: "row", id: "t2" },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 80,
          text: "second",
        },
      ],
      collapsedBubbleIds: new Set(["b2"]),
    });
    expect(view.collapsedBubbles).toEqual([{ id: "b2", text: "second" }]);
  });

  // feature: MCP-01
  it("loads calendar weekends and named non-working days without path or schemaVersion", () => {
    const calendar: CalendarDocument = {
      schemaVersion: CALENDAR_SCHEMA_VERSION,
      weekends: ["sat"],
      nonWorkingDays: [
        { date: "2026-01-01", name: "元日" },
        { date: "2026-01-02" },
      ],
      workingDays: [],
    };
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      calendar,
    });
    expect(view.calendar).toEqual({
      source: "loaded",
      weekends: ["sat"],
      nonWorkingDays: [
        { date: "2026-01-01", name: "元日" },
        { date: "2026-01-02" },
      ],
      workingDays: [],
    });
  });

  // feature: MCP-01
  it("includes view on the three read payloads but not on schedule diff", () => {
    const read = buildFilteredTasksPayload({
      categories: [],
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
    });
    const selected = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
    });
    const many = buildSelectedTasksPayload({
      categories: [],
      selectedTaskIds: [],
    });
    const diff = buildScheduleDiffPayload({
      scheduleDiffText: "差分",
      scheduleDiffIsError: false,
    });
    expect(read.view).toBeDefined();
    expect(selected.view).toBeDefined();
    expect(many.view).toBeDefined();
    expect(diff).not.toHaveProperty("view");
  });

  // feature: MCP-01
  it("does not put scroll, zoom, or dialog flags on view", () => {
    const payload = buildFilteredTasksPayload({
      categories: [],
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
    });
    expect(Object.keys(payload.view).sort()).toEqual(
      [
        "bubblesHidden",
        "calendar",
        "collapsed",
        "colorScheme",
        "columns",
        "displayScale",
        "lightning",
        "milestoneGuideLines",
        "rowDensity",
      ].sort(),
    );
  });

  // feature: MCP-01
  it("lists only milestones whose vertical guide line is on", () => {
    const onId = "11111111-1111-4111-8111-111111111111";
    const offId = "22222222-2222-4222-8222-222222222222";
    const groupId = "33333333-3333-4333-8333-333333333333";
    const milestones = [
      {
        id: onId,
        name: "要件確定",
        date: "2026-04-01",
        confidence: "committed" as const,
        groupId,
      },
      {
        id: offId,
        name: "別",
        date: "2026-05-01",
        confidence: "committed" as const,
        groupId,
      },
    ];
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      milestones,
      milestoneGroups: [{ id: groupId, name: "マイルストン" }],
      milestoneGuideLineIds: new Set([onId]),
      milestoneGuideCenterYById: new Map([[onId, 12]]),
    });
    expect(view.milestoneGuideLines).toEqual([
      {
        id: onId,
        name: "要件確定",
        date: "2026-04-01",
        groupId,
        groupName: "マイルストン",
        drawn: true,
      },
    ]);
  });

  // feature: MCP-01
  it("uses an empty milestoneGuideLines array when every line is off", () => {
    const view = buildMcpViewForReadTools(defaultMcpViewForReadToolsInput([]));
    expect(view.milestoneGuideLines).toEqual([]);
  });

  // feature: MCP-01
  it("omits guide line ids that are not in the document", () => {
    const staleId = "99999999-9999-4999-8999-999999999999";
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      milestones: [],
      milestoneGuideLineIds: new Set([staleId]),
    });
    expect(view.milestoneGuideLines).toEqual([]);
  });

  it("orders on milestones in document order and omits stale ids and missing group names", () => {
    const firstId = "11111111-1111-4111-8111-111111111111";
    const secondId = "22222222-2222-4222-8222-222222222222";
    const knownGroupId = "33333333-3333-4333-8333-333333333333";
    const unknownGroupId = "44444444-4444-4444-8444-444444444444";
    const staleId = "99999999-9999-4999-8999-999999999999";
    const milestones = [
      {
        id: firstId,
        name: "先",
        date: "2026-04-01",
        confidence: "committed" as const,
        groupId: knownGroupId,
      },
      {
        id: secondId,
        name: "",
        date: "2026-05-01",
        confidence: "committed" as const,
        groupId: unknownGroupId,
      },
    ];
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      milestones,
      milestoneGroups: [{ id: knownGroupId, name: "既知グループ" }],
      milestoneGuideLineIds: new Set([secondId, staleId, firstId]),
      milestoneGuideCenterYById: new Map([
        [firstId, 10],
        [secondId, 20],
      ]),
    });
    expect(view.milestoneGuideLines).toEqual([
      {
        id: firstId,
        name: "先",
        date: "2026-04-01",
        groupId: knownGroupId,
        groupName: "既知グループ",
        drawn: true,
      },
      {
        id: secondId,
        name: "",
        date: "2026-05-01",
        groupId: unknownGroupId,
        drawn: true,
      },
    ]);
  });

  // feature: MCP-01
  it("sets drawn false when the milestone is on but not in the band", () => {
    const onId = "11111111-1111-4111-8111-111111111111";
    const groupId = "33333333-3333-4333-8333-333333333333";
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput([]),
      milestones: [
        {
          id: onId,
          name: "要件確定",
          date: "2026-04-01",
          confidence: "committed" as const,
          groupId,
        },
      ],
      milestoneGroups: [{ id: groupId, name: "マイルストン" }],
      milestoneGuideLineIds: new Set([onId]),
      milestoneGuideCenterYById: new Map(),
    });
    expect(view.milestoneGuideLines).toEqual([
      {
        id: onId,
        name: "要件確定",
        date: "2026-04-01",
        groupId,
        groupName: "マイルストン",
        drawn: false,
      },
    ]);
  });

  // feature: MCP-01
  it("puts milestoneGuideLines on the three read payloads and not on schedule diff", () => {
    const read = buildSelectedTaskPayload({
      categories: [],
      milestones: [],
      milestoneGroups: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
    });
    const many = buildSelectedTasksPayload({
      categories: [],
      selectedTaskIds: [],
    });
    const filtered = buildFilteredTasksPayload({
      categories: [],
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      milestoneGroups: [],
      milestones: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
    });
    const diff = buildScheduleDiffPayload({
      scheduleDiffText: "差分",
      scheduleDiffIsError: false,
    });
    expect(read).not.toBeNull();
    expect(read!.view.milestoneGuideLines).toEqual([]);
    expect(many.view.milestoneGuideLines).toEqual([]);
    expect(filtered.view.milestoneGuideLines).toEqual([]);
    expect(diff).not.toHaveProperty("view");

    const onId = "11111111-1111-4111-8111-111111111111";
    const groupId = "33333333-3333-4333-8333-333333333333";
    const milestones = [
      {
        id: onId,
        name: "要件確定",
        date: "2026-04-01",
        confidence: "committed" as const,
        groupId,
      },
    ];
    const milestoneGroups = [{ id: groupId, name: "マイルストン" }];
    const guideLineIds = new Set([onId]);
    const centerMap = new Map([[onId, 12]]);
    const guideContext = {
      milestones,
      milestoneGroups,
      milestoneGuideLineIds: guideLineIds,
      milestoneGuideCenterYById: centerMap,
    };
    const readOn = buildSelectedTaskPayload({
      categories: [],
      filters,
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      selectedTaskId: null,
      ...guideContext,
    });
    const manyOn = buildSelectedTasksPayload({
      categories: [],
      selectedTaskIds: [],
      ...guideContext,
    });
    const filteredOn = buildFilteredTasksPayload({
      categories: [],
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      ...guideContext,
    });
    const drawnGuideLine = [
      {
        id: onId,
        name: "要件確定",
        date: "2026-04-01",
        groupId,
        groupName: "マイルストン",
        drawn: true,
      },
    ];
    expect(readOn!.view.milestoneGuideLines).toEqual(drawnGuideLine);
    expect(manyOn.view.milestoneGuideLines).toEqual(drawnGuideLine);
    expect(filteredOn.view.milestoneGuideLines).toEqual(drawnGuideLine);

    const undrawnGuideLine = [{ ...drawnGuideLine[0]!, drawn: false }];
    const noCenterMap = new Map<string, number>();
    const filteredUndrawn = buildFilteredTasksPayload({
      categories: [],
      filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      ...guideContext,
      milestoneGuideCenterYById: noCenterMap,
    });
    expect(filteredUndrawn.view.milestoneGuideLines).toEqual(undrawnGuideLine);
  });

  // feature: VIEW-16, MCP-01
  it("includes view.explanation when explanation view is active", () => {
    const t = taskFixture("00000000-0000-4000-8000-000000000010", "Explain");
    const categories = categoryWithTasks([t]);
    const userCollapsed = new Set([categoryCollapseKey(categories[0]!.id)]);
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput(categories),
      userCollapsed,
      collapsed: userCollapsed,
      explanationView: {
        taskIds: new Set([t.id]),
        collapseOverride: new Set<string>(),
        collapsedBubbleOverride: null,
        milestoneGroupIds: null,
        milestoneIds: null,
      },
    });
    expect(view.explanation).toEqual({
      taskIds: [t.id],
      baseCollapsed: [
        {
          kind: "category",
          id: categories[0]!.id,
          name: categories[0]!.name,
        },
      ],
    });
    expect(view.collapsed).toEqual([]);
  });

  // feature: VIEW-16, MCP-01
  it("omits view.explanation when explanation is inactive", () => {
    const view = buildMcpViewForReadTools(defaultMcpViewForReadToolsInput([]));
    expect(view.explanation).toBeUndefined();
  });

  // feature: VIEW-16, MCP-01
  it("includes view.explanation milestoneGroupIds and milestoneIds", () => {
    const categories = categoryWithTasks([
      taskFixture("00000000-0000-4000-8000-000000000010", "T"),
    ]);
    const milestoneGroups = [{ id: "mg1", name: "G" }];
    const milestones = [
      {
        id: "ms1",
        name: "M",
        date: "2026-01-01",
        confidence: "committed" as const,
        groupId: "mg1",
      },
    ];
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput(categories),
      milestoneGroups,
      milestones,
      explanationView: {
        taskIds: null,
        collapseOverride: null,
        collapsedBubbleOverride: null,
        milestoneGroupIds: new Set(["mg1"]),
        milestoneIds: new Set(["ms1"]),
      },
    });
    expect(view.explanation).toEqual({
      milestoneGroupIds: ["mg1"],
      milestoneIds: ["ms1"],
      baseCollapsed: [],
    });
  });

  // feature: VIEW-16, MCP-01, EDIT-24
  it("includes view.explanation.baseCollapsedBubbles when bubble override is active", () => {
    const t = taskFixture("00000000-0000-4000-8000-000000000010", "Explain");
    const categories = categoryWithTasks([t]);
    const bubbles = [
      {
        id: "b1",
        text: "memo",
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 100,
        target: { kind: "row" as const, id: t.id },
      },
      {
        id: "b2",
        text: "other",
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 120,
        target: { kind: "row" as const, id: t.id },
      },
    ];
    const userCollapsedBubbles = new Set(["b2"]);
    const view = buildMcpViewForReadTools({
      ...defaultMcpViewForReadToolsInput(categories),
      bubbles,
      userCollapsedBubbleIds: userCollapsedBubbles,
      collapsedBubbleIds: userCollapsedBubbles,
      explanationView: {
        taskIds: null,
        collapseOverride: null,
        collapsedBubbleOverride: new Set(["b1"]),
        milestoneGroupIds: null,
        milestoneIds: null,
      },
    });
    expect(view.collapsedBubbles).toEqual([{ id: "b1", text: "memo" }]);
    expect(view.explanation?.baseCollapsedBubbles).toEqual([
      { id: "b2", text: "other" },
    ]);
  });

  it("includes explanationOverlay when translucent", () => {
    const payload = buildFilteredTasksPayload({
      ...defaultMcpViewForReadToolsInput([]),
      categories: [],
      filters: defaultScheduleFilterViewState().filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      explanationOverlay: { translucent: true, marks: [], patterns: [] },
      explanationOverlayBuild: {
        visibleRows: [],
        pxPerDay: 1,
        scrollX: 0,
        scrollY: 0,
        rowHeight: 0,
        bodyHeight: 0,
        chartWidth: 0,
        timelineStart: new Date("2026-01-01T00:00:00.000Z"),
        liveAnchors: new Map(),
      },
    });
    expect(payload.explanationOverlay).toEqual({ translucent: true, marks: [] });
    expect(payload.view.explanation).toBeUndefined();
  });

  it("omits explanationOverlay when translucent is off", () => {
    const payload = buildFilteredTasksPayload({
      ...defaultMcpViewForReadToolsInput([]),
      categories: [],
      filters: defaultScheduleFilterViewState().filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      explanationOverlay: null,
    });
    expect(payload.explanationOverlay).toBeUndefined();
  });

  it("explanationOverlay is outside tasks and view.explanation", () => {
    const t = taskFixture("00000000-0000-4000-8000-000000000010", "Explain");
    const categories = categoryWithTasks([t]);
    const payload = buildFilteredTasksPayload({
      ...defaultMcpViewForReadToolsInput(categories),
      categories,
      filters: defaultScheduleFilterViewState().filters,
      lineageTaskId: null,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      today: "2026-01-01",
      memberCatalog: null,
      lineageIds: null,
      explanationOverlay: { translucent: true, marks: [], patterns: [] },
      explanationView: {
        taskIds: new Set([t.id]),
        collapseOverride: null,
        collapsedBubbleOverride: null,
        milestoneGroupIds: null,
        milestoneIds: null,
      },
      userCollapsed: new Set(),
      collapsed: new Set(),
      explanationOverlayBuild: {
        visibleRows: [],
        pxPerDay: 1,
        scrollX: 0,
        scrollY: 0,
        rowHeight: 0,
        bodyHeight: 0,
        chartWidth: 0,
        timelineStart: new Date("2026-01-01T00:00:00.000Z"),
        liveAnchors: new Map(),
      },
    });
    expect(payload.explanationOverlay).toEqual({ translucent: true, marks: [] });
    expect(payload.view.explanation?.taskIds).toEqual([t.id]);
    expect(
      payload.tasks.every((task) => !("explanationOverlay" in task)),
    ).toBe(true);
  });
});

describe("mcpReadToolsPayloadToToolBody", () => {
  const payload = { view: { collapsed: [] }, tasks: [] };

  // feature: MCP-01
  it("adds screenCapture message when screenshot failed", () => {
    const body = mcpReadToolsPayloadToToolBody(payload, { ok: false });
    expect(body).not.toEqual({ tooLarge: true });
    if ("tooLarge" in body) throw new Error("unexpected tooLarge");
    expect(body.content).toHaveLength(1);
    expect(body.content[0].type).toBe("text");
    const parsed = JSON.parse((body.content[0] as { text: string }).text);
    expect(parsed.screenCapture).toEqual({
      message: MCP_SCREEN_CAPTURE_FAILED_MESSAGE,
    });
  });

  it("appends PNG after JSON text when screenshot succeeded", () => {
    const body = mcpReadToolsPayloadToToolBody(payload, {
      ok: true,
      base64: "aGVsbG8=",
      mimeType: "image/png",
    });
    if ("tooLarge" in body) throw new Error("unexpected tooLarge");
    expect(body.content).toHaveLength(2);
    expect(body.content[0].type).toBe("text");
    expect(body.content[1]).toEqual({
      type: "image",
      data: "aGVsbG8=",
      mimeType: "image/png",
    });
  });

  // feature: MCP-01
  it("returns text only with too-large message when image makes body exceed limit", () => {
    const huge = "A".repeat(11 * 1024 * 1024);
    const body = mcpReadToolsPayloadToToolBody(payload, {
      ok: true,
      base64: huge,
      mimeType: "image/png",
    });
    if ("tooLarge" in body) throw new Error("unexpected tooLarge");
    expect(body.content).toHaveLength(1);
    const parsed = JSON.parse((body.content[0] as { text: string }).text);
    expect(parsed.screenCapture).toEqual({
      message: MCP_SCREEN_CAPTURE_TOO_LARGE_MESSAGE,
    });
  });
});

describe("mcpMembersForReadTools", () => {
  const workspaceMembers = [
    { id: "ws", name: "Workspace" },
  ] satisfies Member[];
  const appMembers = [{ id: "app", name: "App" }] satisfies Member[];

  // feature: MCP-01
  it("uses workspace file when path is set and load succeeded", () => {
    expect(
      mcpMembersForReadTools({
        inWorkspace: true,
        workspaceMembersPath: "/tmp/team.members.json",
        workspaceMembers: {
          kind: "loaded",
          label: "team.members.json",
          members: workspaceMembers,
        },
        appMembers,
      }),
    ).toEqual(workspaceMembers);
  });

  // feature: MCP-01
  it("uses app catalog when not in workspace", () => {
    expect(
      mcpMembersForReadTools({
        inWorkspace: false,
        workspaceMembersPath: null,
        workspaceMembers: null,
        appMembers,
      }),
    ).toEqual(appMembers);
  });

  // feature: MCP-01
  it("uses app catalog when workspace members path is missing", () => {
    expect(
      mcpMembersForReadTools({
        inWorkspace: true,
        workspaceMembersPath: null,
        workspaceMembers: { kind: "unset" },
        appMembers,
      }),
    ).toEqual(appMembers);
  });

  // feature: MCP-01
  it("uses app catalog when workspace members failed to load", () => {
    expect(
      mcpMembersForReadTools({
        inWorkspace: true,
        workspaceMembersPath: "/tmp/team.members.json",
        workspaceMembers: { kind: "error", message: "読めない" },
        appMembers,
      }),
    ).toEqual(appMembers);
  });

  // feature: MCP-01
  it("returns empty array when app catalog is unselected", () => {
    expect(
      mcpMembersForReadTools({
        inWorkspace: false,
        workspaceMembersPath: null,
        workspaceMembers: null,
        appMembers: null,
      }),
    ).toEqual([]);
  });
});

describe("buildSelectedBubblesPayload", () => {
  const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const BUBBLE_TASK = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const BUBBLE_CAT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc";
  const BUBBLE_GROUP = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbd";
  const BUBBLE_HEAD = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbe";
  const CATEGORY = "c1000001-0000-4000-8000-000000000001";
  const GROUP = "d1000001-0000-4000-8000-000000000001";
  const HEADING = "h1000001-0000-4000-8000-000000000001";

  const baseTask = {
    id: TASK,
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
      id: CATEGORY,
      name: "要件",
      groups: [
        {
          id: GROUP,
          name: "詳細",
          tasks: [baseTask],
        },
      ],
    },
  ];

  const outline = [{ id: HEADING, name: "見出しA", children: [] }];

  function bubble(
    id: string,
    rowId: string,
    text: string,
  ): SpeechBubble {
    return {
      id,
      target: { kind: "row", id: rowId },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -40,
      width: 160,
      text,
    };
  }

  const bubbles = [
    bubble(BUBBLE_TASK, TASK, "タスクメモ"),
    bubble(BUBBLE_CAT, CATEGORY, "カテゴリ"),
    bubble(BUBBLE_GROUP, GROUP, "グループ"),
    bubble(BUBBLE_HEAD, HEADING, "見出し"),
  ];

  const taskVisibleRow: VisibleRow = {
    type: "task",
    y: 32,
    task: baseTask,
  };

  // feature: MCP-01
  it("returns an empty array when nothing is selected", () => {
    expect(
      buildSelectedBubblesPayload({
        categories,
        bubbles,
        selectedBubbleIds: [],
        visibleRows: [taskVisibleRow],
      }).bubbles,
    ).toEqual([]);
  });

  // feature: MCP-01, EDIT-24
  it("selectedBubbles_reportsTargetAndAttach", () => {
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
    });
    expect(payload.bubbles).toEqual([
      {
        id: BUBBLE_TASK,
        text: "タスクメモ",
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 12,
        dy: -40,
        width: 160,
        collapsed: false,
        visible: true,
        target: { kind: "task", id: TASK, name: "設計" },
      },
    ]);
  });

  it("selected_bubbles_includesCollapsedFlag", () => {
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
      collapsedBubbleIds: new Set([BUBBLE_TASK]),
    });
    expect(payload.bubbles[0]?.collapsed).toBe(true);
  });

  it("selectedBubbles_includesFillWhenSet", () => {
    const colored: SpeechBubble = {
      ...bubble(BUBBLE_TASK, TASK, "色付き"),
      fill: "#aabbcc",
      textColor: "#112233",
    };
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles: [colored],
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
    });
    expect(payload.bubbles[0]?.fill).toBe("#aabbcc");
    expect(payload.bubbles[0]?.textColor).toBe("#112233");

    const plain = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
    });
    expect(plain.bubbles[0]).not.toHaveProperty("fill");
    expect(plain.bubbles[0]).not.toHaveProperty("textColor");
  });

  it("selectedBubbles_includesBoldAndFontSizeWhenSet", () => {
    const styled: SpeechBubble = {
      ...bubble(BUBBLE_TASK, TASK, "太字大"),
      bold: true,
      fontSize: "lg",
    };
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles: [styled],
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
    });
    expect(payload.bubbles[0]?.bold).toBe(true);
    expect(payload.bubbles[0]?.fontSize).toBe("lg");

    const plain = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
    });
    expect(plain.bubbles[0]).not.toHaveProperty("bold");
    expect(plain.bubbles[0]).not.toHaveProperty("fontSize");
  });

  it("selectedBubbles_includesTextAlignWhenSet", () => {
    const centered: SpeechBubble = {
      ...bubble(BUBBLE_TASK, TASK, "中央寄せ"),
      textAlign: "center",
    };
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles: [centered],
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
    });
    expect(payload.bubbles[0]?.textAlign).toBe("center");

    const plain = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [taskVisibleRow],
    });
    expect(plain.bubbles[0]).not.toHaveProperty("textAlign");
  });

  // feature: MCP-01
  it("resolves category and group names", () => {
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_CAT, BUBBLE_GROUP],
      visibleRows: [],
    });
    expect(payload.bubbles.map((b) => b.target)).toEqual([
      { kind: "category", id: CATEGORY, name: "要件" },
      { kind: "group", id: GROUP, name: "詳細" },
    ]);
  });

  // feature: MCP-01
  it("resolves heading name in outline storage", () => {
    const payload = buildSelectedBubblesPayload({
      categories: [],
      outline,
      bubbles: [bubble(BUBBLE_HEAD, HEADING, "見出し")],
      selectedBubbleIds: [BUBBLE_HEAD],
      visibleRows: [],
    });
    expect(payload.bubbles[0]?.target).toEqual({
      kind: "heading",
      id: HEADING,
      name: "見出しA",
    });
  });

  // feature: MCP-01
  it("keeps a hidden target row with visible false", () => {
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [],
    });
    expect(payload.bubbles).toHaveLength(1);
    expect(payload.bubbles[0]?.visible).toBe(false);
  });

  // feature: MCP-01
  it("omits deleted bubble ids and rows without omitting as error", () => {
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [
        BUBBLE_TASK,
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
      ],
      visibleRows: [taskVisibleRow],
    });
    expect(payload.bubbles).toHaveLength(1);
    expect(payload.bubbles[0]?.id).toBe(BUBBLE_TASK);

    const goneRow = buildSelectedBubblesPayload({
      categories,
      bubbles: [bubble(BUBBLE_TASK, "gone-row-id", "x")],
      selectedBubbleIds: [BUBBLE_TASK],
      visibleRows: [],
    });
    expect(goneRow.bubbles).toEqual([]);
  });

  // feature: EDIT-24, MCP-01
  it("selectedBubbles_reportsMilestoneTarget", () => {
    const MS = "f2000001-0000-4000-8000-000000000001";
    const MS_GROUP = "c2000001-0000-4000-8000-000000000001";
    const bandLayout = layoutMilestoneBand(
      [{ id: MS_GROUP, name: "G" }],
      [
        {
          id: MS,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      new Set([MS_GROUP]),
      22,
      11,
      11,
      26,
      "screen",
    );
    const msSpeechBubble: SpeechBubble = {
      id: "d2000001-0000-4000-8000-000000000001",
      target: { kind: "milestone", id: MS },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -30,
      width: 140,
      text: "星吹き出し",
    };
    const chartMilestoneVisibility: ChartMilestoneBubbleVisibilityInput = {
        milestoneBandLayout: bandLayout,
        milestones: [
          {
            id: MS,
            name: "星",
            date: "2026-01-07",
            confidence: "committed",
            groupId: MS_GROUP,
          },
        ],
        milestoneBandHeight: bandLayout.totalHeight,
        scrollX: 0,
        viewportWidth: 800,
        pxPerDay: 22,
        viewStart: parseDate("2026-01-06"),
        effectiveUiScale: 1,
        milestoneDiamondSize: 11,
        bubblesHidden: false,
        collapsedBubbleIds: new Set(),
      };
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles: [msSpeechBubble],
      selectedBubbleIds: [msSpeechBubble.id],
      visibleRows: [taskVisibleRow],
      chartMilestoneVisibility,
    });
    expect(payload.bubbles[0]?.target).toEqual({
      kind: "milestone",
      id: MS,
      name: "星",
    });
    expect(payload.bubbles[0]?.visible).toBe(true);
  });

  // feature: EDIT-24, MCP-01
  it("selectedBubbles_reportsPredecessorPeer", () => {
    const FROM = TASK;
    const TO = "e1000001-0000-4000-8000-000000000099";
    const secondTask = {
      ...baseTask,
      id: TO,
      name: "後続",
      predecessors: [FROM],
      start: "2026-01-05",
      end: "2026-01-06",
    };
    const categoriesWithLink = [
      {
        id: CATEGORY,
        name: "要件",
        groups: [
          {
            id: GROUP,
            name: "詳細",
            tasks: [baseTask, secondTask],
          },
        ],
      },
    ];
    const secondRow: VisibleRow = {
      type: "task",
      y: 64,
      task: secondTask,
    };
    const linkBubble: SpeechBubble = {
      id: "c4000001-0000-4000-8000-000000000001",
      target: { kind: "predecessor", id: TO, peer: FROM },
      attach: { side: "right", ratio: 0.5 },
      dx: 12,
      dy: -30,
      width: 140,
      text: "線選択",
    };
    const chartLinkVisibility: ChartLinkBubbleVisibilityInput = {
      linkPolylines: [
        {
          fromId: FROM,
          toId: TO,
          kind: "predecessor",
          broken: false,
          points: [40, 20, 120, 20, 120, 40],
        },
      ],
      scrollX: 0,
      viewportWidth: 800,
      viewportHeight: 400,
      effectiveUiScale: 1,
      bubblesHidden: false,
      collapsedBubbleIds: new Set(),
    };
    const payload = buildSelectedBubblesPayload({
      categories: categoriesWithLink,
      bubbles: [linkBubble],
      selectedBubbleIds: [linkBubble.id],
      visibleRows: [taskVisibleRow, secondRow],
      chartLinkVisibility,
    });
    expect(payload.bubbles[0]?.target).toEqual({
      kind: "predecessor",
      id: TO,
      peer: FROM,
      name: `${taskVisibleRow.task.name} → 後続`,
    });
    expect(payload.bubbles[0]?.visible).toBe(true);
  });

  // feature: EDIT-24, MCP-01
  it("selectedBubbles_reportsBarTarget", () => {
    const BAR_BUBBLE = "c3000001-0000-4000-8000-000000000001";
    const barSpeechBubble: SpeechBubble = {
      id: BAR_BUBBLE,
      target: { kind: "bar", id: TASK },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -30,
      width: 140,
      text: "棒選択",
    };
    const chartBarVisibility: ChartBarBubbleVisibilityInput = {
      visibleRows: [taskVisibleRow],
      scrollX: 0,
      scrollY: 0,
      viewportWidth: 800,
      viewportHeight: 400,
      rowHeight: 32,
      barHeight: 14,
      pxPerDay: 22,
      viewStart: parseDate("2026-01-01"),
      effectiveUiScale: 1,
      bubblesHidden: false,
      collapsedBubbleIds: new Set(),
    };
    const visiblePayload = buildSelectedBubblesPayload({
      categories,
      bubbles: [barSpeechBubble],
      selectedBubbleIds: [BAR_BUBBLE],
      visibleRows: [taskVisibleRow],
      chartBarVisibility,
    });
    expect(visiblePayload.bubbles[0]?.target).toEqual({
      kind: "bar",
      id: TASK,
      name: taskVisibleRow.task.name,
    });
    expect(visiblePayload.bubbles[0]?.visible).toBe(true);

    const hiddenPayload = buildSelectedBubblesPayload({
      categories,
      bubbles: [barSpeechBubble],
      selectedBubbleIds: [BAR_BUBBLE],
      visibleRows: [taskVisibleRow],
      chartBarVisibility: { ...chartBarVisibility, bubblesHidden: true },
    });
    expect(hiddenPayload.bubbles[0]?.visible).toBe(false);
  });

  // feature: MCP-01, EDIT-24
  it("selectedBubbles_childBubbleTargetReportsBubbleKind", () => {
    const PARENT = "c2000001-0000-4000-8000-000000000001";
    const CHILD = "c2000002-0000-4000-8000-000000000002";
    const bubbles: SpeechBubble[] = [
      {
        id: PARENT,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 12,
        dy: -40,
        width: 160,
        text: "親",
      },
      {
        id: CHILD,
        target: { kind: "bubble", id: PARENT },
        attach: { side: "top" as const, ratio: 0.5 },
        dx: 0,
        dy: -8,
        width: 120,
        text: "子",
      },
    ];
    const payload = buildSelectedBubblesPayload({
      categories,
      bubbles,
      selectedBubbleIds: [CHILD],
      visibleRows: [taskVisibleRow],
    });
    expect(payload.bubbles).toEqual([
      {
        id: CHILD,
        text: "子",
        attach: { side: "top" as const, ratio: 0.5 },
        dx: 0,
        dy: -8,
        width: 120,
        collapsed: false,
        visible: true,
        target: { kind: "bubble", id: PARENT },
      },
    ]);
  });
});
