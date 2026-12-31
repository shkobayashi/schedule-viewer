// 責務: 前後関係の候補に出すタスク名と祖先の表示を返す。

import type { TaskRef } from "../../../core/schedule/taskRef";
import type { ScheduleId } from "../../../core/schedule/types";

export function taskRelationLabel(
  tasks: TaskRef[],
  id: ScheduleId,
): { title: string; ancestors: string | null; leaf: string } {
  const found = tasks.find((task) => task.id === id);
  if (!found) {
    const title = `ID ${id}`;
    return { title, ancestors: null, leaf: title };
  }
  return {
    title: `${found.category} / ${found.group} / ${found.name}`,
    ancestors: `${found.category} / ${found.group}`,
    leaf: found.name,
  };
}
