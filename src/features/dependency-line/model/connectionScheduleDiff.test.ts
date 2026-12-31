import { describe, expect, it } from "vitest";
import { appendConnectionScheduleDiff } from "./connectionScheduleDiff";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
} from "../../../core/schedule/types";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function doc(connections?: ScheduleDocument["connections"]): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c",
        name: "C",
        groups: [
          {
            id: "g",
            name: "G",
            tasks: [
              {
                id: A,
                name: "Alpha",
                start: "2026-01-01",
                end: "2026-01-02",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "tentative",
                predecessors: [],
                milestoneId: null,
              },
              {
                id: B,
                name: "Beta",
                start: "2026-01-03",
                end: "2026-01-04",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "tentative",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    connections,
  };
}

describe("appendConnectionScheduleDiff", () => {
  // feature: VIEW-15
  // spec: VIEW-15-DIFF-ADD-LABEL
  it("reports add, label change, and ignores reversed taskIds order", () => {
    const names = new Map([
      [A, "Alpha"],
      [B, "Beta"],
    ]);
    const added: string[] = [];
    appendConnectionScheduleDiff(
      (text) => added.push(text),
      doc([{ taskIds: [A, B], label: "新" }]),
      doc(undefined),
      names,
      names,
      new Set(),
    );
    expect(added).toEqual([
      `追加 繋がり\nAlpha (${A}) / Beta (${B})\nlabel: 新`,
    ]);

    const changed: string[] = [];
    appendConnectionScheduleDiff(
      (text) => changed.push(text),
      doc([{ taskIds: [B, A], label: "新" }]),
      doc([{ taskIds: [A, B], label: "旧" }]),
      names,
      names,
      new Set(),
    );
    expect(changed).toEqual([
      `変更 繋がり\nAlpha (${A}) / Beta (${B})\nlabel: 旧 → 新`,
    ]);
  });
});
