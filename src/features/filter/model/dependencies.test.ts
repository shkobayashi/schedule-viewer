import { describe, expect, it } from "vitest";
import { lineageTaskIdsFromTasksWithConnections } from "./dependencies";
import type { Task } from "../../../core/schedule/types";

const TASK_A = "00000000-0000-4000-8000-00000000000a";
const TASK_B = "00000000-0000-4000-8000-00000000000b";
const TASK_C = "00000000-0000-4000-8000-00000000000c";

function task(id: string, predecessors: string[] = []): Task {
  return {
    id,
    name: id,
    start: "2026-01-01",
    end: "2026-01-03",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors,
    milestoneId: null,
  };
}

describe("lineageTaskIdsFromTasksWithConnections", () => {
  const connections = [
    { taskIds: [TASK_B, TASK_C] as [string, string], label: "関連" },
  ];

  // feature: FILTER-08
  it("includes connection partner reachable through dependencies", () => {
    const tasks = [task(TASK_A), task(TASK_B, [TASK_A]), task(TASK_C)];
    const ids = lineageTaskIdsFromTasksWithConnections(
      tasks,
      connections,
      TASK_A,
    );
    expect(ids?.has(TASK_C)).toBe(true);
  });
});