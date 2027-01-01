// 責務: チャートに出すメンバーとカレンダーを選ぶ。
import type { CalendarDocument } from "../../../core/catalog/calendarTypes";
import type { Member } from "../../../core/catalog/memberTypes";
import {
  workspaceCalendarForDisplay,
  workspaceMembersForDisplay,
} from "../../workspace/model/workspaceBindingDisplay";
import type { WorkspaceWindowBinding } from "../../../core/catalog/workspaceTypes";

/** Members shown on the chart: workspace file wins over the window entry's library id. */
export function chartMembersForDisplay(
  workspaceBinding: WorkspaceWindowBinding | null,
  libraryMembers: Member[] | null,
): Member[] | null {
  if (workspaceBinding) {
    return workspaceMembersForDisplay(workspaceBinding.members);
  }
  return libraryMembers;
}

/** Calendar painted on the chart: workspace file wins; never fall back to the library while bound. */
export function chartCalendarForDisplay(
  workspaceBinding: WorkspaceWindowBinding | null,
  libraryCalendar: CalendarDocument | null,
): CalendarDocument | null {
  if (workspaceBinding) {
    return workspaceCalendarForDisplay(workspaceBinding.calendar);
  }
  return libraryCalendar;
}