import { describe, expect, it } from "vitest";
import {
  speechBubblesForExport,
  visibleSpeechBubbleCount,
} from "./speechBubbleVisibility";
import type { SpeechBubble, VisibleRow } from "./types";

const TASK = "e1000001-0000-4000-8000-000000000001";
const BUBBLE = "a1000001-0000-4000-8000-000000000001";

const rows: VisibleRow[] = [
  {
    type: "task",
    y: 0,
    task: {
      id: TASK,
      name: "作業",
      start: "2026-04-01",
      end: "2026-04-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  },
];

const bubbles: SpeechBubble[] = [
  {
    id: BUBBLE,
    target: { kind: "row", id: TASK },
    attach: { side: "right" as const, ratio: 0.5 },
    dx: 8,
    dy: -40,
    width: 120,
    text: "note",
  },
];

describe("speechBubbleVisibility", () => {
  it("visibleSpeechBubbleCount_isZeroWhenHidden", () => {
    expect(visibleSpeechBubbleCount(bubbles, rows, true)).toBe(0);
    expect(visibleSpeechBubbleCount(bubbles, rows, false)).toBe(1);
  });

  it("speechBubblesForExport_returnsEmptyWhenHidden", () => {
    expect(speechBubblesForExport(bubbles, true)).toEqual([]);
    expect(speechBubblesForExport(bubbles, false)).toEqual(bubbles);
  });
});