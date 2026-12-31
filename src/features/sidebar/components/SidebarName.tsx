// 責務: 行の名前、階層の進捗、タスクの TODO 件数を描く。
import { useLayoutEffect, useRef, useState } from "react";
import { taskTodoCountLabel } from "../../../core/schedule/taskTodos";
import type { Task } from "../../../core/schedule/types";

export function HierarchyNameWithRollup({
  label,
  rollupPercent,
}: {
  label: string;
  rollupPercent: number | null;
}) {
  if (rollupPercent == null) {
    return <NameLabel text={label} />;
  }
  return (
    <span className="hierarchy-row-title">
      <NameLabel text={label} />
      <span className="row-rollup-percent">{rollupPercent}%</span>
    </span>
  );
}

export function TaskNameWithTodoCount({
  task,
  overdue,
}: {
  task: Task;
  overdue?: boolean;
}) {
  const count = taskTodoCountLabel(task);
  if (!count) {
    return <NameLabel text={task.name} overdue={overdue} />;
  }
  return (
    <span className="task-row-title">
      <NameLabel text={task.name} overdue={overdue} />
      <span className="task-todo-count">{count}</span>
    </span>
  );
}

export function NameLabel({ text, overdue }: { text: string; overdue?: boolean }) {
  const clipRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);

  useLayoutEffect(() => {
    const clip = clipRef.current;
    const label = textRef.current;
    if (!clip || !label) return;

    const measure = () => {
      setOverflow(label.scrollWidth - clip.clientWidth > 0);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(clip);
    return () => observer.disconnect();
  }, [text]);

  return (
    <span
      ref={clipRef}
      className={`row-label${overdue ? " overdue" : ""}`}
      title={overflow ? text : undefined}
    >
      <span ref={textRef} className="row-label-text">{text}</span>
    </span>
  );
}