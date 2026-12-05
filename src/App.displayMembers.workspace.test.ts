import { describe, expect, it } from "vitest";
import { memberMapFromList } from "./model/assigneeDisplay";
import { workspaceMembersForDisplay } from "./model/workspaceLoad";

describe("workspace member display beats library selection", () => {
  it("uses workspace file members when binding is loaded", () => {
    const bindingMembers = workspaceMembersForDisplay({
      kind: "loaded",
      label: "ws-members",
      members: [{ id: "ws-a", name: "Workspace A" }],
    });
    const libraryMembers = [{ id: "lib-b", name: "Library B" }];
    expect(bindingMembers).not.toBeNull();
    expect(bindingMembers![0]?.id).toBe("ws-a");
    expect(memberMapFromList(libraryMembers).has("lib-b")).toBe(true);
    expect(memberMapFromList(bindingMembers).has("ws-a")).toBe(true);
    expect(memberMapFromList(bindingMembers).has("lib-b")).toBe(false);
  });
});