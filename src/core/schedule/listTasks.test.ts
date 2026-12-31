import { describe, expect, it } from "vitest";
import { listTasks } from "./listTasks";
import type { Category, Task } from "./types";

function task(id: string, name: string): Task {
  return {
    id,
    name,
    start: "2026-01-01",
    end: "2026-01-02",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

describe("listTasks", () => {
  // feature: EDIT-02
  it("lists each task with its category and group in document order", () => {
    const categories: Category[] = [
      {
        id: "c1",
        name: "設計",
        groups: [
          {
            id: "g1",
            name: "画面",
            tasks: [task("00000000-0000-4000-8000-000000000001", "一覧")],
          },
        ],
      },
      {
        id: "c2",
        name: "実装",
        groups: [
          {
            id: "g2",
            name: "保存",
            tasks: [
              task("00000000-0000-4000-8000-000000000002", "書き込み"),
              task("00000000-0000-4000-8000-000000000003", "読み込み"),
            ],
          },
        ],
      },
    ];

    expect(listTasks(categories)).toEqual([
      {
        id: "00000000-0000-4000-8000-000000000001",
        name: "一覧",
        category: "設計",
        group: "画面",
      },
      {
        id: "00000000-0000-4000-8000-000000000002",
        name: "書き込み",
        category: "実装",
        group: "保存",
      },
      {
        id: "00000000-0000-4000-8000-000000000003",
        name: "読み込み",
        category: "実装",
        group: "保存",
      },
    ]);
  });
});
