import type { CalendarDocument } from "./calendarTypes";
import type { Member } from "./memberTypes";
import {
  workspaceCalendarForDisplay,
  workspaceMembersForDisplay,
} from "./workspaceLoad";
import type { WorkspaceWindowBinding } from "./workspaceTypes";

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

/** Calendar painted on the chart: workspace file wins over the window entry's library id. */
export function chartCalendarForDisplay(
  workspaceBinding: WorkspaceWindowBinding | null,
  libraryCalendar: CalendarDocument | null,
): CalendarDocument | null {
  if (workspaceBinding) {
    const fromWorkspace = workspaceCalendarForDisplay(workspaceBinding.calendar);
    if (fromWorkspace != null) {
      return fromWorkspace;
    }
  }
  return libraryCalendar;
}