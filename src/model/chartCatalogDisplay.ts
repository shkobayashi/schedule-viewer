import type { Member } from "./memberTypes";
import { workspaceMembersForDisplay } from "./workspaceLoad";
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