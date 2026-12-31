import { describe, expect, it } from "vitest";
import { migrateScheduleV7ToV8, migrateScheduleV8ToV9 } from "./scheduleMigrate";
import { parseScheduleText } from "./scheduleFile";
import { validateSchedule } from "./validateSchedule";
import { HIERARCHY_ID_NAMESPACE, uuidV5 } from "./uuidV5";
import { SCHEDULE_SCHEMA_VERSION } from "../core/schedule/types";

describe("migrateScheduleToV2", () => {
  // feature: FILE-01
  it("rejects v1 after date migration because v2 is no longer supported", () => {
    const raw = {
      schemaVersion: 1,
      title: "t",
      milestones: [],
      categories: [
        {
          name: "c",
          groups: [
            {
              name: "g",
              tasks: [
                {
                  id: "b1000001-0000-4000-8000-000000000001",
                  name: "one day",
                  start: "2026-09-01",
                  end: "2026-09-02",
                  assignee: "",
                  status: "not-started",
                  progress: 0,
                  predecessors: [],
                  milestoneId: null,
                },
              ],
            },
          ],
        },
      ],
    };
    const result = validateSchedule(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]?.message).toContain("schemaVersion 2");
  });

  // feature: FILE-01
  it("rejects v2 documents", () => {
    const raw = {
      schemaVersion: 2,
      title: "t",
      milestones: [],
      categories: [
        {
          name: "c",
          groups: [
            {
              name: "g",
              tasks: [
                {
                  id: "b1000001-0000-4000-8000-000000000001",
                  name: "task",
                  start: "2026-09-01",
                  end: "2026-09-01",
                  assignee: "田中",
                  status: "not-started",
                  progress: 0,
                  predecessors: [],
                  milestoneId: null,
                },
              ],
            },
          ],
        },
      ],
    };
    const result = validateSchedule(raw);
    expect(result.ok).toBe(false);
  });
});

function task(confidence?: string) {
  const base: Record<string, unknown> = {
    id: "b1000001-0000-4000-8000-000000000001",
    name: "task",
    start: "2026-09-01",
    end: "2026-09-01",
    assigneeIds: ["m1"],
    status: "not-started",
    progress: 0,
    predecessors: [],
    milestoneId: null,
  };
  if (confidence !== undefined) base.confidence = confidence;
  return base;
}

function document(schemaVersion: number, tasks: Record<string, unknown>[]) {
  return {
    schemaVersion,
    title: "t",
    milestoneGroups: [] as Record<string, unknown>[],
    milestones: [] as Record<string, unknown>[],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "c",
        groups: [
          { id: "d1000001-0000-4000-8000-000000000001", name: "g", tasks },
        ],
      },
    ],
  };
}

