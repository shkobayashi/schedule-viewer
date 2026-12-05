import { describe, expect, it } from "vitest";
import {
  connectionPairRejection,
  tryAddConnection,
} from "../model/connections";
import { requestChartLink } from "../model/chartLinkMode";
import type { TaskConnection } from "../model/types";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const existing: TaskConnection[] = [
  { taskIds: [TASK_A, TASK_B], label: "既存" },
];

describe("chart connection from chart", () => {
  it("rejects an existing pair before opening the dialog", () => {
    expect(connectionPairRejection(existing, TASK_A, TASK_B)).toBe(
      "同じ2つのタスクの繋がりが既にあります。",
    );
  });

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
});