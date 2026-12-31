import { describe, expect, it } from "vitest";
import { validateScheduleSemantics } from "../core/schedule/scheduleSemantics";
import {
  applyTaskNote,
  hasTaskNote,
  normalizeTaskNote,
} from "../core/schedule/taskNote";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type Task,
} from "../core/schedule/types";

function task(note?: string): Task {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    name: "作業",
    start: "2026-01-01",
    end: "2026-01-02",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    note,
  };
}

function document(note?: string): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "予定",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "00000000-0000-4000-8000-000000000010",
        name: "カテゴリ",
        groups: [
          {
            id: "00000000-0000-4000-8000-000000000020",
            name: "グループ",
            tasks: [task(note)],
          },
        ],
      },
    ],
  };
}

describe("normalizeTaskNote", () => {
  // feature: EDIT-06, VIEW-11
  it("trims and drops blank", () => {
    expect(normalizeTaskNote("  hello  ")).toBe("hello");
    expect(normalizeTaskNote("   ")).toBeUndefined();
    expect(normalizeTaskNote(undefined)).toBeUndefined();
  });
});

describe("hasTaskNote", () => {
  // feature: VIEW-11
  it("reflects normalized content", () => {
    expect(hasTaskNote({ note: "x" })).toBe(true);
    expect(hasTaskNote({ note: "  " })).toBe(false);
    expect(hasTaskNote({})).toBe(false);
  });
});

describe("validateScheduleSemantics note", () => {
  // feature: FILE-01, EDIT-06
  it("rejects a whitespace-only note", () => {
    const issues = validateScheduleSemantics(document("   "));
    expect(issues).toEqual([
      { path: "/categories/0/groups/0/tasks/0/note", message: "ノートは空白にできません" },
    ]);
  });

  // feature: FILE-01, EDIT-06
  it("accepts a note with text", () => {
    expect(validateScheduleSemantics(document(" メモ "))).toEqual([]);
  });
});

describe("applyTaskNote", () => {
  // feature: EDIT-06
  it("sets or removes note", () => {
    expect(applyTaskNote({}, "  note ")).toEqual({ note: "note" });
    expect(applyTaskNote({ note: "old" }, "  ")).toEqual({});
  });
});
