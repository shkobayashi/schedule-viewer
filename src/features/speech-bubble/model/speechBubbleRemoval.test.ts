import { describe, expect, it } from "vitest";
import { validateSchedule } from "../../schedule-file/model/validateSchedule";
import { removeCategory } from "../../task-edit/model/tasks";
import { removeOutlineBranch } from "../../hierarchy-edit/model/outlineCrud";
import {
  collectDisappearingRowIdsForCategory,
  collectDisappearingRowIdsForOutlineBranch,
} from "./speechBubbleValidate";
import {
  mergeBubbleRemoval,
  removeBubblesForDeletedConnection,
  removeBubblesForDeletedMilestones,
  removeBubblesForDeletedPredecessorLink,
  removeBubblesForDeletedRows,
  removeBubblesForDeletedTasks,
  removeSpeechBubbleAndDescendants,
} from "./speechBubbleRemoval";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab";
const BUBBLE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CATEGORY = "c1000001-0000-4000-8000-000000000001";
const GROUP = "d1000001-0000-4000-8000-000000000001";

function taskDoc(extra?: Partial<ScheduleDocument>): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CATEGORY,
        name: "C",
        groups: [
          {
            id: GROUP,
            name: "G",
            tasks: [
              {
                id: TASK,
                name: "Alpha",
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
        ],
      },
    ],
    ...extra,
  };
}

function bubble(overrides?: Partial<SpeechBubble>): SpeechBubble {
  return {
    id: BUBBLE,
    target: { kind: "row", id: TASK },
    attach: { side: "top" as const, ratio: 0.5 },
    dx: 0,
    dy: -10,
    width: 120,
    text: "メモ",
    ...overrides,
  };
}

describe("hierarchy delete removes bubbles on removed child rows", () => {
  const EMPTY_CAT = "c1000001-0000-4000-8000-000000000099";
  const EMPTY_GROUP = "d1000001-0000-4000-8000-000000000099";

  it("removes a bubble on an empty group when the parent category is deleted (useSchedule shape)", () => {
    const doc = taskDoc({
      categories: [
        ...taskDoc().categories,
        {
          id: EMPTY_CAT,
          name: "空",
          groups: [{ id: EMPTY_GROUP, name: "G空", tasks: [] }],
        },
      ],
      bubbles: [
        bubble({
          id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
          target: { kind: "row", id: EMPTY_GROUP },
        }),
      ],
    });
    const deleted = collectDisappearingRowIdsForCategory(doc.categories, EMPTY_CAT);
    const next = {
      ...doc,
      categories: removeCategory(doc.categories, EMPTY_CAT),
      bubbles: removeBubblesForDeletedRows(doc.bubbles, deleted),
    };
    expect(next.bubbles).toBeUndefined();
    expect(validateSchedule(next).ok).toBe(true);
  });

  it("removes a bubble on a child heading when the parent heading branch is deleted", () => {
    const parent = "b1000001-0000-4000-8000-000000000001";
    const child = "b1000001-0000-4000-8000-000000000002";
    const sibling = "b1000001-0000-4000-8000-000000000003";
    const siblingChild = "b1000001-0000-4000-8000-000000000004";
    const outline = [
      {
        id: parent,
        name: "親",
        children: [{ id: child, name: "子", children: [] }],
      },
      {
        id: sibling,
        name: "兄弟",
        children: [{ id: siblingChild, name: "下", children: [] }],
      },
    ];
    const doc = {
      ...taskDoc(),
      categories: [],
      levels: [
        { name: "事業", meaning: "a" },
        { name: "工程", meaning: "b" },
        { name: "タスク", meaning: "c" },
      ],
      outline,
      bubbles: [
        bubble({
          id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
          target: { kind: "row", id: child },
        }),
      ],
    };
    const deleted = collectDisappearingRowIdsForOutlineBranch(doc.outline!, parent);
    const next = {
      ...doc,
      outline: removeOutlineBranch(doc.outline!, parent),
      bubbles: removeBubblesForDeletedRows(doc.bubbles, deleted),
    };
    expect(next.bubbles).toBeUndefined();
    expect(validateSchedule(next).ok).toBe(true);
  });
});

