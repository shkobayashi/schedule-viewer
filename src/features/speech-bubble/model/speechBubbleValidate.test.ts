import { describe, expect, it } from "vitest";
import { validateSchedule } from "../../schedule-file/model/validateSchedule";
import { validateBubbles } from "./speechBubbleValidate";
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

describe("validateBubbles", () => {
  // feature: FILE-01, FILE-04
  it("accepts a valid bubble", () => {
    expect(validateBubbles(taskDoc({ bubbles: [bubble()] }))).toEqual([]);
  });

  // feature: FILE-01, FILE-04
  it("rejects dangling target like a missing predecessor", () => {
    const issues = validateBubbles(
      taskDoc({
        bubbles: [bubble({ target: { kind: "row", id: "00000000-0000-4000-8000-000000009999" } })],
      }),
    );
    expect(issues.some((i) => i.message === "存在しない行 ID です")).toBe(true);
  });

  // feature: FILE-01, FILE-04
  it("rejects duplicate bubble ids", () => {
    const issues = validateBubbles(
      taskDoc({ bubbles: [bubble(), bubble({ text: "他" })] }),
    );
    expect(issues.some((i) => i.path.endsWith("/id"))).toBe(true);
  });

  // feature: FILE-01, FILE-04
  it("rejects id collision with task id", () => {
    const issues = validateBubbles(
      taskDoc({ bubbles: [bubble({ id: TASK })] }),
    );
    expect(issues.length).toBeGreaterThan(0);
  });

  // feature: FILE-01, FILE-04
  it("rejects empty text and width below 72 at schema layer", () => {
    const blankIssues = validateBubbles(
      taskDoc({ bubbles: [bubble({ text: "   " })] }),
    );
    expect(
      blankIssues.some((issue) => issue.message === "text は空白にできません"),
    ).toBe(true);

    const narrow = validateSchedule(
      taskDoc({ bubbles: [bubble({ width: 71 })] }),
    );
    expect(narrow.ok).toBe(false);
  });

  // feature: FILE-01, FILE-04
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

  // feature: FILE-01, FILE-04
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

  // feature: EDIT-24, FILE-01, FILE-04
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

  // feature: EDIT-24, FILE-01, FILE-04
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

  // feature: FILE-01, FILE-04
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

  // feature: FILE-01, FILE-04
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

  // feature: FILE-01, FILE-04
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

  // feature: FILE-01, FILE-04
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