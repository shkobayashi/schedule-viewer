import { describe, expect, it } from "vitest";
import { validateSchedule } from "./validateSchedule";
import {
  removeBubblesForDeletedRows,
  validateBubbles,
} from "./bubbles";
import { migrateScheduleV8ToV9 } from "./scheduleMigrate";
import { parseScheduleText } from "./scheduleFile";
import { SCHEDULE_SCHEMA_VERSION, type ScheduleDocument, type SpeechBubble } from "./types";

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
    anchor: "n",
    dx: 0,
    dy: -10,
    width: 120,
    text: "メモ",
    ...overrides,
  };
}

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
    expect(issues.some((i) => i.message === "存在しないタスク ID です")).toBe(true);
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

  it("rejects unknown target kind in semantics", () => {
    const doc = taskDoc({
      bubbles: [
        bubble({
          target: { kind: "bar" as "row", id: TASK },
        }),
      ],
    });
    expect(validateBubbles(doc).some((i) => i.path.includes("/target/kind"))).toBe(
      true,
    );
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