describe("removeBubblesForDeletedRows", () => {
  it("drops bubbles whose row was deleted", () => {
    const next = removeBubblesForDeletedRows(
      [bubble(), bubble({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", target: { kind: "row", id: GROUP } })],
      new Set([TASK]),
    );
    expect(next).toHaveLength(1);
    expect(next?.[0]?.target.id).toBe(GROUP);
  });
});

const BAR_BUBBLE = "b1000001-0000-4000-8000-000000000001";
const BAR_CHILD = "b1000001-0000-4000-8000-000000000002";
const MS_BUBBLE = "b1000001-0000-4000-8000-000000000003";
const MS_CHILD = "b1000001-0000-4000-8000-000000000004";
const PRED_BUBBLE = "b1000001-0000-4000-8000-000000000005";
const PRED_CHILD = "b1000001-0000-4000-8000-000000000006";
const CONN_BUBBLE = "b1000001-0000-4000-8000-000000000007";
const CONN_CHILD = "b1000001-0000-4000-8000-000000000008";
const UNRELATED = "b1000001-0000-4000-8000-000000000009";
const MILESTONE = "f1000001-0000-4000-8000-000000000001";

function childBubble(id: string, parentId: string): SpeechBubble {
  return bubble({
    id,
    target: { kind: "bubble", id: parentId },
    text: "子",
  });
}

describe("removeBubblesForDeletedTasks", () => {
  it("collectBubblesToRemoveWithDescendants_removesBarTargetBubbleAndChild", () => {
    const bubbles = [
      bubble({ id: BAR_BUBBLE, target: { kind: "bar", id: TASK } }),
      childBubble(BAR_CHILD, BAR_BUBBLE),
      bubble({ id: UNRELATED, target: { kind: "row", id: GROUP } }),
    ];
    expect(bubbles).toHaveLength(3);
    const next = removeBubblesForDeletedTasks(bubbles, new Set([TASK]));
    expect(next).toHaveLength(1);
    expect(next?.map((b) => b.id)).toEqual([UNRELATED]);
    expect(
      bubbles
        .filter((b) => !next?.some((n) => n.id === b.id))
        .map((b) => b.id)
        .sort(),
    ).toEqual([BAR_BUBBLE, BAR_CHILD].sort());
  });
});

describe("removeBubblesForDeletedMilestones", () => {
  it("collectBubblesToRemoveWithDescendants_removesMilestoneTargetBubbleAndChild", () => {
    const bubbles = [
      bubble({ id: MS_BUBBLE, target: { kind: "milestone", id: MILESTONE } }),
      childBubble(MS_CHILD, MS_BUBBLE),
      bubble({ id: UNRELATED, target: { kind: "row", id: GROUP } }),
    ];
    expect(bubbles).toHaveLength(3);
    const next = removeBubblesForDeletedMilestones(
      bubbles,
      new Set([MILESTONE]),
    );
    expect(next).toHaveLength(1);
    expect(next?.map((b) => b.id)).toEqual([UNRELATED]);
    expect(
      bubbles
        .filter((b) => !next?.some((n) => n.id === b.id))
        .map((b) => b.id)
        .sort(),
    ).toEqual([MS_BUBBLE, MS_CHILD].sort());
  });
});

describe("removeBubblesForDeletedPredecessorLink", () => {
  it("collectBubblesToRemoveWithDescendants_removesPredecessorTargetBubbleAndChild", () => {
    const bubbles = [
      bubble({
        id: PRED_BUBBLE,
        target: { kind: "predecessor", id: TASK_B, peer: TASK },
      }),
      childBubble(PRED_CHILD, PRED_BUBBLE),
      bubble({ id: UNRELATED, target: { kind: "row", id: GROUP } }),
    ];
    expect(bubbles).toHaveLength(3);
    const next = removeBubblesForDeletedPredecessorLink(bubbles, TASK, TASK_B);
    expect(next).toHaveLength(1);
    expect(next?.map((b) => b.id)).toEqual([UNRELATED]);
    expect(
      bubbles
        .filter((b) => !next?.some((n) => n.id === b.id))
        .map((b) => b.id)
        .sort(),
    ).toEqual([PRED_BUBBLE, PRED_CHILD].sort());
  });
});

describe("removeBubblesForDeletedConnection", () => {
  it("collectBubblesToRemoveWithDescendants_removesConnectionTargetBubbleAndChild", () => {
    const bubbles = [
      bubble({
        id: CONN_BUBBLE,
        target: { kind: "connection", id: TASK, peer: TASK_B },
      }),
      childBubble(CONN_CHILD, CONN_BUBBLE),
      bubble({ id: UNRELATED, target: { kind: "row", id: GROUP } }),
    ];
    expect(bubbles).toHaveLength(3);
    const next = removeBubblesForDeletedConnection(bubbles, TASK, TASK_B);
    expect(next).toHaveLength(1);
    expect(next?.map((b) => b.id)).toEqual([UNRELATED]);
    expect(
      bubbles
        .filter((b) => !next?.some((n) => n.id === b.id))
        .map((b) => b.id)
        .sort(),
    ).toEqual([CONN_BUBBLE, CONN_CHILD].sort());
  });
});

describe("removeSpeechBubbleAndDescendants", () => {
  const PARENT = "b1000001-0000-4000-8000-000000000010";
  const CHILD = "b1000002-0000-4000-8000-000000000011";
  const UNRELATED = "b1000003-0000-4000-8000-000000000012";

  // feature: EDIT-24
  it("removeSpeechBubbleAndDescendants_removesParentAndChild", () => {
    const bubbles = [
      bubble({ id: PARENT, target: { kind: "bar", id: TASK } }),
      bubble({
        id: CHILD,
        target: { kind: "bubble", id: PARENT },
        text: "子",
      }),
      bubble({ id: UNRELATED, target: { kind: "row", id: GROUP } }),
    ];
    const next = removeSpeechBubbleAndDescendants(bubbles, PARENT);
    expect(next).toHaveLength(1);
    expect(next?.[0]?.id).toBe(UNRELATED);
  });
});

describe("mergeBubbleRemoval", () => {
  const BAR_BUBBLE = "b1000001-0000-4000-8000-000000000001";
  const BAR_CHILD = "b1000001-0000-4000-8000-000000000002";
  const MS_BUBBLE = "b1000001-0000-4000-8000-000000000003";
  const MILESTONE = "f1000001-0000-4000-8000-000000000001";
  const MS_GROUP = "a1000001-0000-4000-8000-000000000099";

  it("mergeBubbleRemoval_appliesStepsInOrder", () => {
    const doc = taskDoc({
      milestoneGroups: [{ id: MS_GROUP, name: "G" }],
      milestones: [
        {
          id: MILESTONE,
          name: "MS",
          date: "2026-04-01",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      bubbles: [
        bubble({ id: BAR_BUBBLE, target: { kind: "bar", id: TASK } }),
        bubble({
          id: BAR_CHILD,
          target: { kind: "bubble", id: BAR_BUBBLE },
          text: "子",
        }),
        bubble({ id: MS_BUBBLE, target: { kind: "milestone", id: MILESTONE } }),
      ],
    });
    expect(doc.bubbles).toHaveLength(3);
    const next = mergeBubbleRemoval(
      doc.bubbles,
      (value) => removeBubblesForDeletedTasks(value, new Set([TASK])),
      (value) => removeBubblesForDeletedMilestones(value, new Set([MILESTONE])),
    );
    expect(next).toBeUndefined();
  });
});