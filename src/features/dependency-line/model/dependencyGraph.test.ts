import { describe, expect, it } from "vitest";
import {
  dropPredecessorLink,
  tryAddPredecessorLink,
  visibleLinksFromTasks,
} from "./dependencyGraph";
import {
  validateDependencyCycles,
  validatePredecessorRefs,
} from "../../../model/scheduleSemantics";
import { SCHEDULE_SCHEMA_VERSION, type Category, type ScheduleDocument, type Task } from "../../../model/types";
import { formatValidationErrors } from "../../../model/validateSchedule";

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

function categories(tasks: Task[]): Category[] {
  return [
    {
      id: "c1000001-0000-4000-8000-000000000001",
      name: "設計",
      groups: [
        { id: "d1000001-0000-4000-8000-000000000001", name: "上流", tasks },
      ],
    },
  ];
}

function dialogMessage(next: Category[]): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "link",
    milestoneGroups: [],
    categories: next,
    milestones: [],
  };
  return formatValidationErrors([
    ...validateDependencyCycles(doc),
    ...validatePredecessorRefs(doc),
  ]);
}

describe("tryAddPredecessorLink", () => {
  // feature: EDIT-12
  it("appends the predecessor in one list", () => {
    const current = categories([
      task(TASK_A),
      task(TASK_B),
      task(TASK_C),
    ]);
    const result = tryAddPredecessorLink(current, TASK_A, TASK_C);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.categories[0]?.groups[0]?.tasks[2]?.predecessors).toEqual([
      TASK_A,
    ]);
    expect(current[0]?.groups[0]?.tasks[2]?.predecessors).toEqual([]);
  });

  // feature: EDIT-12
  it("rejects a duplicate with the same message as a repeated predecessor id", () => {
    const current = categories([task(TASK_A), task(TASK_B, [TASK_A])]);
    const result = tryAddPredecessorLink(current, TASK_A, TASK_B);
    expect(result).toEqual({
      ok: false,
      message: "/categories/0/groups/0/tasks/1/predecessors/1: 先行 ID が重複しています",
    });
    expect(dialogMessage(current)).toBe("");
  });

  // feature: EDIT-12, EDIT-05
  it("rejects a cycle with the edit dialog message", () => {
    const current = categories([
      task(TASK_A),
      task(TASK_B, [TASK_A]),
      task(TASK_C, [TASK_B]),
    ]);
    const next = categories([
      task(TASK_A, [TASK_C]),
      task(TASK_B, [TASK_A]),
      task(TASK_C, [TASK_B]),
    ]);
    const result = tryAddPredecessorLink(current, TASK_C, TASK_A);
    expect(result).toEqual({ ok: false, message: dialogMessage(next) });
    expect(dialogMessage(next)).toContain("循環");
  });
});

describe("visibleLinksFromTasks", () => {
  // feature: EXPORT-02
  it("links outline tasks when both ends are visible", () => {
    const predecessor = {
      ...task(TASK_A),
      name: "先行タスク",
    };
    const successor = {
      ...task(TASK_B, [TASK_A]),
      name: "後続タスク",
      start: "2026-01-04",
      end: "2026-01-06",
    };
    const visibleIds = new Set([TASK_A, TASK_B]);
    const links = visibleLinksFromTasks([predecessor, successor], visibleIds);
    expect(links).toEqual([
      { fromId: TASK_A, toId: TASK_B, broken: false },
    ]);
  });

  // feature: EXPORT-02
  it("omits links when a task is not visible", () => {
    const predecessor = task(TASK_A);
    const successor = task(TASK_B, [TASK_A]);
    expect(
      visibleLinksFromTasks([predecessor, successor], new Set([TASK_B])),
    ).toEqual([]);
  });
});

describe("dropPredecessorLink", () => {
  // feature: EDIT-12
  it("removes only that predecessor id", () => {
    const current = categories([
      task(TASK_A),
      task(TASK_B),
      task(TASK_C, [TASK_A, TASK_B]),
    ]);
    const next = dropPredecessorLink(current, TASK_A, TASK_C);
    expect(next[0]?.groups[0]?.tasks[2]?.predecessors).toEqual([TASK_B]);
    expect(next[0]?.groups[0]?.tasks[0]?.predecessors).toEqual([]);
    expect(current[0]?.groups[0]?.tasks[2]?.predecessors).toEqual([
      TASK_A,
      TASK_B,
    ]);
  });
});