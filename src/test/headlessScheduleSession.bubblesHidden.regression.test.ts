import { describe, expect, it } from "vitest";
import { snapshotsEqual } from "../model/history";
import { snapshotFromDocument } from "../hooks/schedule/documentSnapshot";
import { openHeadlessSchedule, type HeadlessSchedule, type HeadlessStep } from "./headlessScheduleSession";
import { readRegressionText } from "./searchErrorKeysFixtures";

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

describe("headlessScheduleSession bubblesHidden regression", () => {
  it("hideAndShowBubblesHidden_leaveDocumentAndHistoryUnchanged", async () => {
    const session = openSmoke();
    const snapshotBefore = snapshotFromDocument(session.getDocument());
    expect(session.getHistoryPastLength()).toBe(0);

    await run(session, [
      { tool: "setBubblesHidden", hidden: true },
      { tool: "setBubblesHidden", hidden: false },
    ]);

    expect(
      snapshotsEqual(snapshotBefore, snapshotFromDocument(session.getDocument())),
    ).toBe(true);
    expect(session.getHistoryPastLength()).toBe(0);
    const blockedUndo = await session.run({ tool: "history", action: "undo" });
    expect(blockedUndo.ok).toBe(false);

    await run(session, [
      {
        tool: "edit_plan",
        ops: [
          {
            type: "setTaskDates",
            taskId: TASK_A,
            start: "2026-04-02",
            end: "2026-04-04",
          },
        ],
      },
    ]);
    expect(session.getHistoryPastLength()).toBe(1);

    await run(session, [
      { tool: "setBubblesHidden", hidden: true },
      { tool: "setBubblesHidden", hidden: false },
    ]);
    expect(session.getHistoryPastLength()).toBe(1);
    expect(
      snapshotsEqual(snapshotBefore, snapshotFromDocument(session.getDocument())),
    ).toBe(false);
  });

  it("explain_view_leavesBubblesHiddenUnchanged", async () => {
    const session = openSmoke();
    await run(session, [{ tool: "setBubblesHidden", hidden: true }]);
    expect(session.getBubblesHidden()).toBe(true);

    const explained = await session.run({
      tool: "explain_view",
      envelope: { taskIds: [TASK_A] },
    });
    expect(explained.ok).toBe(true);
    expect(explained.explainView?.taskIds).toEqual(new Set([TASK_A]));
    expect(session.getBubblesHidden()).toBe(true);
  });
});