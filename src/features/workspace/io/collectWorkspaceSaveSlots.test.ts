import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: vi.fn(() => false),
  invoke: vi.fn(),
}));

import { invoke, isTauri } from "@tauri-apps/api/core";
import { collectWorkspaceSaveSlots } from "./collectWorkspaceSaveSlots";
import type { WorkspaceWindowBinding } from "../../../core/catalog/workspaceTypes";

function binding(
  partial: Partial<WorkspaceWindowBinding>,
): WorkspaceWindowBinding {
  return {
    workspacePath: "/proj/client/workspace.json",
    document: { schemaVersion: 1, schedule: "plan.json" },
    resolved: {
      schedulePath: "/proj/client/plan.json",
      membersPath: null,
      calendarPath: null,
      statusesPath: null,
      colorsPath: null,
      fieldExtensionPaths: [],
      editableFieldExtensionPath: null,
    },
    members: { kind: "unset" },
    calendar: { kind: "unset" },
    statuses: { kind: "unset" },
    colors: { kind: "unset" },
    fieldExtensions: { kind: "unset" },
    editableFieldExtension: { kind: "unset" },
    ...partial,
  };
}

describe("collectWorkspaceSaveSlots", () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    vi.mocked(isTauri).mockReturnValue(false);
  });

  // feature: FILE-12
  it("returns omit slots in the browser without a workspace binding", async () => {
    const slots = await collectWorkspaceSaveSlots({
      workspaceBinding: null,
      selectedMemberCatalogId: "m1",
      selectedStatusCatalogId: null,
      selectedColorCatalogId: null,
      selectedCalendarCatalogId: "cal1",
      selectedFieldExtensionIds: ["ext1"],
    });
    expect(slots.members).toEqual({ kind: "omit" });
    expect(slots.statuses).toEqual({ kind: "omit" });
    expect(slots.calendar).toEqual({ kind: "omit" });
    expect(slots.colors).toEqual({ kind: "omit" });
    expect(slots.fieldExtensions).toEqual([]);
    expect(slots.editableFieldExtension).toEqual({ kind: "omit" });
    expect(invoke).not.toHaveBeenCalled();
  });

  // feature: FILE-12, SET-03
  it("omits the bound workspace calendar when explicitly unbinding", async () => {
    const slots = await collectWorkspaceSaveSlots({
      workspaceBinding: binding({
        resolved: {
          schedulePath: "/proj/client/plan.json",
          membersPath: null,
          statusesPath: null,
          calendarPath: "/proj/client/calendar.json",
          colorsPath: null,
          fieldExtensionPaths: [],
          editableFieldExtensionPath: null,
        },
        calendar: {
          kind: "loaded",
          label: "c",
          document: {
            schemaVersion: 1,
            weekends: ["sat", "sun"],
            nonWorkingDays: [],
            workingDays: [],
          },
        },
      }),
      selectedMemberCatalogId: null,
      selectedStatusCatalogId: null,
      selectedColorCatalogId: null,
      selectedCalendarCatalogId: null,
      selectedFieldExtensionIds: [],
      omitBoundWorkspaceCalendar: true,
    });
    expect(slots.calendar).toEqual({ kind: "omit" });
  });

  // feature: FILE-12
  it("maps a bound window to on-disk catalog paths", async () => {
    const slots = await collectWorkspaceSaveSlots({
      workspaceBinding: binding({
        resolved: {
          schedulePath: "/proj/client/plan.json",
          membersPath: "/proj/client/members.json",
          statusesPath: "/proj/client/statuses.json",
          calendarPath: "/proj/client/calendar.json",
          colorsPath: "/proj/client/colors.json",
          fieldExtensionPaths: ["/proj/client/risk.fields.json"],
          editableFieldExtensionPath: "/proj/client/edit.fields.json",
        },
        members: { kind: "loaded", label: "m", members: [] },
        statuses: { kind: "loaded", label: "s", items: [] },
        calendar: {
          kind: "loaded",
          label: "c",
          document: {
            schemaVersion: 1,
            weekends: ["sat", "sun"],
            nonWorkingDays: [],
            workingDays: [],
          },
        },
        colors: { kind: "loaded", label: "c", items: [] },
        fieldExtensions: {
          kind: "loaded",
          documents: [],
          paths: ["/proj/client/risk.fields.json"],
        },
        editableFieldExtension: {
          kind: "loaded",
          document: {
            schemaVersion: 1,
            id: "edit",
            name: "編集用",
            fields: [],
          },
          path: "/proj/client/edit.fields.json",
          relativePath: "edit.fields.json",
        },
      }),
      selectedMemberCatalogId: null,
      selectedStatusCatalogId: null,
      selectedColorCatalogId: null,
      selectedCalendarCatalogId: null,
      selectedFieldExtensionIds: [],
    });
    expect(slots.members).toEqual({
      kind: "file",
      absolutePath: "/proj/client/members.json",
    });
    expect(slots.fieldExtensions).toEqual([
      { kind: "file", absolutePath: "/proj/client/risk.fields.json" },
    ]);
    expect(slots.editableFieldExtension).toEqual({
      kind: "file",
      absolutePath: "/proj/client/edit.fields.json",
    });
  });

  // feature: FILE-12
  it("marks unreadable catalogs when the binding failed to load", async () => {
    const slots = await collectWorkspaceSaveSlots({
      workspaceBinding: binding({
        members: { kind: "error", message: "missing" },
        fieldExtensions: { kind: "error", message: "broken" },
      }),
      selectedMemberCatalogId: null,
      selectedStatusCatalogId: null,
      selectedColorCatalogId: null,
      selectedCalendarCatalogId: null,
      selectedFieldExtensionIds: [],
    });
    expect(slots.members).toEqual({ kind: "unreadable", role: "members" });
    expect(slots.fieldExtensions).toEqual([
      { kind: "unreadable", role: "fieldExtension" },
    ]);
  });

  // feature: FILE-12
  it("reads app-data catalogs in Tauri without a binding", async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "read_member_catalog") return '{"schemaVersion":1}\n';
      if (cmd === "read_status_catalog") return null;
      if (cmd === "read_calendar_catalog") {
        return JSON.stringify({
          schemaVersion: 1,
          weekends: ["sat", "sun"],
          nonWorkingDays: [],
          workingDays: [],
        });
      }
      if (cmd === "read_color_catalog") return '{"schemaVersion":1}\n';
      if (cmd === "read_field_extension_catalog") {
        return '{"schemaVersion":1,"id":"risk"}\n';
      }
      return null;
    });
    const slots = await collectWorkspaceSaveSlots({
      workspaceBinding: null,
      selectedMemberCatalogId: "mem",
      selectedStatusCatalogId: "stat",
      selectedColorCatalogId: "col",
      selectedCalendarCatalogId: "cal1",
      selectedFieldExtensionIds: ["risk"],
    });
    expect(slots.members).toMatchObject({
      kind: "appData",
      siblingFileName: "members.json",
    });
    expect(slots.statuses).toEqual({ kind: "unreadable", role: "statuses" });
    expect(slots.calendar).toMatchObject({
      kind: "appData",
      siblingFileName: "calendar.json",
    });
    expect(slots.colors).toMatchObject({
      kind: "appData",
      siblingFileName: "colors.json",
    });
    expect(slots.fieldExtensions[0]).toMatchObject({
      kind: "appData",
      siblingFileName: "risk.fields.json",
    });
    expect(invoke).toHaveBeenCalledWith("read_member_catalog", {
      catalogId: "mem",
    });
  });
});