import { describe, expect, it } from "vitest";
import {
  connectionPairKey,
  removeConnectionByPair,
  removeConnectionsForDeletedTasks,
  tryAddConnection,
  tryUpdateConnectionLabel,
  validateConnections,
  visibleConnectionsFromTasks,
} from "./connectionGraph";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type TaskConnection,
} from "../../../core/schedule/types";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TASK_C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function minimalDoc(
  connections?: TaskConnection[],
  categories = [
    {
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      name: "C",
      groups: [
        {
          id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
          name: "G",
          tasks: [
            {
              id: TASK_A,
              name: "A",
              start: "2026-01-01",
              end: "2026-01-05",
              assigneeIds: [],
              status: "not-started",
              progress: 0,
              confidence: "committed" as const,
              predecessors: [],
              milestoneId: null,
            },
            {
              id: TASK_B,
              name: "B",
              start: "2026-01-10",
              end: "2026-01-12",
              assigneeIds: [],
              status: "not-started",
              progress: 0,
              confidence: "committed" as const,
              predecessors: [],
              milestoneId: null,
            },
          ],
        },
      ],
    },
  ],
): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "T",
    milestoneGroups: [],
    milestones: [],
    categories,
    connections,
  };
}

describe("connectionPairKey", () => {
  // feature: VIEW-15
  // spec: VIEW-15-PAIR-KEY-ORDER
  it("treats reversed task order as the same pair", () => {
    expect(connectionPairKey(TASK_A, TASK_B)).toBe(
      connectionPairKey(TASK_B, TASK_A),
    );
  });
});

describe("validateConnections", () => {
  // feature: VIEW-15
  // spec: VIEW-15-VALIDATE-OK
  it("accepts two existing tasks and a label", () => {
    const doc = minimalDoc([
      { taskIds: [TASK_A, TASK_B], label: "関連" },
    ]);
    expect(validateConnections(doc)).toEqual([]);
  });

  // feature: VIEW-15
  // spec: VIEW-15-REJECT-DUPLICATE-PAIR
  it("rejects duplicate pairs regardless of order", () => {
    const doc = minimalDoc([
      { taskIds: [TASK_A, TASK_B], label: "1" },
      { taskIds: [TASK_B, TASK_A], label: "2" },
    ]);
    expect(validateConnections(doc).some((i) => i.path === "/connections/1")).toBe(
      true,
    );
  });

  // feature: VIEW-15
  // spec: VIEW-15-REJECT-MISSING-OR-EMPTY
  it("rejects missing task ids and empty label", () => {
    const doc = minimalDoc([
      { taskIds: [TASK_A, TASK_C], label: " " },
    ]);
    const issues = validateConnections(doc);
    expect(issues.some((i) => i.message.includes("存在しない"))).toBe(true);
    expect(issues.some((i) => i.path.endsWith("/label"))).toBe(true);
  });
});

describe("removeConnectionsForDeletedTasks", () => {
  // feature: VIEW-15
  // spec: VIEW-15-DROP-DELETED-TASK
  it("drops only connections touching deleted tasks", () => {
    const connections: TaskConnection[] = [
      { taskIds: [TASK_A, TASK_B], label: "残る" },
      { taskIds: [TASK_A, TASK_C], label: "消える" },
    ];
    const next = removeConnectionsForDeletedTasks(
      connections,
      new Set([TASK_C]),
    );
    expect(next).toEqual([{ taskIds: [TASK_A, TASK_B], label: "残る" }]);
  });
});

describe("visibleConnectionsFromTasks", () => {
  // feature: VIEW-15
  // spec: VIEW-15-VISIBLE-BOTH-ENDS
  it("requires both endpoints visible", () => {
    const connections: TaskConnection[] = [
      { taskIds: [TASK_A, TASK_B], label: "x" },
    ];
    expect(
      visibleConnectionsFromTasks(connections, new Set([TASK_A])),
    ).toEqual([]);
    expect(
      visibleConnectionsFromTasks(connections, new Set([TASK_A, TASK_B])),
    ).toEqual(connections);
  });
});

describe("connection edit helpers", () => {
  // feature: VIEW-15
  // spec: EDIT-23-REJECT-EMPTY-SELF-DUP
  it("rejects empty label, self, and duplicate pair", () => {
    expect(tryAddConnection(undefined, TASK_A, TASK_B, "  ").ok).toBe(false);
    expect(tryAddConnection(undefined, TASK_A, TASK_A, "x").ok).toBe(false);
    const first = tryAddConnection(undefined, TASK_A, TASK_B, "同じ");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const dup = tryAddConnection(first.connections, TASK_A, TASK_B, "別");
    expect(dup.ok).toBe(false);
  });

  // feature: VIEW-15
  // spec: EDIT-23-ADD-UPDATE-REMOVE
  it("adds, updates label, and removes one pair", () => {
    const added = tryAddConnection(undefined, TASK_A, TASK_B, "初期");
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const updated = tryUpdateConnectionLabel(
      added.connections,
      TASK_A,
      TASK_B,
      "変更後",
    );
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(
      updated.connections!.find((c) => c.taskIds.includes(TASK_A))?.label,
    ).toBe("変更後");
    const removed = removeConnectionByPair(updated.connections!, TASK_A, TASK_B);
    expect(removed).toBeUndefined();
  });
});