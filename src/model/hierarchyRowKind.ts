import type { HierarchyRowKind } from "./types";

export function hierarchyRowKind(
  levelIndex: number,
  levelCount: number,
): HierarchyRowKind {
  if (levelCount <= 1) return "middle";
  if (levelIndex === 0) return "top";
  if (levelIndex === levelCount - 2) return "taskParent";
  return "middle";
}
