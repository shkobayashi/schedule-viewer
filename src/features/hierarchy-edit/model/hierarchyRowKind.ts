// 責務: 段の位置から行の種類を返す。
import type { HierarchyRowKind } from "../../row/model/visibleRow";

export function hierarchyRowKind(
  levelIndex: number,
  levelCount: number,
): HierarchyRowKind {
  if (levelCount <= 1) return "middle";
  if (levelIndex === 0) return "top";
  if (levelIndex === levelCount - 2) return "taskParent";
  return "middle";
}
