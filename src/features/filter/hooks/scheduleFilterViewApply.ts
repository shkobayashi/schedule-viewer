// 責務: 絞り込み表示の折りたたみ集合へ、階層の折りたたみを残して重ねる。

import { collapsedSetFromIds } from "../model/scheduleFilterPersistence";
import type { ScheduleId } from "../../../core/schedule/types";

export function mergeFilterViewCollapsedSet(
  prev: ReadonlySet<string>,
  collapsedCategoryIds: ScheduleId[],
  collapsedGroupIds: ScheduleId[],
): ReadonlySet<string> {
  const next = collapsedSetFromIds(collapsedCategoryIds, collapsedGroupIds);
  for (const key of prev) {
    if (key.startsWith("hierarchy:")) {
      next.add(key);
    }
  }
  return next;
}
