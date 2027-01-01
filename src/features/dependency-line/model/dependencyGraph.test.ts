import { describe, expect, it } from "vitest";
import {
  brokenLinkTaskIdsFromTasks,
  dropPredecessorLink,
  isBrokenLink,
  tryAddPredecessorLink,
  visibleLinksFromTasks,
} from "./dependencyGraph";
import {
  validateDependencyCycles,
  validatePredecessorRefs,
} from "../../../core/schedule/scheduleSemantics";
import {
  SCHEDULE_SCHEMA_VERSION,
  type Category,
  type ScheduleDocument,
  type Task,
} from "../../../core/schedule/types";
import { formatValidationErrors } from "../../schedule-file/model/validateSchedule";

const TASK_A = "00000000-0000-4000-8000-00000000000a";
const TASK_B = "00000000-0000-4000-8000-00000000000b";
const TASK_C = "00000000-0000-4000-8000-00000000000c";

function task(
  id: string,
  predecessors: string[] = [],
  dates?: { start?: string; end?: string },
): Task {
  return {
    id,
    name: id,
    start: dates?.start ?? "2026-01-01",
    end: dates?.end ?? "2026-01-03",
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
  // spec: EDIT-12-ADD-PREDECESSOR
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
  // spec: EDIT-12-REJECT-DUPLICATE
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
  // spec: EDIT-12-REJECT-CYCLE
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

describe("isBrokenLink", () => {
  // feature: VIEW-08
  // spec: VIEW-08-BROKEN-DAY-BEFORE
  it("marks a link broken when the successor starts the day before the predecessor ends", () => {
    expect(isBrokenLink({ end: "2026-04-10" }, { start: "2026-04-09" })).toBe(
      true,
    );
  });

  // feature: VIEW-08
  // spec: VIEW-08-SAME-DAY-UNBROKEN
  it("does not mark a link broken when the successor starts on the predecessor end day", () => {
    const predecessor = { end: "2026-04-10" };
    expect(isBrokenLink(predecessor, { start: "2026-04-09" })).toBe(true);
    expect(isBrokenLink(predecessor, { start: "2026-04-10" })).toBe(false);
  });
});

describe("visibleLinksFromTasks", () => {
  // feature: EXPORT-02
  // spec: EXPORT-02-VISIBLE-BOTH-ENDS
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
  // spec: EXPORT-02-OMIT-HIDDEN
  it("omits links when a task is not visible", () => {
    const predecessor = task(TASK_A);
    const successor = task(TASK_B, [TASK_A]);
    expect(
      visibleLinksFromTasks([predecessor, successor], new Set([TASK_B])),
    ).toEqual([]);
  });

  // feature: VIEW-08
  // spec: VIEW-08-VISIBLE-SAME-DAY
  it("keeps a same-day successor link unbroken", () => {
    const predecessor = task(TASK_A, [], {
      start: "2026-04-06",
      end: "2026-04-10",
    });
    const successorBroken = task(TASK_B, [TASK_A], {
      start: "2026-04-09",
      end: "2026-04-12",
    });
    const visibleIds = new Set([TASK_A, TASK_B]);
    expect(
      visibleLinksFromTasks([predecessor, successorBroken], visibleIds),
    ).toEqual([{ fromId: TASK_A, toId: TASK_B, broken: true }]);
    const successorSameDay = task(TASK_B, [TASK_A], {
      start: "2026-04-10",
      end: "2026-04-12",
    });
    expect(
      visibleLinksFromTasks([predecessor, successorSameDay], visibleIds),
    ).toEqual([{ fromId: TASK_A, toId: TASK_B, broken: false }]);
  });
});

describe("brokenLinkTaskIdsFromTasks", () => {
  // feature: VIEW-08
  // spec: VIEW-08-BROKEN-BOTH-ENDS
  it("collects both ends of a broken link and skips a same-day successor", () => {
    const predecessor = task(TASK_A, [], { end: "2026-04-10" });
    const successorBroken = task(TASK_B, [TASK_A], {
      start: "2026-04-09",
      end: "2026-04-12",
    });
    const brokenIds = brokenLinkTaskIdsFromTasks([
      predecessor,
      successorBroken,
    ]);
    expect(brokenIds.has(TASK_A)).toBe(true);
    expect(brokenIds.has(TASK_B)).toBe(true);
    const successorSameDay = task(TASK_B, [TASK_A], {
      start: "2026-04-10",
      end: "2026-04-12",
    });
    expect(
      brokenLinkTaskIdsFromTasks([predecessor, successorSameDay]).size,
    ).toBe(0);
  });
});

describe("dropPredecessorLink", () => {
  // feature: EDIT-12
  // spec: EDIT-12-DROP-PREDECESSOR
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