import { describe, expect, it } from "vitest";
import { chartMembersForDisplay } from "./chartCatalogDisplay";
import type { WorkspaceWindowBinding } from "./workspaceTypes";

describe("chartMembersForDisplay", () => {
  it("uses workspace members when bound even if the entry still has a library selection", () => {
    const library = [{ id: "lib-1", name: "Library One" }];
    const binding = {
      workspacePath: "/proj/workspace.json",
      document: { schemaVersion: 1, schedule: "plan.json" },
      resolved: {
        schedulePath: "/proj/plan.json",
        membersPath: "members.json",
        statusesPath: null,
        calendarPath: null,
        colorsPath: null,
        fieldExtensionPaths: [],
        editableFieldExtensionPath: null,
      },
      members: {
        kind: "loaded" as const,
        label: "project-members",
        members: [{ id: "ws-1", name: "Workspace One" }],
      },
      statuses: { kind: "unset" as const },
      calendar: { kind: "unset" as const },
      colors: { kind: "unset" as const },
      fieldExtensions: { kind: "unset" as const },
      editableFieldExtension: { kind: "unset" as const },
    } satisfies WorkspaceWindowBinding;
    const shown = chartMembersForDisplay(binding, library);
    expect(shown).toEqual([{ id: "ws-1", name: "Workspace One" }]);
    expect(shown).not.toBe(library);
  });
});