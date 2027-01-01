// 責務: マイルストンの検証、追加、編集、削除、超過判定、グループ生成を扱う。

import { isIsoDateString } from "../../../shared/date/dates";
import { forEachTask, mapTasks } from "../../task-edit/model/tasks";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  ScheduleId,
} from "../../../core/schedule/types";

export const DEFAULT_MILESTONE_GROUP_NAME = "マイルストン";

export function validateNewMilestone(input: {
  name: string;
  date: string;
}): string | null {
  if (!input.name.trim()) return "名前を入力してください";
  if (!isIsoDateString(input.date)) return "日付を入力してください";
  return null;
}

export function appendMilestone(
  milestones: Milestone[],
  milestone: Milestone,
): Milestone[] {
  return [...milestones, milestone];
}

export function milestoneLinkedByAnyTask(
  categories: Category[],
  milestoneId: ScheduleId,
): boolean {
  let linked = false;
  forEachTask(categories, (task) => {
    if (task.milestoneId === milestoneId) linked = true;
  });
  return linked;
}

export function removeMilestone(
  categories: Category[],
  milestones: Milestone[],
  milestoneId: ScheduleId,
): { categories: Category[]; milestones: Milestone[] } {
  return {
    categories: mapTasks(categories, (task) =>
      task.milestoneId === milestoneId ? { ...task, milestoneId: null } : task,
    ),
    milestones: milestones.filter((item) => item.id !== milestoneId),
  };
}

export function milestoneFilterAfterDelete(
  current: string,
  deletedId: ScheduleId,
): string {
  return current === deletedId ? "all" : current;
}

/** 対応マイルストンがあり、完了予定日がその日付より後のときだけ超過。 */
export function milestonesExceededBy(
  task: { end: string; milestoneId: ScheduleId | null },
  milestones: Milestone[],
): Milestone[] {
  if (task.milestoneId == null) return [];
  const milestone = milestones.find((item) => item.id === task.milestoneId);
  if (!milestone || task.end <= milestone.date) return [];
  return [milestone];
}

export function applyMilestoneEdit(
  milestones: Milestone[],
  milestoneId: ScheduleId,
  milestoneGroups: MilestoneGroup[],
  patch: {
    name: string;
    date: string;
    confidence: Milestone["confidence"];
    groupId: ScheduleId;
  },
): Milestone[] {
  const validGroupIds = new Set(milestoneGroups.map((group) => group.id));
  return milestones.map((milestone) => {
    if (milestone.id !== milestoneId) return milestone;
    const groupId = validGroupIds.has(patch.groupId)
      ? patch.groupId
      : milestone.groupId;
    return {
      ...milestone,
      name: patch.name.trim() || milestone.name,
      date: patch.date,
      confidence: patch.confidence,
      groupId,
    };
  });
}

export function ensureMilestoneGroupForAdd(
  milestoneGroups: MilestoneGroup[],
  taken: ReadonlySet<ScheduleId>,
  createId: () => ScheduleId,
  preferredGroupId?: ScheduleId | null,
): { milestoneGroups: MilestoneGroup[]; groupId: ScheduleId } {
  if (milestoneGroups.length > 0) {
    const groupId =
      preferredGroupId != null &&
      milestoneGroups.some((group) => group.id === preferredGroupId)
        ? preferredGroupId
        : milestoneGroups[0]!.id;
    return { milestoneGroups, groupId };
  }
  let id = createId();
  while (taken.has(id)) id = createId();
  const group: MilestoneGroup = { id, name: DEFAULT_MILESTONE_GROUP_NAME };
  return { milestoneGroups: [group], groupId: id };
}