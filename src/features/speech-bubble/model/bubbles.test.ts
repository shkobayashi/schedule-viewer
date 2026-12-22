import { describe, expect, it } from "vitest";
import { validateSchedule } from "../../../model/validateSchedule";
import { anchorToAttach } from "./bubbleAttach";
import {
  collectDisappearingRowIdsForCategory,
  collectDisappearingRowIdsForOutlineBranch,
  mergeBubbleRemoval,
  moveSpeechBubbleToEnd,
  removeBubblesForDeletedConnection,
  removeBubblesForDeletedMilestones,
  removeBubblesForDeletedPredecessorLink,
  removeBubblesForDeletedRows,
  removeBubblesForDeletedTasks,
  stepVisibleSpeechBubbleSelection,
  validateBubbles,
  visibleSpeechBubbleOrder,
} from "./bubbles";
import { visibleSpeechBubbleIdSet } from "./speechBubbleVisibility";
import {
  bubbleAnchorFraction,
  bubbleAttachFraction,
  sidebarBubbleLayoutEnvForVisibleRows,
} from "./bubbleLayout";
import { removeCategory } from "../../../model/tasks";
import { removeOutlineBranch } from "../../../model/outlineCrud";
import { migrateScheduleV8ToV9 } from "../../../model/scheduleMigrate";
import { parseScheduleText } from "../../../model/scheduleFile";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../../model/types";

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

describe("bubble attach migration", () => {
  it("bubbleAttach_migratesAnchorEToRightHalf", () => {
    const raw = JSON.stringify({
      schemaVersion: 9,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: taskDoc().categories,
      bubbles: [
        {
          id: BUBBLE,
          target: { kind: "row", id: TASK },
          anchor: "e",
          dx: 1,
          dy: 2,
          width: 80,
          text: "x",
        },
      ],
    });
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.bubbles?.[0]?.attach).toEqual({
      side: "right",
      ratio: 0.5,
    });
    expect(parsed.canonicalJson).toContain('"side": "right"');
    expect(parsed.canonicalJson).not.toContain('"anchor"');
  });

  it("parseScheduleText_attachWinsOverAnchor", () => {
    const raw = JSON.stringify({
      schemaVersion: 9,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: taskDoc().categories,
      bubbles: [
        {
          id: BUBBLE,
          target: { kind: "row", id: TASK },
          attach: { side: "top", ratio: 0.25 },
          anchor: "e",
          dx: 0,
          dy: 0,
          width: 80,
          text: "x",
        },
      ],
    });
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.bubbles?.[0]?.attach).toEqual({
      side: "top",
      ratio: 0.25,
    });
    expect(
      (parsed.document.bubbles?.[0] as SpeechBubble & { anchor?: string })
        .anchor,
    ).toBeUndefined();
    expect(parsed.canonicalJson).toContain('"side": "top"');
    expect(parsed.canonicalJson).toContain('"ratio": 0.25');
    expect(parsed.canonicalJson).not.toContain('"anchor"');
  });

  it("bubbleAttach_cornerKeepsTheSamePoint", () => {
    const anchors = ["ne", "se", "nw", "sw"] as const;
    for (const anchor of anchors) {
      expect(bubbleAttachFraction(anchorToAttach(anchor))).toEqual(
        bubbleAnchorFraction(anchor),
      );
    }
  });
});

describe("migrateScheduleV8ToV9", () => {
  it("only bumps schemaVersion", () => {
    const raw = { schemaVersion: 8, title: "x", milestoneGroups: [], milestones: [], categories: [] };
    expect(migrateScheduleV8ToV9(raw)).toEqual({ ...raw, schemaVersion: 9 });
    expect(migrateScheduleV8ToV9({ schemaVersion: 9 })).toEqual({ schemaVersion: 9 });
  });
});

describe("validateSchedule v8 files", () => {
  it("canonicalizes to v9 without content change besides version", () => {
    const raw = JSON.stringify({
      schemaVersion: 8,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: taskDoc().categories,
    });
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.schemaVersion).toBe(9);
    expect(parsed.canonicalJson).toContain('"schemaVersion": 9');
    const again = parseScheduleText(parsed.canonicalJson);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.canonicalJson).toBe(parsed.canonicalJson);
  });
});

