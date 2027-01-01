// 責務: スケジュール文書の各部を、保存用の JSON 文字列へ直列化する。
import { documentToJsonString, scheduleToJson } from "../../../core/schedule/serialize";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  OutlineRoot,
  ScheduleFieldDef,
  ScheduleLevelDef,
  SpeechBubble,
  TaskConnection,
} from "../../../core/schedule/types";

export function serializeScheduleDocument(
  title: string,
  categories: Category[],
  milestoneGroups: MilestoneGroup[],
  milestones: Milestone[],
  levels?: ScheduleLevelDef[] | null,
  outline?: OutlineRoot | null,
  fields?: ScheduleFieldDef[] | null,
  connections?: TaskConnection[] | null,
  bubbles?: SpeechBubble[] | null,
): string {
  return documentToJsonString(
    scheduleToJson(
      title,
      categories,
      milestoneGroups,
      milestones,
      levels,
      outline,
      fields,
      connections,
      bubbles,
    ),
  );
}
