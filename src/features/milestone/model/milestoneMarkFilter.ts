// 責務: 帯の印の候補を名前と日付で絞り、表示用の文言を返す。

import type { Milestone } from "../../../model/types";

export function milestoneMarkFilterLabel(milestone: Milestone): string {
  return `${milestone.name}（${milestone.date}）`;
}

export function filterMilestoneMarksByQuery(
  milestones: readonly Milestone[],
  query: string,
): Milestone[] {
  const q = query.trim();
  if (!q) return [...milestones];
  return milestones.filter(
    (milestone) => milestone.name.includes(q) || milestone.date.includes(q),
  );
}
