import { describe, expect, it } from "vitest";
import {
  chartCalendarForDisplay,
  chartMembersForDisplay,
} from "./chartCatalogDisplay";
import type { CalendarDocument } from "../../../core/catalog/calendarTypes";
import type { WorkspaceWindowBinding } from "../../../core/catalog/workspaceTypes";

const workspaceCalendarDoc: CalendarDocument = {
  schemaVersion: 1,
  weekends: ["sat", "sun"],
  nonWorkingDays: [{ date: "2026-05-01", name: "WS holiday" }],
  workingDays: [],
};
const libraryCalendarDoc: CalendarDocument = {
  schemaVersion: 1,
  weekends: ["sat", "sun"],
  nonWorkingDays: [{ date: "2026-01-01", name: "Library holiday" }],
  workingDays: [],
};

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

describe("chartCalendarForDisplay", () => {
  // feature: SET-03, FILE-10
  it("uses workspace calendar when bound even if the entry still has a library selection", () => {
    const binding = {
      workspacePath: "/proj/workspace.json",
      document: { schemaVersion: 1, schedule: "plan.json", calendar: "cal.json" },
      resolved: {
        schedulePath: "/proj/plan.json",
        membersPath: null,
        statusesPath: null,
        calendarPath: "cal.json",
        colorsPath: null,
        fieldExtensionPaths: [],
        editableFieldExtensionPath: null,
      },
      members: { kind: "unset" as const },
      statuses: { kind: "unset" as const },
      calendar: {
        kind: "loaded" as const,
        label: "project-cal",
        document: workspaceCalendarDoc,
      },
      colors: { kind: "unset" as const },
      fieldExtensions: { kind: "unset" as const },
      editableFieldExtension: { kind: "unset" as const },
    } satisfies WorkspaceWindowBinding;
    const painted = chartCalendarForDisplay(binding, libraryCalendarDoc);
    expect(painted?.nonWorkingDays[0]?.name).toBe("WS holiday");
    expect(painted).not.toBe(libraryCalendarDoc);
  });

  // feature: SET-03, FILE-10
  it("paints weekends only when the workspace calendar is unset, not the library", () => {
    const binding = {
      workspacePath: "/proj/workspace.json",
      document: { schemaVersion: 1, schedule: "plan.json" },
      resolved: {
        schedulePath: "/proj/plan.json",
        membersPath: null,
        statusesPath: null,
        calendarPath: null,
        colorsPath: null,
        fieldExtensionPaths: [],
        editableFieldExtensionPath: null,
      },
      members: { kind: "unset" as const },
      statuses: { kind: "unset" as const },
      calendar: { kind: "unset" as const },
      colors: { kind: "unset" as const },
      fieldExtensions: { kind: "unset" as const },
      editableFieldExtension: { kind: "unset" as const },
    } satisfies WorkspaceWindowBinding;
    expect(chartCalendarForDisplay(binding, libraryCalendarDoc)).toBeNull();
  });

  // feature: SET-03, FILE-10
  it("paints weekends only when the workspace calendar failed to load", () => {
    const binding = {
      workspacePath: "/proj/workspace.json",
      document: {
        schemaVersion: 1,
        schedule: "plan.json",
        calendar: "missing.json",
      },
      resolved: {
        schedulePath: "/proj/plan.json",
        membersPath: null,
        statusesPath: null,
        calendarPath: "/proj/missing.json",
        colorsPath: null,
        fieldExtensionPaths: [],
        editableFieldExtensionPath: null,
      },
      members: { kind: "unset" as const },
      statuses: { kind: "unset" as const },
      calendar: { kind: "error" as const, message: "missing" },
      colors: { kind: "unset" as const },
      fieldExtensions: { kind: "unset" as const },
      editableFieldExtension: { kind: "unset" as const },
    } satisfies WorkspaceWindowBinding;
    expect(chartCalendarForDisplay(binding, libraryCalendarDoc)).toBeNull();
  });
});