describe("validateBubbles", () => {
  it("accepts a valid bubble", () => {
    expect(validateBubbles(taskDoc({ bubbles: [bubble()] }))).toEqual([]);
  });

  it("rejects dangling target like a missing predecessor", () => {
    const issues = validateBubbles(
      taskDoc({
        bubbles: [bubble({ target: { kind: "row", id: "00000000-0000-4000-8000-000000009999" } })],
      }),
    );
    expect(issues.some((i) => i.message === "存在しない行 ID です")).toBe(true);
  });

  it("rejects duplicate bubble ids", () => {
    const issues = validateBubbles(
      taskDoc({ bubbles: [bubble(), bubble({ text: "他" })] }),
    );
    expect(issues.some((i) => i.path.endsWith("/id"))).toBe(true);
  });

  it("rejects id collision with task id", () => {
    const issues = validateBubbles(
      taskDoc({ bubbles: [bubble({ id: TASK })] }),
    );
    expect(issues.length).toBeGreaterThan(0);
  });

  it("rejects empty text and width below 72 at schema layer", () => {
    const empty = validateSchedule(
      taskDoc({ bubbles: [bubble({ text: "   " })] }),
    );
    expect(empty.ok).toBe(false);

    const narrow = validateSchedule(
      taskDoc({ bubbles: [bubble({ width: 71 })] }),
    );
    expect(narrow.ok).toBe(false);
  });

  it("accepts bar target when task exists", () => {
    const doc = taskDoc({
      bubbles: [
        bubble({
          target: { kind: "bar", id: TASK },
        }),
      ],
    });
    expect(validateBubbles(doc)).toEqual([]);
  });

  it("rejects bar target when task id is missing", () => {
    const doc = taskDoc({
      bubbles: [
        bubble({
          target: { kind: "bar", id: "99999999-9999-4999-8999-999999999999" },
        }),
      ],
    });
    expect(
      validateBubbles(doc).some((i) => i.path.endsWith("/target/id")),
    ).toBe(true);
  });

  it("accepts milestone target when milestone exists", () => {
    const MS = "f1000001-0000-4000-8000-000000000001";
    const GRP = "a1000001-0000-4000-8000-000000000099";
    const doc = taskDoc({
      milestoneGroups: [{ id: GRP, name: "G" }],
      milestones: [
        {
          id: MS,
          name: "MS",
          date: "2026-04-01",
          confidence: "committed",
          groupId: GRP,
        },
      ],
      bubbles: [
        bubble({
          target: { kind: "milestone", id: MS },
        }),
      ],
    });
    expect(validateBubbles(doc)).toEqual([]);
  });

  it("rejects milestone target when milestone id is missing", () => {
    const doc = taskDoc({
      bubbles: [
        bubble({
          target: { kind: "milestone", id: "99999999-9999-4999-8999-999999999999" },
        }),
      ],
    });
    expect(
      validateBubbles(doc).some((i) => i.path.endsWith("/target/id")),
    ).toBe(true);
  });

  it("accepts predecessor target when link exists", () => {
    const doc = taskDoc({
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
                {
                  id: TASK_B,
                  name: "Beta",
                  start: "2026-01-03",
                  end: "2026-01-04",
                  assigneeIds: [],
                  status: "not-started",
                  progress: 0,
                  confidence: "committed",
                  predecessors: [TASK],
                  milestoneId: null,
                },
              ],
            },
          ],
        },
      ],
      bubbles: [
        bubble({
          target: { kind: "predecessor", id: TASK_B, peer: TASK },
        }),
      ],
    });
    expect(validateBubbles(doc)).toEqual([]);
  });

  it("rejects predecessor target when link is missing", () => {
    const doc = taskDoc({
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
                {
                  id: TASK_B,
                  name: "Beta",
                  start: "2026-01-03",
                  end: "2026-01-04",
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
      bubbles: [
        bubble({
          target: { kind: "predecessor", id: TASK_B, peer: TASK },
        }),
      ],
    });
    expect(
      validateBubbles(doc).some((i) => i.path.endsWith("/target")),
    ).toBe(true);
  });

  it("accepts connection target when connection exists", () => {
    const doc = taskDoc({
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
                {
                  id: TASK_B,
                  name: "Beta",
                  start: "2026-01-03",
                  end: "2026-01-04",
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
      connections: [{ label: "pair", taskIds: [TASK, TASK_B] }],
      bubbles: [
        bubble({
          target: { kind: "connection", id: TASK, peer: TASK_B },
        }),
      ],
    });
    expect(validateBubbles(doc)).toEqual([]);
  });

  it("rejects connection target when connection is missing", () => {
    const doc = taskDoc({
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
                {
                  id: TASK_B,
                  name: "Beta",
                  start: "2026-01-03",
                  end: "2026-01-04",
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
      bubbles: [
        bubble({
          target: { kind: "connection", id: TASK, peer: TASK_B },
        }),
      ],
    });
    expect(
      validateBubbles(doc).some((i) => i.path.endsWith("/target")),
    ).toBe(true);
  });
});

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

describe("collectBubblesToRemoveWithDescendants", () => {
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

describe("visibleSpeechBubbleOrder", () => {
  const B2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc";
  const rows = [
    {
      type: "task" as const,
      task: taskDoc().categories[0]!.groups[0]!.tasks[0]!,
      y: 0,
    },
    {
      type: "task" as const,
      task: {
        ...taskDoc().categories[0]!.groups[0]!.tasks[0]!,
        id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        name: "Beta",
      },
      y: 32,
    },
  ];

  it("orders bubbles by visible rows then array order", () => {
    const bubbles = [
      bubble({ id: B2, target: { kind: "row", id: rows[1]!.task.id } }),
      bubble(),
    ];
    const env = sidebarBubbleLayoutEnvForVisibleRows(rows);
    const visibleIds = visibleSpeechBubbleIdSet(bubbles, env);
    expect(visibleSpeechBubbleOrder(bubbles, visibleIds, rows)).toEqual([
      BUBBLE,
      B2,
    ]);
  });

  it("stops at the ends when stepping selection", () => {
    const subset = rows.slice(0, 1);
    const list = [bubble(), bubble({ id: B2, target: { kind: "row", id: TASK } })];
    const env = sidebarBubbleLayoutEnvForVisibleRows(subset);
    const visibleIds = visibleSpeechBubbleIdSet(list, env);
    const order = visibleSpeechBubbleOrder(list, visibleIds, subset);
    expect(stepVisibleSpeechBubbleSelection(order, BUBBLE, "prev")).toBe(BUBBLE);
    expect(stepVisibleSpeechBubbleSelection(order, B2, "next")).toBe(B2);
    expect(stepVisibleSpeechBubbleSelection(order, BUBBLE, "next")).toBe(B2);
  });
});

describe("moveSpeechBubbleToEnd", () => {
  const PARENT = "a1000001-0000-4000-8000-000000000001";
  const CHILD = "a1000002-0000-4000-8000-000000000002";
  const OTHER = "a1000003-0000-4000-8000-000000000003";
  const BAR = "e1000001-0000-4000-8000-000000000001";

  function barBubble(id: string): SpeechBubble {
    return bubble({ id, target: { kind: "bar", id: BAR } });
  }

  it("moveSpeechBubbleToEnd_keepsParentBeforeChild", () => {
    const parentChild = [
      barBubble(PARENT),
      bubble({
        id: CHILD,
        target: { kind: "bubble", id: PARENT },
      }),
    ];
    expect(moveSpeechBubbleToEnd(parentChild, PARENT)).toBe(parentChild);
    expect(parentChild.map((b) => b.id)).toEqual([PARENT, CHILD]);

    const parentOtherChild = [
      barBubble(PARENT),
      barBubble(OTHER),
      bubble({
        id: CHILD,
        target: { kind: "bubble", id: PARENT },
      }),
    ];
    expect(moveSpeechBubbleToEnd(parentOtherChild, PARENT).map((b) => b.id)).toEqual(
      [OTHER, PARENT, CHILD],
    );

    const parentOther = [barBubble(PARENT), barBubble(OTHER)];
    expect(moveSpeechBubbleToEnd(parentOther, PARENT).map((b) => b.id)).toEqual([
      OTHER,
      PARENT,
    ]);
  });
});