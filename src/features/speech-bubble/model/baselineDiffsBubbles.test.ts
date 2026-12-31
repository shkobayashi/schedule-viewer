import { describe, expect, it } from "vitest";
import {
  mergeBaselineBubbles,
} from "./baselineDiffsBubbles";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BUBBLE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function baseDoc(): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c",
        name: "C",
        groups: [
          {
            id: "g",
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
                confidence: "tentative",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
  };
}

function bubble(text: string): SpeechBubble {
  return {
    id: BUBBLE,
    target: { kind: "row", id: TASK },
    attach: { side: "top" as const, ratio: 0.5 },
    dx: 0,
    dy: 0,
    width: 80,
    text,
  };
}

describe("mergeBaselineBubbles", () => {
  // feature: SYNC-01, FILE-07
  it("returns undefined when both sides removed the same bubble", () => {
    const baseline = { ...baseDoc(), bubbles: [bubble("x")] };
    const screen = baseDoc();
    const file = baseDoc();
    expect(mergeBaselineBubbles(baseline, screen, file)).toBeUndefined();
  });

  // feature: SYNC-01, FILE-07
  it("keeps a screen-only added bubble", () => {
    const baseline = baseDoc();
    const screen = { ...baseDoc(), bubbles: [bubble("new")] };
    const file = baseDoc();
    const merged = mergeBaselineBubbles(baseline, screen, file);
    expect(merged).toHaveLength(1);
    expect(merged?.[0]?.text).toBe("new");
  });

  // feature: SYNC-01, FILE-07
  it("returns undefined on conflicting text", () => {
    const baseline = baseDoc();
    const screen = { ...baseDoc(), bubbles: [bubble("a")] };
    const file = { ...baseDoc(), bubbles: [bubble("b")] };
    expect(mergeBaselineBubbles(baseline, screen, file)).toBeUndefined();
  });
});