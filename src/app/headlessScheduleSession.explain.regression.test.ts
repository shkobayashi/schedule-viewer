import { describe, expect, it } from "vitest";
import { displayedCollapsedBubbleSet } from "../features/explain/model/explainView";
import {
  APPLY_EXPLANATION_PATTERN_NO_OVERLAY,
  APPLY_EXPLANATION_PATTERN_UNKNOWN,
  EXPLAIN_OVERLAY_PATTERNS_REJECT,
} from "../features/explain/model/explainOverlayPatterns";
import type { ScheduleId } from "../core/schedule/types";
import { openHeadlessSchedule, type HeadlessSchedule, type HeadlessStep } from "../test-support/headlessScheduleSession";
import { readRegressionText } from "../test-support/searchErrorKeysFixtures";

const TASK_A = "e1000001-0000-4000-8000-000000000001";

function openSmoke(): HeadlessSchedule {
  return openHeadlessSchedule(readRegressionText("smoke.schedule.json"));
}

async function run(session: HeadlessSchedule, steps: readonly HeadlessStep[]): Promise<void> {
  for (const step of steps) {
    const result = await session.run(step);
    expect(result.ok, result.message).toBe(true);
  }
}

describe("headlessScheduleSession explain regression", () => {
  // feature: VIEW-17
  it("explain_overlay hide clears overlay state", async () => {
    const session = openSmoke();
    const shown = await session.run({
      tool: "explain_overlay",
      envelope: { translucent: true, summary: "試し半透明" },
    });
    expect(shown.explainOverlay?.translucent).toBe(true);
    const hidden = await session.run({
      tool: "explain_overlay",
      envelope: { translucent: false },
    });
    expect(hidden.ok).toBe(true);
    expect(hidden.explainOverlay).toBeNull();
  });

  // feature: VIEW-16, MCP-01
  it("explain_view_collapsedBubbleIds_clearRemovesOverride", async () => {
    const session = openSmoke();
    const userCollapsed = new Set<ScheduleId>([
      "f1000001-0000-4000-8000-000000000099",
    ]);
    const applied = await session.run({
      tool: "explain_view",
      envelope: { collapsedBubbleIds: [] },
    });
    expect(applied.ok).toBe(true);
    expect(applied.explainView?.collapsedBubbleOverride?.size).toBe(0);
    expect(displayedCollapsedBubbleSet(userCollapsed, applied.explainView).size).toBe(0);
    const cleared = await session.run({
      tool: "explain_view",
      envelope: { clear: true },
    });
    expect(cleared.ok).toBe(true);
    expect(cleared.explainView).toBeNull();
    expect(displayedCollapsedBubbleSet(userCollapsed, cleared.explainView)).toEqual(
      userCollapsed,
    );
  });

  // feature: VIEW-16, MCP-01
  it("explain_view_rejectsUnknownCollapsedBubbleId_withoutChangingState", async () => {
    const session = openSmoke();
    await session.run({
      tool: "explain_view",
      envelope: { collapsedCategoryIds: ["c1000001-0000-4000-8000-000000000001"] },
    });
    const rejected = await session.run({
      tool: "explain_view",
      envelope: { collapsedBubbleIds: ["missing-bubble"] },
    });
    expect(rejected.ok).toBe(false);
    expect(rejected.message).toBe("吹き出しが見つかりません。");
    expect(rejected.explainView?.collapseOverride?.size).toBeGreaterThan(0);
    expect(rejected.explainView?.collapsedBubbleOverride).toBeNull();
  });

  // feature: VIEW-17, MCP-01
  it("explain_view apply and clear", async () => {
    const session = openSmoke();
    const applied = await session.run({
      tool: "explain_view",
      envelope: { taskIds: [TASK_A] },
    });
    expect(applied.ok).toBe(true);
    expect(applied.explainView?.taskIds).toEqual(new Set([TASK_A]));
    const cleared = await session.run({
      tool: "explain_view",
      envelope: { clear: true },
    });
    expect(cleared.ok).toBe(true);
    expect(cleared.explainView).toBeNull();
  });

  // feature: VIEW-17, MCP-01
  it("pattern rejects with exact messages", async () => {
    const session = openSmoke();
    const badPattern = await session.run({
      tool: "explain_overlay",
      envelope: {
        translucent: true,
        patterns: [{ id: "p", name: "P", color: "#3366cc", extra: true, tasks: [], changes: [] }],
      },
    });
    expect(badPattern.ok).toBe(false);
    expect(badPattern.message).toBe(EXPLAIN_OVERLAY_PATTERNS_REJECT);

    await session.run({ tool: "reload" });
    const missingId = await session.run({
      tool: "apply_explanation_pattern",
      patternId: "",
    });
    expect(missingId.ok).toBe(false);
    expect(missingId.message).toBe("patternId が要ります。");

    const noOverlay = await session.run({
      tool: "apply_explanation_pattern",
      patternId: "missing",
    });
    expect(noOverlay.ok).toBe(false);
    expect(noOverlay.message).toBe(APPLY_EXPLANATION_PATTERN_NO_OVERLAY);

    await run(session, [
      {
        tool: "explain_overlay",
        envelope: {
          translucent: true,
          patterns: [
            {
              id: "listed-only",
              name: "一覧のみ",
              color: "#3366cc",
              tasks: [],
              changes: [],
            },
          ],
        },
      },
    ]);
    const unknown = await session.run({
      tool: "apply_explanation_pattern",
      patternId: "nope",
    });
    expect(unknown.ok).toBe(false);
    expect(unknown.message).toBe(APPLY_EXPLANATION_PATTERN_UNKNOWN);
  });
});
