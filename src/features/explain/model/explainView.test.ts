import { describe, expect, it } from "vitest";
import {
  displayedCollapsedBubbleSet,
  displayedCollapsedSet,
  explainTaskIdsForFilter,
  explainViewApplySuccessText,
  explainViewClearSuccessText,
  explanationViewActive,
  orderedExplainTaskIdsForRead,
  parseExplainViewRequest,
  resolveExplanationMilestoneBand,
  type ExplanationViewState,
} from "./explainView";
import {
  categoryCollapseKey,
  groupCollapseKey,
  hierarchyCollapseKey,
} from "../../row/model/rows";
import type {
  Category,
  OutlineRoot,
  ScheduleId,
} from "../../../core/schedule/types";

const categories: Category[] = [
  {
    id: "c1",
    name: "Cat",
    groups: [
      {
        id: "g1",
        name: "Grp",
        tasks: [
          {
            id: "t1",
            name: "One",
            start: "2026-01-01",
            end: "2026-01-02",
            assigneeIds: [],
            status: "todo",
            progress: 0,
            confidence: "committed",
            predecessors: [],
            milestoneId: null,
          },
          {
            id: "t2",
            name: "Two",
            start: "2026-01-03",
            end: "2026-01-04",
            assigneeIds: [],
            status: "todo",
            progress: 0,
            confidence: "committed",
            predecessors: [],
            milestoneId: null,
          },
        ],
      },
    ],
  },
];

const doc = {
  categories,
  outline: undefined,
  milestoneGroups: [{ id: "mg1", name: "Release" }],
  milestones: [
    {
      id: "ms1",
      name: "GA",
      date: "2026-01-10",
      confidence: "committed" as const,
      groupId: "mg1",
    },
  ],
  hiddenMilestoneGroupIds: [] as string[],
  hiddenMilestoneIds: [],
};