describe("validateSchedule v4", () => {
  it("accepts assigneeIds and confidence", () => {
    const result = validateSchedule(
      document(SCHEDULE_SCHEMA_VERSION, [task("committed")]),
    );
    expect(result.ok).toBe(true);
  });

  // feature: FILE-01, FILE-04
  it("reads a v3 task without confidence as committed and canonicalizes to v9", () => {
    const raw = JSON.stringify(document(3, [task()]));
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.schemaVersion).toBe(9);
    expect(parsed.document.categories[0]?.groups[0]?.tasks[0]?.confidence).toBe(
      "committed",
    );
    expect(parsed.canonicalJson).toContain('"schemaVersion": 9');
    expect(parsed.canonicalJson).toContain('"confidence": "committed"');
    const again = parseScheduleText(parsed.canonicalJson);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.canonicalJson).toBe(parsed.canonicalJson);
  });

  // feature: FILE-01
  it("keeps confidence already present on a v3 task", () => {
    const kept = task("tentative");
    const filled = task();
    filled.id = "b1000001-0000-4000-8000-000000000002";
    filled.name = "other";
    const result = validateSchedule(document(3, [kept, filled]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const tasks = result.document.categories[0]?.groups[0]?.tasks ?? [];
    expect(tasks[0]?.confidence).toBe("tentative");
    expect(tasks[1]?.confidence).toBe("committed");
  });

  // feature: FILE-01, FILE-04
  it("reads a milestone without confidence as committed and keeps one already set", () => {
    const raw = document(5, [task("committed")]);
    raw.milestones = [
      { id: "a1000001-0000-4000-8000-000000000001", name: "m", date: "2026-09-01" },
      {
        id: "a1000001-0000-4000-8000-000000000002",
        name: "n",
        date: "2026-09-02",
        confidence: "tentative",
      },
    ];
    const parsed = parseScheduleText(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.milestones.map((item) => item.confidence)).toEqual([
      "committed",
      "tentative",
    ]);
    expect(parsed.canonicalJson).toContain('"confidence": "committed"');
    expect(parsed.canonicalJson).toContain('"confidence": "tentative"');
    const again = parseScheduleText(parsed.canonicalJson);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.canonicalJson).toBe(parsed.canonicalJson);
  });

  // feature: FILE-01
  it("rejects a milestone confidence that is not tentative or committed", () => {
    const raw = document(5, [task("committed")]);
    raw.milestones = [
      {
        id: "a1000001-0000-4000-8000-000000000001",
        name: "m",
        date: "2026-09-01",
        confidence: "maybe",
      },
    ];
    const result = validateSchedule(raw);
    expect(result.ok).toBe(false);
  });

  // feature: FILE-01
  it("rejects a v4 task without confidence", () => {
    const result = validateSchedule(document(4, [task()]));
    expect(result.ok).toBe(false);
  });

  // feature: FILE-01, FILE-04
  it("assigns the same hierarchy ids each time a v4 document is opened", () => {
    const raw = {
      schemaVersion: 4,
      title: "t",
      milestones: [{ id: "a1000001-0000-4000-8000-000000000001", name: "m", date: "2026-09-01" }],
      categories: [
        {
          name: "c",
          groups: [{ name: "g", tasks: [task("committed")] }],
        },
      ],
    };
    const first = parseScheduleText(JSON.stringify(raw));
    const second = parseScheduleText(JSON.stringify(raw));
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.canonicalJson).toBe(second.canonicalJson);
    expect(first.document.categories[0]?.id).toBe(
      uuidV5(HIERARCHY_ID_NAMESPACE, "category\0c"),
    );
    expect(first.document.categories[0]?.groups[0]?.id).toBe(
      uuidV5(HIERARCHY_ID_NAMESPACE, "group\0c\0g"),
    );
    const opened = parseScheduleText(first.canonicalJson);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.canonicalJson).toBe(first.canonicalJson);
  });

  // feature: FILE-01
  it("picks another hierarchy id when the name-derived id is already used", () => {
    const taken = uuidV5(HIERARCHY_ID_NAMESPACE, "category\0c");
    const item = task("committed");
    item.id = taken;
    const result = validateSchedule({
      schemaVersion: 4,
      title: "t",
      milestones: [],
      categories: [{ name: "c", groups: [{ name: "g", tasks: [item] }] }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.categories[0]?.id).not.toBe(taken);
    expect(result.document.categories[0]?.id).toBe(
      uuidV5(HIERARCHY_ID_NAMESPACE, "category\0c\u00002"),
    );
  });

  // feature: FILE-01
  it("rejects a category id that duplicates a milestone id", () => {
    const id = "a1000001-0000-4000-8000-000000000009";
    const result = validateSchedule({
      schemaVersion: 5,
      title: "t",
      milestones: [{ id, name: "m", date: "2026-09-01" }],
      categories: [
        {
          id,
          name: "c",
          groups: [
            {
              id: "d1000001-0000-4000-8000-000000000009",
              name: "g",
              tasks: [task("committed")],
            },
          ],
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((issue) => issue.message.includes("カテゴリ ID"))).toBe(
      true,
    );
  });

  // feature: FILE-01
  it("rejects a group id that duplicates its category id", () => {
    const id = "c1000001-0000-4000-8000-000000000009";
    const result = validateSchedule({
      schemaVersion: 5,
      title: "t",
      milestones: [],
      categories: [
        {
          id,
          name: "c",
          groups: [{ id, name: "g", tasks: [task("committed")] }],
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.errors.some(
        (issue) => issue.message === "グループ ID がカテゴリ ID と重複しています",
      ),
    ).toBe(true);
  });

  // feature: FILE-01
  it("rejects a category id that duplicates a task id", () => {
    const shared = "b1000001-0000-4000-8000-000000000009";
    const first = task("committed");
    first.id = shared;
    const result = validateSchedule({
      schemaVersion: 5,
      title: "t",
      milestones: [],
      categories: [
        {
          id: "c1000001-0000-4000-8000-000000000001",
          name: "c",
          groups: [
            {
              id: "d1000001-0000-4000-8000-000000000001",
              name: "g",
              tasks: [first],
            },
          ],
        },
        {
          id: shared,
          name: "d",
          groups: [
            {
              id: "d1000001-0000-4000-8000-000000000002",
              name: "h",
              tasks: [task("committed")],
            },
          ],
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.errors.some(
        (issue) => issue.message === "カテゴリ ID がタスク ID と重複しています",
      ),
    ).toBe(true);
  });
});

describe("migrateScheduleV5ToV6", () => {
  const category = {
    id: "c1000001-0000-4000-8000-000000000001",
    name: "c",
    groups: [
      {
        id: "d1000001-0000-4000-8000-000000000001",
        name: "g",
        tasks: [task("committed")],
      },
    ],
  };

  it("leaves milestone groups empty when there are no milestones", () => {
    const parsed = parseScheduleText(
      JSON.stringify({
        schemaVersion: 5,
        title: "t",
        milestones: [],
        categories: [category],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.schemaVersion).toBe(9);
    expect(parsed.document.milestoneGroups).toEqual([]);
    const again = parseScheduleText(parsed.canonicalJson);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.canonicalJson).toBe(parsed.canonicalJson);
  });

  it("puts every milestone into one group named マイルストン", () => {
    const parsed = parseScheduleText(
      JSON.stringify({
        schemaVersion: 5,
        title: "t",
        milestones: [
          {
            id: "a1000001-0000-4000-8000-000000000001",
            name: "m",
            date: "2026-09-01",
            confidence: "committed",
          },
        ],
        categories: [category],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const groupId = uuidV5(HIERARCHY_ID_NAMESPACE, "milestoneGroup\0マイルストン");
    expect(parsed.document.milestoneGroups).toEqual([
      { id: groupId, name: "マイルストン" },
    ]);
    expect(parsed.document.milestones[0]?.groupId).toBe(groupId);
  });

  it("picks another milestone group id when the name-derived id is already used", () => {
    const taken = uuidV5(HIERARCHY_ID_NAMESPACE, "milestoneGroup\0マイルストン");
    const parsed = parseScheduleText(
      JSON.stringify({
        schemaVersion: 5,
        title: "t",
        milestones: [
          {
            id: "a1000001-0000-4000-8000-000000000001",
            name: "m",
            date: "2026-09-01",
            confidence: "committed",
          },
        ],
        categories: [{ ...category, id: taken }],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const groupId = uuidV5(
      HIERARCHY_ID_NAMESPACE,
      "milestoneGroup\0マイルストン\u00002",
    );
    expect(parsed.document.milestoneGroups[0]?.id).toBe(groupId);
    expect(parsed.document.milestones[0]?.groupId).toBe(groupId);
  });

  it("rejects a duplicated milestone group name", () => {
    const result = validateSchedule({
      schemaVersion: 8,
      title: "t",
      milestoneGroups: [
        { id: "e1000001-0000-4000-8000-000000000001", name: "同じ" },
        { id: "e1000001-0000-4000-8000-000000000002", name: "同じ" },
      ],
      milestones: [],
      categories: [category],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.errors.some(
        (issue) => issue.message === "マイルストングループ名が重複しています",
      ),
    ).toBe(true);
  });
});

const V8_CATEGORY_ID = "c1000001-0000-4000-8000-000000000001";
const V8_GROUP_ID = "d1000001-0000-4000-8000-000000000001";
const V8_TASK_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const v8Categories = [
  {
    id: V8_CATEGORY_ID,
    name: "C",
    groups: [
      {
        id: V8_GROUP_ID,
        name: "G",
        tasks: [
          {
            id: V8_TASK_ID,
            name: "Alpha",
            start: "2026-01-01",
            end: "2026-01-02",
            assigneeIds: [],
            status: "not-started",
            progress: 0,
            confidence: "committed",
            predecessors: [],
            milestoneId: null,
          },
        ],
      },
    ],
  },
];

describe("migrateScheduleV8ToV9", () => {
  // feature: FILE-01, FILE-04
  it("only bumps schemaVersion", () => {
    const raw = { schemaVersion: 8, title: "x", milestoneGroups: [], milestones: [], categories: [] };
    expect(migrateScheduleV8ToV9(raw)).toEqual({ ...raw, schemaVersion: 9 });
    expect(migrateScheduleV8ToV9({ schemaVersion: 9 })).toEqual({ schemaVersion: 9 });
  });
});

describe("validateSchedule v8 files", () => {
  // feature: FILE-01, FILE-04
  it("canonicalizes to v9 without content change besides version", () => {
    const raw = JSON.stringify({
      schemaVersion: 8,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: v8Categories,
    });
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.schemaVersion).toBe(9);
    expect(parsed.canonicalJson).toContain('"schemaVersion": 9');
    const again = parseScheduleText(parsed.canonicalJson);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.canonicalJson).toBe(parsed.canonicalJson);
  });
});

describe("migrateScheduleV7ToV8", () => {
  it("raises the version and leaves status values as they are", () => {
    const result = migrateScheduleV7ToV8({
      schemaVersion: 7,
      categories: [{ groups: [{ tasks: [{ status: "in-progress" }] }] }],
    }) as { schemaVersion: number; categories: unknown };
    expect(result.schemaVersion).toBe(8);
    expect(JSON.stringify(result.categories)).toContain('"in-progress"');
  });

  it("leaves other versions alone", () => {
    expect(migrateScheduleV7ToV8({ schemaVersion: 8 })).toEqual({ schemaVersion: 8 });
  });
});
