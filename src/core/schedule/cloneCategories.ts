import type { Category } from "./types";

export function cloneCategories(categories: Category[]): Category[] {
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    groups: category.groups.map((group) => ({
      id: group.id,
      name: group.name,
      tasks: group.tasks.map((task) => ({
        ...task,
        predecessors: [...task.predecessors],
      })),
    })),
  }));
}
