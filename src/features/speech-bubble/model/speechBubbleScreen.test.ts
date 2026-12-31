import { describe, expect, it } from "vitest";
import { visibleSpeechBubbleIdSet } from "./speechBubbleVisibility";
import { sidebarBubbleLayoutEnvForVisibleRows } from "./bubbleLayout";
import {
  resolveSpeechBubbleRowKind,
  stepVisibleSpeechBubbleSelection,
  visibleSpeechBubbleOrder,
} from "./speechBubbleScreen";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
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

describe("resolveSpeechBubbleRowKind", () => {
  // feature: EDIT-24
  it("resolveSpeechBubbleRowKind_mapsTaskAndMissing", () => {
    const doc = taskDoc();
    expect(resolveSpeechBubbleRowKind(doc, TASK)).toBe("task");
    expect(
      resolveSpeechBubbleRowKind(
        doc,
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
      ),
    ).toBeNull();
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

  // feature: EDIT-24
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

  // feature: EDIT-24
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