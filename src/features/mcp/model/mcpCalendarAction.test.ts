import { describe, expect, it, vi } from "vitest";
import { catalogSelectionClearedMessage } from "../../catalogs/model/catalogSelectionCleared";
import {
  executeMcpCalendarAction,
  type McpCalendarActionDeps,
  type McpCalendarActionResult,
} from "./mcpCalendarAction";
import type { WorkspaceWindowBinding } from "../../../core/catalog/workspaceTypes";

const workspaceBinding = {
  workspacePath: "/proj/ws.json",
  document: {
    schemaVersion: 1,
    schedule: "plan.json",
    calendar: "calendar.json",
  },
  resolved: {
    schedulePath: "/proj/plan.json",
    membersPath: null,
    statusesPath: null,
    calendarPath: "/proj/calendar.json",
    colorsPath: null,
    fieldExtensionPaths: [],
    editableFieldExtensionPath: null,
  },
  members: { kind: "unset" as const },
  statuses: { kind: "unset" as const },
  calendar: {
    kind: "loaded" as const,
    label: "ws-cal",
    document: {
      schemaVersion: 1,
      weekends: ["sat", "sun"],
      nonWorkingDays: [],
      workingDays: [],
    },
  },
  colors: { kind: "unset" as const },
  fieldExtensions: { kind: "unset" as const },
  editableFieldExtension: { kind: "unset" as const },
} satisfies WorkspaceWindowBinding;

function baseDeps(
  overrides: Partial<McpCalendarActionDeps> = {},
): McpCalendarActionDeps {
  return {
    workspaceBinding: null,
    scheduleFilePath: "/proj/plan.json",
    catalogSelection: {
      selectedMemberCatalogId: null,
      selectedStatusCatalogId: null,
      selectedColorCatalogId: null,
      selectedCalendarCatalogId: "lib-cal",
      selectedFieldExtensionIds: [],
    },
    collectWorkspaceSaveSlots: vi.fn(async (input) => ({
      members: { kind: "omit" as const },
      statuses: { kind: "omit" as const },
      calendar: input.omitBoundWorkspaceCalendar
        ? { kind: "omit" as const }
        : input.workspaceBinding?.calendar.kind === "loaded" &&
            input.workspaceBinding.resolved.calendarPath
          ? {
              kind: "file" as const,
              absolutePath: input.workspaceBinding.resolved.calendarPath,
            }
          : { kind: "omit" as const },
      colors: { kind: "omit" as const },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" as const },
    })),
    selectCatalog: vi.fn(async () => {}),
    importCatalog: vi.fn(async () => {}),
    readDroppedCalendarFile: vi.fn(async () => '{"schemaVersion":1}'),
    readFileText: vi.fn(async () => null),
    saveWorkspace: vi.fn(async () => {}),
    applyWorkspaceFile: vi.fn(
      async (): Promise<McpCalendarActionResult> => ({ ok: true, text: "" }),
    ),
    ...overrides,
  };
}

describe("executeMcpCalendarAction", () => {
  // feature: MCP-01, SET-03
  it("clear deselects without importing or saving workspace", async () => {
    const selectCatalog = vi.fn(async () => {});
    const importCatalog = vi.fn(async () => {});
    const saveWorkspace = vi.fn(async () => {});
    const result = await executeMcpCalendarAction(
      baseDeps({ selectCatalog, importCatalog, saveWorkspace }),
      { kind: "clear" },
    );

    expect(result).toEqual({ ok: true, text: "稼働日の選択を解除しました。" });
    expect(selectCatalog).toHaveBeenCalledWith(null);
    expect(importCatalog).not.toHaveBeenCalled();
    expect(saveWorkspace).not.toHaveBeenCalled();
  });

  // feature: MCP-01, SET-03
  it("refuses clear while bound to a workspace file", async () => {
    const selectCatalog = vi.fn(async () => {});
    const result = await executeMcpCalendarAction(
      baseDeps({ workspaceBinding, selectCatalog }),
      { kind: "clear" },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain("設定ファイルで開いているため");
    expect(selectCatalog).not.toHaveBeenCalled();
  });

  // feature: MCP-01, SET-03
  it("importPath imports into the library on an unbound front window only", async () => {
    const importCatalog = vi.fn(async () => {});
    const result = await executeMcpCalendarAction(
      baseDeps({ importCatalog }),
      { kind: "importPath", path: "/tmp/jp-2026.calendar.json" },
    );
    expect(result.ok).toBe(true);
    expect(importCatalog).toHaveBeenCalledWith(
      "jp-2026",
      '{"schemaVersion":1}',
      true,
    );
  });

  // feature: MCP-01, SET-03
  it("refuses importPath while bound to a workspace file", async () => {
    const importCatalog = vi.fn(async () => {});
    const result = await executeMcpCalendarAction(
      baseDeps({ workspaceBinding, importCatalog }),
      { kind: "importPath", path: "/tmp/jp-2026.calendar.json" },
    );
    expect(result.ok).toBe(false);
    expect(importCatalog).not.toHaveBeenCalled();
  });

  // feature: MCP-01, FILE-12, SET-03
  it("removeBinding omits the calendar key from the workspace file", async () => {
    const saveWorkspace = vi.fn(async () => {});
    const result = await executeMcpCalendarAction(
      baseDeps({
        workspaceBinding,
        saveWorkspace,
        readFileText: async () => null,
      }),
      { kind: "removeBinding" },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.text).toContain("設定ファイルから稼働日の指定を外しました");
    expect(saveWorkspace).toHaveBeenCalledOnce();
    expect(saveWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceText: expect.not.stringContaining('"calendar"'),
      }),
    );
  });

  // feature: MCP-01, SET-03
  it("refuses removeBinding on an unbound window", async () => {
    const result = await executeMcpCalendarAction(baseDeps(), {
      kind: "removeBinding",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain("設定ファイルで開いていないため");
  });
});

describe("catalogSelectionClearedMessage calendars", () => {
  it("matches the settings delete sentence without a weekend suffix", () => {
    expect(catalogSelectionClearedMessage("calendars")).toBe(
      "使っていた稼働日のカレンダーが削除されたため、選択を外しました。",
    );
  });
});