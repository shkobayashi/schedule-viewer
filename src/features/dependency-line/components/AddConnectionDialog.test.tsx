import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AddConnectionDialog } from "./AddConnectionDialog";
import type { TaskRef } from "../../filter/model/dependencies";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const tasks: TaskRef[] = [
  {
    id: TASK_A,
    name: "起点",
    category: "C",
    group: "G",
  },
  {
    id: TASK_B,
    name: "相手",
    category: "C",
    group: "G",
  },
];

describe("AddConnectionDialog", () => {
  // feature: EDIT-23
  // spec: EDIT-23-DIALOG-PREFILL
  it("focuses the label field and shows the prefilled other task", () => {
    render(
      <AddConnectionDialog
        anchorTaskId={TASK_A}
        anchorTaskName="起点"
        initialOtherTaskId={TASK_B}
        candidates={tasks}
        tasks={tasks}
        onConfirm={vi.fn(() => null)}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("繋がりの言葉")).toHaveFocus();
    expect(screen.getByText("相手")).toBeInTheDocument();
    expect(screen.getByText("選び直す")).toBeInTheDocument();
  });

  // feature: EDIT-23
  // spec: EDIT-23-DIALOG-NO-OTHER
  it("starts without a selected other task when initialOtherTaskId is omitted", () => {
    render(
      <AddConnectionDialog
        anchorTaskId={TASK_A}
        anchorTaskName="起点"
        candidates={tasks.filter((t) => t.id !== TASK_A)}
        tasks={tasks}
        onConfirm={vi.fn(() => null)}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("相手タスク")).toBeInTheDocument();
    expect(screen.queryByText("選び直す")).not.toBeInTheDocument();
  });
});