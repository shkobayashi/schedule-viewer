import { describe, expect, it } from "vitest";
import { appendBubbleScheduleDiff } from "./bubbleScheduleDiff";
import { SCHEDULE_SCHEMA_VERSION, type ScheduleDocument, type SpeechBubble } from "./types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BUBBLE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function doc(bubbles?: SpeechBubble[]): ScheduleDocument {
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
    bubbles,
  };
}

describe("appendBubbleScheduleDiff", () => {
  it("reports add, change, and delete with row name and text", () => {
    const file = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        anchor: "e",
        dx: 0,
        dy: 0,
        width: 80,
        text: "旧",
      },
    ]);
    const screen = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        anchor: "e",
        dx: 0,
        dy: 0,
        width: 80,
        text: "新",
      },
      {
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        target: { kind: "row", id: TASK },
        anchor: "n",
        dx: 0,
        dy: 0,
        width: 80,
        text: "追加",
      },
    ]);
    const lines: string[] = [];
    appendBubbleScheduleDiff((text) => lines.push(text), screen, file, new Set());
    expect(lines.some((line) => line.startsWith("変更 吹き出し"))).toBe(true);
    expect(lines.some((line) => line.startsWith("追加 吹き出し"))).toBe(true);
    expect(lines.some((line) => line.includes("Alpha"))).toBe(true);
    expect(lines.some((line) => line.includes("text: 新"))).toBe(true);

    const removed: string[] = [];
    appendBubbleScheduleDiff((text) => removed.push(text), doc(), file, new Set());
    expect(removed.some((line) => line.startsWith("削除 吹き出し"))).toBe(true);
  });
});