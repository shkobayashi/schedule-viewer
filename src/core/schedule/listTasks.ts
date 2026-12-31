import { forEachTask } from "./taskTraversal";
import type { TaskRef } from "./taskRef";
import type { Category } from "./types";

export function listTasks(categories: Category[]): TaskRef[] {
  const tasks: TaskRef[] = [];
  forEachTask(categories, (task, place) => {
    tasks.push({
      id: task.id,
      name: task.name,
      category: place.category,
      group: place.group,
    });
  });
  return tasks;
}
