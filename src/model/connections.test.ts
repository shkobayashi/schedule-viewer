import { describe, expect, it } from "vitest";
import { collectTasksFromDocument } from "../core/schedule/hierarchy";
import { cloneSnapshot, type DocumentSnapshot } from "../core/schedule/history";
import { documentToJsonString } from "../core/schedule/serialize";
import { removeConnectionsForDeletedTasks } from "../features/dependency-line/model/connectionGraph";
import { validateSchedule } from "../features/schedule-file/model/validateSchedule";
import { removeTask } from "../features/task-edit/model/tasks";
import { removeTaskFromOutline } from "../features/hierarchy-edit/model/outlineTasks";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type TaskConnection,
} from "../core/schedule/types";
import { sampleScheduleDocument } from "../sample/schedule";
import connectionsExample from "../../examples/connections/schedule.json";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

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

describe("validateSchedule connections", () => {
  // feature: VIEW-15
  it("accepts sample schedule without connections", () => {
    const doc = sampleScheduleDocument();
    expect(doc.connections).toBeUndefined();
    expect(validateSchedule(doc).ok).toBe(true);
  });

  // feature: VIEW-15
  it("accepts connections example schedule", () => {
    expect(validateSchedule(connectionsExample).ok).toBe(true);
  });

  // feature: VIEW-15
  it("accepts tasks whose dates ignore predecessor order", () => {
    const doc = minimalDoc([
      { taskIds: [TASK_A, TASK_B], label: "参考" },
    ]);
    doc.categories[0]!.groups[0]!.tasks[1]!.start = "2026-01-01";
    expect(validateSchedule(doc).ok).toBe(true);
  });
});

describe("document persistence", () => {
  // feature: VIEW-15
  it("omits empty connections from saved JSON", () => {
    const json = documentToJsonString(minimalDoc(undefined));
    expect(json).not.toContain('"connections"');
  });

  // feature: VIEW-15
  it("round-trips connections through cloneSnapshot", () => {
    const connections: TaskConnection[] = [
      { taskIds: [TASK_A, TASK_B], label: "往復" },
    ];
    const doc = minimalDoc(connections);
    const snap: DocumentSnapshot = {
      title: doc.title,
      categories: doc.categories,
      milestoneGroups: doc.milestoneGroups,
      milestones: doc.milestones,
      connections: doc.connections,
    };
    expect(cloneSnapshot(snap).connections).toEqual(connections);
  });
});

describe("delete task pruning", () => {
  // feature: VIEW-15
  it("removes connections in categories storage", () => {
    const doc = minimalDoc([
      { taskIds: [TASK_A, TASK_B], label: "x" },
    ]);
    const next = removeConnectionsForDeletedTasks(
      doc.connections,
      new Set([TASK_B]),
    );
    const categories = removeTask(doc.categories, TASK_B);
    expect(next).toBeUndefined();
    expect(collectTasksFromDocument({ ...doc, categories }).length).toBe(1);
  });

  // feature: VIEW-15
  it("removes connections in outline storage", () => {
    const outline = [
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        name: "B",
        children: [
          {
            id: TASK_A,
            name: "A",
            start: "2026-01-01",
            end: "2026-01-02",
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
            start: "2026-01-03",
            end: "2026-01-04",
            assigneeIds: [],
            status: "not-started",
            progress: 0,
            confidence: "committed" as const,
            predecessors: [],
            milestoneId: null,
          },
        ],
      },
    ];
    const doc = minimalDoc(
      [{ taskIds: [TASK_A, TASK_B], label: "x" }],
      [],
    );
    doc.levels = [{ name: "L", meaning: "m" }];
    doc.outline = outline;
    const nextOutline = removeTaskFromOutline(outline, TASK_B);
    const nextConnections = removeConnectionsForDeletedTasks(
      doc.connections,
      new Set([TASK_B]),
    );
    expect(nextConnections).toBeUndefined();
    expect(nextOutline.length).toBe(1);
  });
});