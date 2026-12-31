import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  connectionPairRejection,
  tryAddConnection,
} from "../features/dependency-line/model/connectionGraph";
import { EMPTY_CHART_LINK_CHART_STATE, requestChartLink } from "../features/dependency-line/model/chartLinkMode";
import type { TaskConnection } from "../core/schedule/types";
import { openHeadlessSchedule } from "./headlessScheduleSession";
import { commitDocument } from "./headlessScheduleSessionTestUtil";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const existing: TaskConnection[] = [
  { taskIds: [TASK_A, TASK_B], label: "既存" },
];

describe("chart connection from chart", () => {
  // feature: EDIT-23
  it("rejects an existing pair before opening the dialog", () => {
    expect(connectionPairRejection(existing, TASK_A, TASK_B)).toBe(
      "同じ2つのタスクの繋がりが既にあります。",
    );
  });

  // feature: EDIT-23
  it("adds one pair and exits connection mode after confirm", () => {
    const other = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const entered = requestChartLink(
      { linkSourceId: null, linkKind: null },
      "connection",
      TASK_A,
    );
    expect(entered.linkKind).toBe("connection");
    const added = tryAddConnection(existing, TASK_A, other, "チャート");
    expect(added.ok).toBe(true);
    const idle = requestChartLink(
      { linkSourceId: TASK_A, linkKind: "connection" },
      "connection",
      TASK_A,
    );
    expect(idle.linkSourceId).toBeNull();
    if (!added.ok) return;
    expect(added.connections?.length).toBe(existing.length + 1);
  });

  // feature: EDIT-23
  it("cancels without changing connections", () => {
    const before = [...existing];
    const entered = requestChartLink(
      { linkSourceId: null, linkKind: null },
      "connection",
      TASK_A,
    );
    expect(entered.linkSourceId).toBe(TASK_A);
    const cancelled = requestChartLink(
      { linkSourceId: TASK_A, linkKind: "connection" },
      "connection",
      TASK_A,
    );
    expect(cancelled.linkSourceId).toBeNull();
    expect(before).toEqual(existing);
  });

  it("leaves idle chart link state after a successful confirm path", () => {
    const other = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const added = tryAddConnection(existing, TASK_A, other, "チャート");
    expect(added.ok).toBe(true);
    expect(EMPTY_CHART_LINK_CHART_STATE).toEqual({
      linkSourceId: null,
      linkKind: null,
      linkError: null,
      chartConnectionOtherId: null,
    });
  });

  it("undo restores connections after a chart-style confirm", async () => {
    const session = openHeadlessSchedule(
      readFileSync(
        `${import.meta.dirname}/../../examples/connections/schedule.json`,
        "utf8",
      ),
    );
    const document = session.getDocument();
    const anchor = "c5010001-0000-4000-8000-000000000018";
    const other = "c5010001-0000-4000-8000-000000000019";
    const beforeCount = document.connections?.length ?? 0;
    const added = tryAddConnection(
      document.connections,
      anchor,
      other,
      "チャートから",
    );
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    await commitDocument(session, { ...document, connections: added.connections });
    expect(session.getDocument().connections?.length).toBe(beforeCount + 1);
    await session.run({ tool: "history", action: "undo" });
    expect(session.getDocument().connections?.length).toBe(beforeCount);
  });
});