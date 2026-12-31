import { describe, expect, it } from "vitest";
import { parseExplainOverlayRequest } from "../../features/explain/model/explainOverlay";
import { shouldClearExplanationOnHumanViewChange } from "./scheduleExplainSession";

const bubbleBaseContext = {
  categories: [
    {
      id: "c1",
      name: "C",
      groups: [
        {
          id: "g1",
          name: "G",
          tasks: [
            {
              id: "t1",
              name: "t1",
              start: "2026-01-05",
              end: "2026-01-10",
              assigneeIds: [],
              status: "not-started" as const,
              progress: 0,
              confidence: "committed" as const,
              predecessors: [],
              milestoneId: null,
              tags: [],
            },
          ],
        },
      ],
    },
  ],
  outline: undefined,
  milestones: [],
  milestoneGroups: [],
  hiddenMilestoneGroupIds: [] as string[],
  hiddenMilestoneIds: [],
  collapsed: new Set<string>(),
  visibleRows: [] as const,
};

describe("shouldClearExplanationOnHumanViewChange", () => {
  it("clears when explanation view is active", () => {
    expect(
      shouldClearExplanationOnHumanViewChange(
        {
          taskIds: new Set(["a"]),
          collapseOverride: null,
          collapsedBubbleOverride: null,
          milestoneGroupIds: null,
          milestoneIds: null,
        },
        null,
      ),
    ).toBe(true);
  });

  it("clears when translucent overlay is active", () => {
    expect(
      shouldClearExplanationOnHumanViewChange(null, {
        translucent: true,
        summary: "",
        marks: [],
        patterns: [],
      }),
    ).toBe(true);
  });

  it("does not clear when overlay is inactive", () => {
    expect(shouldClearExplanationOnHumanViewChange(null, null)).toBe(false);
  });

  it("humanViewChangeClearsOverlay_andRejectsHiddenBubbleRow", () => {
    expect(
      shouldClearExplanationOnHumanViewChange(null, {
        translucent: true,
        marks: [],
        patterns: [],
      }),
    ).toBe(true);
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ bubbleId: "b1", kind: "change", label: "x" }],
        },
        {
          ...bubbleBaseContext,
          bubbles: [
            {
              id: "b1",
              target: { kind: "row", id: "t1" },
              text: "メモ",
              attach: { side: "right" as const, ratio: 0.5 },
              dx: 12,
              dy: -40,
              width: 160,
            },
          ],
        },
      ).ok,
    ).toBe(false);
  });
});
