import { describe, expect, it } from "vitest";
import {
  defaultScheduleFilterViewState,
  isDefaultScheduleFilterViewState,
  parseScheduleFilterPersistence,
  pruneContextFromScheduleDocument,
  pruneScheduleFilterViewState,
  serializeScheduleFilterPersistence,
  SCHEDULE_FILTER_PERSISTENCE_VERSION,
  viewStateFromPersistence,
} from "./scheduleFilterPersistence";
import { UNASSIGNED_FILTER } from "../../../model/types";

const PATH = "/tmp/project/schedule.json";

describe("parseScheduleFilterPersistence", () => {
  // feature: SYNC-03
  it("accepts a valid file", () => {
    const state = defaultScheduleFilterViewState();
    state.filters.assignee = "member-1";
    const text = serializeScheduleFilterPersistence(PATH, state);
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.version).toBe(SCHEDULE_FILTER_PERSISTENCE_VERSION);
    expect(parsed.data.filters.assignee).toBe("member-1");
  });

  it("treats missing hiddenMilestoneIds as empty", () => {
    const text = JSON.stringify({
      version: 1,
      path: PATH,
      filters: defaultScheduleFilterViewState().filters,
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      collapsedCategoryIds: [],
      collapsedGroupIds: [],
    });
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.hiddenMilestoneIds).toEqual([]);
  });

  it("rejects wrong path", () => {
    const text = serializeScheduleFilterPersistence(PATH, defaultScheduleFilterViewState());
    expect(parseScheduleFilterPersistence(text, "/other.json").ok).toBe(false);
  });

  it("rejects invalid JSON", () => {
    expect(parseScheduleFilterPersistence("{", PATH).ok).toBe(false);
  });

  it("rejects wrong version", () => {
    const text = JSON.stringify({
      version: 3,
      path: PATH,
      filters: defaultScheduleFilterViewState().filters,
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    expect(parseScheduleFilterPersistence(text, PATH).ok).toBe(false);
  });

  it("accepts version 2 with fieldFilters", () => {
    const text = JSON.stringify({
      version: 2,
      path: PATH,
      filters: {
        ...defaultScheduleFilterViewState().filters,
        fieldFilters: {
          memo: { empty: "any", text: "レビュー" },
        },
      },
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.version).toBe(2);
    expect(parsed.data.filters.fieldFilters?.memo?.text).toBe("レビュー");
  });

  it("loads version 1 without fieldFilters as empty", () => {
    const text = JSON.stringify({
      version: 1,
      path: PATH,
      filters: defaultScheduleFilterViewState().filters,
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const view = viewStateFromPersistence(parsed.data);
    expect(view.filters.fieldFilters).toEqual({});
  });

  it("loads version 1 with other filters while fieldFilters stay empty", () => {
    const text = JSON.stringify({
      version: 1,
      path: PATH,
      filters: {
        ...defaultScheduleFilterViewState().filters,
        status: "in-progress",
        fieldFilters: { memo: { empty: "any", text: "ignored" } },
      },
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const view = viewStateFromPersistence(parsed.data);
    expect(view.filters.fieldFilters).toEqual({});
    expect(view.filters.status).toBe("in-progress");
  });

  it("loads version 2 skipping invalid field filter keys", () => {
    const text = JSON.stringify({
      version: 2,
      path: PATH,
      filters: {
        ...defaultScheduleFilterViewState().filters,
        status: "in-progress",
        fieldFilters: {
          memo: { empty: "any", text: "ok" },
          score: { empty: "bad" },
        },
      },
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.filters.fieldFilters).toEqual({
      memo: { empty: "any", text: "ok" },
    });
    expect(parsed.data.filters.status).toBe("in-progress");
  });

  it("rejects filters when fieldFilters is not an object", () => {
    const text = JSON.stringify({
      version: 2,
      path: PATH,
      filters: {
        ...defaultScheduleFilterViewState().filters,
        fieldFilters: [],
      },
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    expect(parseScheduleFilterPersistence(text, PATH).ok).toBe(false);
  });

  it("accepts a file without collapse arrays", () => {
    const text = JSON.stringify({
      version: 1,
      path: PATH,
      filters: defaultScheduleFilterViewState().filters,
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.collapsedCategoryIds).toEqual([]);
    expect(parsed.data.collapsedGroupIds).toEqual([]);
  });

  it("rejects invalid collapsedCategoryIds", () => {
    const text = JSON.stringify({
      version: 1,
      path: PATH,
      filters: defaultScheduleFilterViewState().filters,
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      collapsedCategoryIds: "not-array",
    });
    expect(parseScheduleFilterPersistence(text, PATH).ok).toBe(false);
  });

  it("accepts a status id that is not in the built-in list", () => {
    const text = JSON.stringify({
      version: 1,
      path: PATH,
      filters: { ...defaultScheduleFilterViewState().filters, status: "review" },
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    expect(parseScheduleFilterPersistence(text, PATH).ok).toBe(true);
  });

  it("rejects an empty status", () => {
    const text = JSON.stringify({
      version: 1,
      path: PATH,
      filters: { ...defaultScheduleFilterViewState().filters, status: "" },
      searchField: "name",
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
    });
    expect(parseScheduleFilterPersistence(text, PATH).ok).toBe(false);
  });

  it("serializes collapse ids in sorted order", () => {
    const state = defaultScheduleFilterViewState();
    state.collapsedCategoryIds = ["c2", "c1"];
    state.collapsedGroupIds = ["g2", "g1"];
    const text = serializeScheduleFilterPersistence(PATH, state);
    const parsed = JSON.parse(text) as {
      collapsedCategoryIds: string[];
      collapsedGroupIds: string[];
    };
    expect(parsed.collapsedCategoryIds).toEqual(["c1", "c2"]);
    expect(parsed.collapsedGroupIds).toEqual(["g1", "g2"]);
  });
});

describe("isDefaultScheduleFilterViewState", () => {
  it("is true for defaults", () => {
    expect(isDefaultScheduleFilterViewState(defaultScheduleFilterViewState())).toBe(
      true,
    );
  });

  it("is true when only searchField is note with empty searches", () => {
    const state = defaultScheduleFilterViewState();
    state.searchField = "note";
    expect(isDefaultScheduleFilterViewState(state)).toBe(true);
  });

  it("is false when a filter is active", () => {
    const state = defaultScheduleFilterViewState();
    state.filters.status = "in-progress";
    expect(isDefaultScheduleFilterViewState(state)).toBe(false);
  });

  it("is false when band lines are hidden", () => {
    const state = defaultScheduleFilterViewState();
    state.hiddenMilestoneGroupIds = ["g1"];
    expect(isDefaultScheduleFilterViewState(state)).toBe(false);
  });

  it("is false when a category is collapsed", () => {
    const state = defaultScheduleFilterViewState();
    state.collapsedCategoryIds = ["c1"];
    expect(isDefaultScheduleFilterViewState(state)).toBe(false);
  });

  it("is false when only collapse is set", () => {
    const state = defaultScheduleFilterViewState();
    state.collapsedGroupIds = ["g1"];
    expect(isDefaultScheduleFilterViewState(state)).toBe(false);
  });
});

describe("pruneScheduleFilterViewState", () => {
  const categories = [
    {
      id: "c1",
      name: "C",
      groups: [
        {
          id: "g1",
          name: "G",
          tasks: [
            {
              id: "t1",
              name: "T",
              start: "2026-01-01",
              end: "2026-01-02",
              assigneeIds: [],
              status: "not-started" as const,
              progress: 0,
              confidence: "tentative" as const,
              predecessors: [],
              milestoneId: null,
              tags: ["alpha"],
            },
          ],
        },
      ],
    },
  ];
  const milestones = [
    {
      id: "m1",
      name: "M",
      date: "2026-06-01",
      confidence: "committed" as const,
      groupId: "mg1",
    },
  ];
  const milestoneGroups = [{ id: "mg1", name: "MG" }, { id: "mg2", name: "MG2" }];

  it("keeps field filters when pruneFieldFilters is false and definitions are empty", () => {
    const state = defaultScheduleFilterViewState();
    state.filters.fieldFilters = {
      memo: { empty: "any", text: "レビュー" },
    };
    const pruned = pruneScheduleFilterViewState(
      state,
      {
        categories,
        milestones,
        milestoneGroups,
        knownMemberIds: new Set(),
        fields: [],
      },
      { pruneFieldFilters: false },
    );
    expect(pruned.filters.fieldFilters?.memo?.text).toBe("レビュー");
  });

  it("clears unknown assignee", () => {
    const state = defaultScheduleFilterViewState();
    state.filters.assignee = "gone";
    const pruned = pruneScheduleFilterViewState(state, {
      categories,
      milestones,
      milestoneGroups,
      knownMemberIds: new Set(["m1"]),
    });
    expect(pruned.filters.assignee).toBe("all");
  });

  it("keeps unassigned filter without catalog", () => {
    const state = defaultScheduleFilterViewState();
    state.filters.assignee = UNASSIGNED_FILTER;
    const pruned = pruneScheduleFilterViewState(state, {
      categories,
      milestones,
      milestoneGroups,
      knownMemberIds: new Set(),
    });
    expect(pruned.filters.assignee).toBe(UNASSIGNED_FILTER);
  });

  it("clears unknown milestone and tags", () => {
    const state = defaultScheduleFilterViewState();
    state.filters.milestone = "gone";
    state.filters.tags = ["alpha", "beta"];
    const pruned = pruneScheduleFilterViewState(state, {
      categories,
      milestones,
      milestoneGroups,
      knownMemberIds: new Set(),
    });
    expect(pruned.filters.milestone).toBe("all");
    expect(pruned.filters.tags).toEqual(["alpha"]);
  });

  it("drops hidden group ids missing from document", () => {
    const state = defaultScheduleFilterViewState();
    state.hiddenMilestoneGroupIds = ["mg1", "missing"];
    const pruned = pruneScheduleFilterViewState(state, {
      categories,
      milestones,
      milestoneGroups,
      knownMemberIds: new Set(),
    });
    expect(pruned.hiddenMilestoneGroupIds).toEqual(["mg1"]);
  });

  it("keeps unknown assignee when assignee pruning is off", () => {
    const state = defaultScheduleFilterViewState();
    state.filters.assignee = "gone";
    const pruned = pruneScheduleFilterViewState(
      state,
      {
        categories,
        milestones,
        milestoneGroups,
        knownMemberIds: new Set(),
      },
      { pruneAssignee: false },
    );
    expect(pruned.filters.assignee).toBe("gone");
  });

  it("keeps hidden band lines for groups in the loaded document", () => {
    const state = defaultScheduleFilterViewState();
    state.hiddenMilestoneGroupIds = ["mg1", "mg2"];
    const pruned = pruneScheduleFilterViewState(state, {
      categories,
      milestones,
      milestoneGroups,
      knownMemberIds: new Set(),
    });
    expect(pruned.hiddenMilestoneGroupIds).toEqual(["mg1", "mg2"]);
  });

  it("drops collapsed ids missing from document", () => {
    const state = defaultScheduleFilterViewState();
    state.collapsedCategoryIds = ["c1", "missing-cat"];
    state.collapsedGroupIds = ["g1", "missing-grp"];
    const pruned = pruneScheduleFilterViewState(state, {
      categories,
      milestones,
      milestoneGroups,
      knownMemberIds: new Set(),
    });
    expect(pruned.collapsedCategoryIds).toEqual(["c1"]);
    expect(pruned.collapsedGroupIds).toEqual(["g1"]);
  });

  it("keeps unknown collapse ids when collapse pruning is off", () => {
    const state = defaultScheduleFilterViewState();
    state.collapsedCategoryIds = ["missing-cat"];
    const pruned = pruneScheduleFilterViewState(
      state,
      {
        categories,
        milestones,
        milestoneGroups,
        knownMemberIds: new Set(),
      },
      { pruneCollapse: false },
    );
    expect(pruned.collapsedCategoryIds).toEqual(["missing-cat"]);
  });
});

describe("collapsedBubbleIds persistence", () => {
  // feature: SYNC-03, EDIT-24
  it("serializeScheduleFilterPersistence_keepsCollapsedBubbleIds", () => {
    const state = defaultScheduleFilterViewState();
    state.collapsedBubbleIds = ["b2", "b1"];
    const text = serializeScheduleFilterPersistence(PATH, state);
    const parsed = parseScheduleFilterPersistence(text, PATH);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.collapsedBubbleIds).toEqual(["b1", "b2"]);
    }
    expect(isDefaultScheduleFilterViewState(state)).toBe(false);
  });

  // feature: SYNC-03, EDIT-24
  it("parseScheduleFilterPersistence_treatsMissingCollapsedBubbleIdsAsEmpty", () => {
    const file = {
      version: 2 as const,
      path: PATH,
      filters: defaultScheduleFilterViewState().filters,
      searchField: "name" as const,
      hiddenMilestoneGroupIds: [],
      hiddenMilestoneIds: [],
      collapsedCategoryIds: [],
      collapsedGroupIds: [],
    };
    const parsed = parseScheduleFilterPersistence(JSON.stringify(file), PATH);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.collapsedBubbleIds).toEqual([]);
    }
  });

  // feature: SYNC-03, EDIT-24
  it("pruneScheduleFilterViewState_removesUnknownBubbleIds", () => {
    const state = defaultScheduleFilterViewState();
    state.collapsedBubbleIds = ["b1", "ghost"];
    const pruned = pruneScheduleFilterViewState(state, {
      categories: [],
      milestones: [],
      milestoneGroups: [],
      knownMemberIds: new Set(),
      bubbleIds: new Set(["b1"]),
    });
    expect(pruned.collapsedBubbleIds).toEqual(["b1"]);
  });

  // feature: SYNC-03, EDIT-24
  it("pruneContextFromScheduleDocument_includesBubbleIdsFromDocument", () => {
    const ctx = pruneContextFromScheduleDocument(
      {
        categories: [],
        milestones: [],
        milestoneGroups: [],
        bubbles: [
          {
            id: "b1",
            target: { kind: "row", id: "t1" },
            attach: { side: "right" as const, ratio: 0.5 },
            dx: 0,
            dy: 0,
            width: 160,
            text: "x",
          },
        ],
      },
      new Set(),
    );
    const state = defaultScheduleFilterViewState();
    state.collapsedBubbleIds = ["b1", "ghost"];
    const pruned = pruneScheduleFilterViewState(state, ctx);
    expect(pruned.collapsedBubbleIds).toEqual(["b1"]);
  });
});

describe("viewStateFromPersistence", () => {
  it("copies arrays", () => {
    const data = {
      version: 1 as const,
      path: PATH,
      filters: { ...defaultScheduleFilterViewState().filters, tags: ["x"] },
      searchField: "note" as const,
      hiddenMilestoneGroupIds: ["g"],
      hiddenMilestoneIds: ["m1"],
      collapsedCategoryIds: ["c1"],
      collapsedGroupIds: ["g1"],
      collapsedBubbleIds: [],
      bubblesHidden: false,
    };
    const view = viewStateFromPersistence(data);
    expect(view.searchField).toBe("note");
    expect(view.filters.tags).toEqual(["x"]);
    expect(view.hiddenMilestoneGroupIds).toEqual(["g"]);
    expect(view.hiddenMilestoneIds).toEqual(["m1"]);
    expect(view.collapsedCategoryIds).toEqual(["c1"]);
    expect(view.collapsedGroupIds).toEqual(["g1"]);
    expect(view.filters).not.toBe(data.filters);
  });
});