describe("parseExplainViewRequest", () => {
  // feature: VIEW-16, MCP-01
  it("parseExplainView_acceptsTaskIdsAndCollapse", () => {
    const parsed = parseExplainViewRequest(
      { taskIds: ["t2"], collapsedCategoryIds: ["c1"] },
      doc,
      null,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect(parsed.state.taskIds?.has("t2")).toBe(true);
    expect(parsed.state.collapseOverride?.has(categoryCollapseKey("c1"))).toBe(
      true,
    );
    expect(parsed.clearSelection).toBe(true);
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsEmptyTaskIds", () => {
    const parsed = parseExplainViewRequest({ taskIds: [] }, doc, null);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toBe(
      "説明のための絞り込みに、タスクを 1 件以上指定してください。",
    );
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsUnknownTaskId", () => {
    const parsed = parseExplainViewRequest({ taskIds: ["missing"] }, doc, null);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toBe("説明に指定したタスクが見つかりません。");
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsUnknownCollapseId", () => {
    const parsed = parseExplainViewRequest(
      { collapsedCategoryIds: ["missing"] },
      doc,
      null,
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toBe("説明に指定した折りたたみが見つかりません。");
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsTagsAndColorId", () => {
    const parsed = parseExplainViewRequest({ tags: ["x"] }, doc, null);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toBe("説明に使えない項目があります。");
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsClearWithOtherFields", () => {
    const parsed = parseExplainViewRequest(
      { clear: true, taskIds: ["t1"] },
      doc,
      null,
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toBe("clear と他の項目は同時に渡せません。");
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsEmptyRequest", () => {
    const parsed = parseExplainViewRequest({}, doc, null);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toBe("説明の指定がありません。");
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_clearWhenInactive", () => {
    const parsed = parseExplainViewRequest({ clear: true }, doc, null);
    expect(parsed).toEqual({ ok: true, kind: "clear" });
    expect(explainViewClearSuccessText(false)).toBe("説明は掛かっていません。");
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_acceptsCollapsedBubbleIds", () => {
    const withBubbles = {
      ...doc,
      bubbles: [
        {
          id: "b1",
          text: "memo",
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 0,
          dy: 0,
          width: 100,
          target: { kind: "row" as const, id: "t1" },
        },
      ],
    };
    const parsed = parseExplainViewRequest(
      { collapsedBubbleIds: ["b1"] },
      withBubbles,
      null,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect(parsed.state.collapsedBubbleOverride?.has("b1")).toBe(true);
    expect(parsed.clearSelection).toBe(false);
  });

  it("parseExplainView_emptyCollapsedBubbleIds_expandsAllOnScreen", () => {
    const parsed = parseExplainViewRequest({ collapsedBubbleIds: [] }, doc, null);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect(parsed.state.collapsedBubbleOverride?.size).toBe(0);
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsUnknownCollapsedBubbleId", () => {
    const parsed = parseExplainViewRequest(
      { collapsedBubbleIds: ["ghost"] },
      doc,
      null,
    );
    expect(parsed).toEqual({ ok: false, message: "吹き出しが見つかりません。" });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_omittedCollapsedBubbleIds_doesNotCarryOverride", () => {
    const previous: ExplanationViewState = {
      taskIds: null,
      collapseOverride: null,
      collapsedBubbleOverride: new Set(["b1"]),
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    const parsed = parseExplainViewRequest(
      { collapsedCategoryIds: ["c1"] },
      doc,
      previous,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect(parsed.state.collapsedBubbleOverride).toBeNull();
  });
});

describe("applyExplainView selection", () => {
  // feature: VIEW-16, MCP-01
  it("applyExplainView_clearsSelectionWhenTaskIdsChange", () => {
    const prev: ExplanationViewState = {
      taskIds: new Set(["t1"]),
      collapseOverride: null,
      collapsedBubbleOverride: null,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    const parsed = parseExplainViewRequest({ taskIds: ["t2"] }, doc, prev);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect(parsed.clearSelection).toBe(true);
  });

  // feature: VIEW-16, MCP-01
  it("applyExplainView_keepsSelectionForCollapseOnly", () => {
    const parsed = parseExplainViewRequest(
      { collapsedCategoryIds: ["c1"] },
      doc,
      null,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect(parsed.clearSelection).toBe(false);
  });
});

describe("displayedCollapsedSet", () => {
  // feature: VIEW-16, MCP-01
  it("composeDisplayedCollapse_usesOverrideOrUserSet", () => {
    const user = new Set([categoryCollapseKey("c1")]);
    const override = new Set<string>();
    const state: ExplanationViewState = {
      taskIds: null,
      collapseOverride: override,
      collapsedBubbleOverride: null,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    expect(displayedCollapsedSet(user, state)).toBe(override);
    expect(displayedCollapsedSet(user, null)).toBe(user);
  });
});

describe("displayedCollapsedBubbleSet", () => {
  it("composeDisplayedBubbleCollapse_usesOverrideOrUserSet", () => {
    const user = new Set(["b1"]);
    const override = new Set<ScheduleId>(["b2"]);
    const state: ExplanationViewState = {
      taskIds: null,
      collapseOverride: null,
      collapsedBubbleOverride: override,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    expect(displayedCollapsedBubbleSet(user, state)).toBe(override);
    expect(displayedCollapsedBubbleSet(user, null)).toBe(user);
  });
});

describe("explainTaskIdsForFilter", () => {
  // feature: VIEW-16, MCP-01
  it("composeDisplayedRows_replaceKeepsTaskOutsideUserFilter", () => {
    const state: ExplanationViewState = {
      taskIds: new Set(["t2"]),
      collapseOverride: null,
      collapsedBubbleOverride: null,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    expect(explainTaskIdsForFilter(state)?.has("t2")).toBe(true);
  });
});

describe("read payload helpers", () => {
  // feature: VIEW-16, MCP-01
  it("explanationRead_includesTaskIdsAndBaseCollapsed", () => {
    const ordered = orderedExplainTaskIdsForRead(doc, new Set(["t2", "t1"]));
    expect(ordered).toEqual(["t1", "t2"]);
  });

  it("explainViewApplySuccessText", () => {
    expect(explainViewApplySuccessText()).toBe("説明のための見え方にしました。");
    expect(explanationViewActive(null)).toBe(false);
    expect(
      explanationViewActive({
        taskIds: new Set(["t1"]),
        collapseOverride: null,
        collapsedBubbleOverride: null,
        milestoneGroupIds: null,
        milestoneIds: null,
      }),
    ).toBe(true);
  });

  it("explainView_rejectsTranslucentKey", () => {
    expect(parseExplainViewRequest({ translucent: true }, doc, null)).toEqual({
      ok: false,
      message: "説明に使えない項目があります。",
    });
  });
});

describe("parseExplainViewRequest milestones", () => {
  // feature: VIEW-16, MCP-01
  it("parseExplainView_acceptsMilestoneGroupIds", () => {
    const parsed = parseExplainViewRequest(
      { milestoneGroupIds: ["mg1"] },
      doc,
      null,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect(parsed.state.milestoneGroupIds?.has("mg1")).toBe(true);
    expect(parsed.clearSelection).toBe(false);
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsHiddenMilestoneGroup", () => {
    const parsed = parseExplainViewRequest(
      { milestoneGroupIds: ["mg1"] },
      { ...doc, hiddenMilestoneGroupIds: ["mg1"] },
      null,
    );
    expect(parsed).toEqual({
      ok: false,
      message:
        "説明で示すマイルストンの帯の行が、帯の線をオフにして見えていません。",
    });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsMilestoneNotInGroupFilter", () => {
    const parsed = parseExplainViewRequest(
      { milestoneGroupIds: ["mg1"], milestoneIds: ["missing"] },
      doc,
      null,
    );
    expect(parsed).toEqual({
      ok: false,
      message: "説明に指定したマイルストンが見つかりません。",
    });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainView_rejectsMilestoneOutsideFilteredGroup", () => {
    const parsed = parseExplainViewRequest(
      { milestoneGroupIds: ["mg1"], milestoneIds: ["ms2"] },
      {
        ...doc,
        milestoneGroups: [
          { id: "mg1", name: "A" },
          { id: "mg2", name: "B" },
        ],
        milestones: [
          {
            id: "ms1",
            name: "S1",
            date: "2026-01-01",
            confidence: "committed",
            groupId: "mg1",
          },
          {
            id: "ms2",
            name: "S2",
            date: "2026-01-02",
            confidence: "committed",
            groupId: "mg2",
          },
        ],
      },
      null,
    );
    expect(parsed).toEqual({
      ok: false,
      message: "説明に指定したマイルストンは、指定した帯の行にありません。",
    });
  });

  // feature: VIEW-16, MCP-01
  it("resolveExplanationMilestoneBand_hidesEmptyGroupsWhenStarOnly", () => {
    const band = resolveExplanationMilestoneBand(
      {
        milestoneGroups: [
          { id: "mg1", name: "A" },
          { id: "mg2", name: "B" },
        ],
        milestones: [
          {
            id: "ms1",
            name: "S1",
            date: "2026-01-01",
            confidence: "committed",
            groupId: "mg1",
          },
          {
            id: "ms2",
            name: "S2",
            date: "2026-01-02",
            confidence: "committed",
            groupId: "mg2",
          },
        ],
      },
      {
        taskIds: null,
        collapseOverride: null,
        collapsedBubbleOverride: null,
        milestoneGroupIds: null,
        milestoneIds: new Set(["ms1"]),
      },
      new Set(),
    );
    expect(band.visibleGroupIds.has("mg1")).toBe(true);
    expect(band.visibleGroupIds.has("mg2")).toBe(false);
    expect(band.milestones.map((m) => m.id)).toEqual(["ms1"]);
  });
});

const outline: OutlineRoot = [
  {
    id: "h1",
    name: "見出し",
    children: [categories[0].groups[0].tasks[0]],
  },
];

const outlineDoc = { ...doc, outline };

describe("parseExplainViewRequest remaining branches", () => {
  // feature: VIEW-16, MCP-01
  it.each([
    {
      name: "clear false and clear true",
      reject: { clear: false },
      rejectMessage: "説明に使えない項目があります。",
      accept: { clear: true },
      acceptKind: "clear" as const,
    },
    {
      name: "taskIds type and known task",
      reject: { taskIds: "t1" },
      rejectMessage: "taskIds は文字列の配列にしてください。",
      accept: { taskIds: ["t1"] },
      acceptKind: "apply" as const,
    },
    {
      name: "milestoneGroupIds type, empty, unknown, and known group",
      reject: { milestoneGroupIds: [] },
      rejectMessage:
        "説明のための絞り込みに、マイルストンの帯の行を 1 件以上指定してください。",
      accept: { milestoneGroupIds: ["mg1"] },
      acceptKind: "apply" as const,
    },
    {
      name: "milestoneIds type, empty, hidden, and known star",
      reject: { milestoneIds: ["ms1"] },
      rejectDoc: { ...doc, hiddenMilestoneGroupIds: ["mg1"] },
      rejectMessage:
        "説明で示すマイルストンが、帯の線をオフにして見えていません。",
      accept: { milestoneIds: ["ms1"] },
      acceptKind: "apply" as const,
    },
    {
      name: "collapsed group id known and unknown",
      reject: { collapsedGroupIds: ["missing"] },
      rejectMessage: "説明に指定した折りたたみが見つかりません。",
      accept: { collapsedGroupIds: ["g1"] },
      acceptKind: "apply" as const,
    },
    {
      name: "collapsed outline heading known and unknown",
      reject: { collapsedOutlineHeadingIds: ["missing"] },
      rejectDoc: outlineDoc,
      rejectMessage: "説明に指定した折りたたみが見つかりません。",
      accept: { collapsedOutlineHeadingIds: ["h1"] },
      acceptDoc: outlineDoc,
      acceptKind: "apply" as const,
    },
    {
      name: "collapsed bubble ids type and known bubble",
      reject: { collapsedBubbleIds: [""] },
      rejectMessage: "collapsedBubbleIds は文字列の配列にしてください。",
      accept: { collapsedBubbleIds: [] },
      acceptKind: "apply" as const,
    },
  ])("$name", ({ reject, rejectDoc, rejectMessage, accept, acceptDoc, acceptKind }) => {
    expect(parseExplainViewRequest(reject, rejectDoc ?? doc, null)).toEqual({
      ok: false,
      message: rejectMessage,
    });
    const parsed = parseExplainViewRequest(accept, acceptDoc ?? doc, null);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.kind).toBe(acceptKind);
  });

  // feature: VIEW-16, MCP-01
  it.each([
    {
      name: "milestoneGroupIds not an array",
      envelope: { milestoneGroupIds: "mg1" },
      message: "milestoneGroupIds は文字列の配列にしてください。",
    },
    {
      name: "unknown milestone group",
      envelope: { milestoneGroupIds: ["missing"] },
      message: "説明に指定したマイルストンの帯の行が見つかりません。",
    },
    {
      name: "milestoneIds not an array",
      envelope: { milestoneIds: "ms1" },
      message: "milestoneIds は文字列の配列にしてください。",
    },
    {
      name: "empty milestoneIds",
      envelope: { milestoneIds: [] },
      message: "説明のための絞り込みに、マイルストンを 1 件以上指定してください。",
    },
    {
      name: "unknown milestone",
      envelope: { milestoneIds: ["missing"] },
      message: "説明に指定したマイルストンが見つかりません。",
    },
    {
      name: "collapsedCategoryIds not an array",
      envelope: { collapsedCategoryIds: "c1" },
      message: "collapsedCategoryIds は文字列の配列にしてください。",
    },
    {
      name: "collapsedGroupIds not an array",
      envelope: { collapsedGroupIds: "g1" },
      message: "collapsedGroupIds は文字列の配列にしてください。",
    },
    {
      name: "collapsedOutlineHeadingIds not an array",
      envelope: { collapsedOutlineHeadingIds: "h1" },
      message: "collapsedOutlineHeadingIds は文字列の配列にしてください。",
    },
    {
      name: "collapsedBubbleIds not an array",
      envelope: { collapsedBubbleIds: "b1" },
      message: "collapsedBubbleIds は文字列の配列にしてください。",
    },
  ])("rejects $name and still accepts the known milestone group", ({ envelope, message }) => {
    expect(parseExplainViewRequest(envelope, doc, null)).toEqual({
      ok: false,
      message,
    });
    const parsed = parseExplainViewRequest({ milestoneGroupIds: ["mg1"] }, doc, null);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.kind !== "apply") return;
    expect([...parsed.state.milestoneGroupIds ?? []]).toEqual(["mg1"]);
  });

  // feature: VIEW-16, MCP-01
  it("keeps selection when task ids stay the same and clears it when the set changes", () => {
    const previous: ExplanationViewState = {
      taskIds: new Set(["t1"]),
      collapseOverride: null,
      collapsedBubbleOverride: null,
      milestoneGroupIds: null,
      milestoneIds: null,
    };
    const same = parseExplainViewRequest({ taskIds: ["t1"] }, doc, previous);
    expect(same.ok).toBe(true);
    if (!same.ok || same.kind !== "apply") return;
    expect(same.clearSelection).toBe(false);
    expect(same.state.collapseOverride).toBe(null);

    const changed = parseExplainViewRequest({ taskIds: ["t2"] }, doc, previous);
    expect(changed.ok).toBe(true);
    if (!changed.ok || changed.kind !== "apply") return;
    expect(changed.clearSelection).toBe(true);
  });

  // feature: VIEW-16, MCP-01
  it("records group and heading collapse keys and reports clear text for both states", () => {
    const group = parseExplainViewRequest({ collapsedGroupIds: ["g1"] }, doc, null);
    expect(group.ok).toBe(true);
    if (!group.ok || group.kind !== "apply") return;
    expect(group.state.collapseOverride?.has(groupCollapseKey("g1"))).toBe(true);
    expect(group.state.collapseOverride?.has(groupCollapseKey("missing"))).toBe(false);

    const heading = parseExplainViewRequest(
      { collapsedOutlineHeadingIds: ["h1"] },
      outlineDoc,
      null,
    );
    expect(heading.ok).toBe(true);
    if (!heading.ok || heading.kind !== "apply") return;
    expect(heading.state.collapseOverride?.has(hierarchyCollapseKey("h1"))).toBe(true);
    expect(heading.state.collapseOverride?.has(hierarchyCollapseKey("missing"))).toBe(
      false,
    );

    expect(explainViewClearSuccessText(true)).toBe("説明を消しました。");
    expect(explainViewClearSuccessText(false)).toBe("説明は掛かっていません。");
  });

  // feature: VIEW-16, MCP-01
  it("keeps the filtered milestone group and drops the other group", () => {
    const band = resolveExplanationMilestoneBand(
      {
        milestoneGroups: [
          { id: "mg1", name: "A" },
          { id: "mg2", name: "B" },
        ],
        milestones: [
          {
            id: "ms1",
            name: "S1",
            date: "2026-01-01",
            confidence: "committed",
            groupId: "mg1",
          },
          {
            id: "ms2",
            name: "S2",
            date: "2026-01-02",
            confidence: "committed",
            groupId: "mg2",
          },
        ],
      },
      {
        taskIds: null,
        collapseOverride: null,
        collapsedBubbleOverride: null,
        milestoneGroupIds: new Set(["mg1"]),
        milestoneIds: null,
      },
      new Set(),
    );
    expect([...band.visibleGroupIds]).toEqual(["mg1"]);
    expect(band.milestones.map((milestone) => milestone.id)).toEqual(["ms1"]);
  });
});
