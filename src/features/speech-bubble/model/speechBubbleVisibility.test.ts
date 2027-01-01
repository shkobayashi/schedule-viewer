import { describe, expect, it } from "vitest";
import { sidebarBubbleLayoutEnvForVisibleRows } from "./bubbleLayout";
import {
  speechBubblesForExport,
  visibleSpeechBubbleCount,
} from "./speechBubbleVisibility";
import type { SpeechBubble } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

const TASK = "e1000001-0000-4000-8000-000000000001";
const BUBBLE = "a1000001-0000-4000-8000-000000000001";
const BUBBLE_CHILD = "a1000002-0000-4000-8000-000000000002";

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
  // feature: EDIT-24
  it("visibleSpeechBubbleCount_isZeroWhenHidden", () => {
      const hiddenEnv = sidebarBubbleLayoutEnvForVisibleRows(rows, {
      bubblesHidden: true,
    });
    const visibleEnv = sidebarBubbleLayoutEnvForVisibleRows(rows);
    expect(visibleSpeechBubbleCount(bubbles, hiddenEnv, rows)).toBe(0);
    expect(visibleSpeechBubbleCount(bubbles, visibleEnv, rows)).toBe(1);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-HIDDEN-OMIT
  it("speechBubblesForExport_returnsEmptyWhenHidden", () => {
    const hiddenEnv = sidebarBubbleLayoutEnvForVisibleRows(rows, {
      bubblesHidden: true,
    });
    const visibleEnv = sidebarBubbleLayoutEnvForVisibleRows(rows);
    expect(speechBubblesForExport(bubbles, hiddenEnv, rows)).toEqual([]);
    expect(speechBubblesForExport(bubbles, visibleEnv, rows)).toEqual(bubbles);
  });

  // feature: EXPORT-01, EDIT-24
  it("speechBubblesForExport_omitsChildHiddenWithParent", () => {
    const chain: SpeechBubble[] = [
      bubbles[0]!,
      {
        id: BUBBLE_CHILD,
        target: { kind: "bubble", id: BUBBLE },
        attach: { side: "top" as const, ratio: 0.5 },
        dx: 4,
        dy: -12,
        width: 100,
        text: "child",
      },
    ];
    const env = sidebarBubbleLayoutEnvForVisibleRows(rows, {
      collapsedBubbleIds: new Set([BUBBLE]),
    });
    expect(speechBubblesForExport(chain, env, rows).map((item) => item.id)).toEqual([
      BUBBLE,
    ]);
  });
});