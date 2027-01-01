import { describe, expect, it } from "vitest";
import {
  WORKSPACE_DESKTOP_ONLY_DIALOG_TITLE,
  WORKSPACE_DESKTOP_ONLY_MESSAGE,
  WORKSPACE_STARTUP_FAILED_MESSAGE,
  workspaceBindingSummary,
  workspaceCalendarError,
  workspaceCalendarForDisplay,
  workspaceColorsCatalogLabel,
  workspaceColorsError,
  workspaceColorsForDisplay,
  workspaceEditableFieldExtensionError,
  workspaceFieldExtensionsError,
  workspaceFieldExtensionsForDisplay,
  workspaceMemberCatalogLabel,
  workspaceMemberError,
  workspaceMembersForDisplay,
  workspaceMergedFieldExtensionsForDisplay,
  workspacePinnedFieldExtensionPluginIds,
  workspaceStatusesCatalogLabel,
  workspaceStatusesError,
  workspaceStatusesForDisplay,
} from "./workspaceBindingDisplay";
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

const pinnedDoc = {
  schemaVersion: 1 as const,
  id: "risk",
  name: "リスク",
  fields: [{ id: "score", name: "点数", type: "number" as const }],
};
const editableDoc = {
  schemaVersion: 1 as const,
  id: "custom",
  name: "編集用",
  fields: [{ id: "note", name: "メモ", type: "text" as const }],
};

describe("workspaceBindingSummary", () => {
  // feature: FILE-10
  it("shows 未選択 when members path is omitted", () => {
    const summary = workspaceBindingSummary(binding({}));
    expect(summary.membersLabel).toBe("未選択");
    expect(summary.calendarLabel).toBe("未設定（土日を塗る）");
    expect(summary.statusesLabel).toBe("組み込みの三件");
  });

  // feature: FILE-10
  it("uses loaded labels, resolved paths, and sidecar names", () => {
    const loaded = workspaceBindingSummary(
      binding({
        resolved: {
          schedulePath: "/proj/client/plan.json",
          membersPath: "/proj/client/members.json",
          calendarPath: "/proj/client/calendar.json",
          statusesPath: "/proj/client/statuses.json",
          colorsPath: "/proj/client/colors.json",
          fieldExtensionPaths: ["/proj/client/risk.fields.json"],
          editableFieldExtensionPath: "/proj/client/custom.fields.json",
        },
        members: { kind: "loaded", label: "members.json", members: [] },
        calendar: {
          kind: "loaded",
          label: "calendar.json",
          document: {
            schemaVersion: 1,
            weekends: ["sat", "sun"],
            workingDays: [],
            nonWorkingDays: [],
          },
        },
        statuses: { kind: "loaded", label: "statuses.json", items: [] },
        colors: { kind: "loaded", label: "colors.json", items: [] },
        fieldExtensions: {
          kind: "loaded",
          documents: [pinnedDoc],
          paths: ["/proj/client/risk.fields.json"],
        },
        editableFieldExtension: {
          kind: "loaded",
          document: editableDoc,
          path: "/proj/client/custom.fields.json",
          relativePath: "custom.fields.json",
        },
      }),
    );
    expect(loaded.membersLabel).toBe("members.json（client）");
    expect(loaded.fieldExtensionsLabel).toBe("リスク");
    expect(loaded.editableFieldExtensionLabel).toBe("編集用");

    const fallback = workspaceBindingSummary(
      binding({
        document: {
          schemaVersion: 1,
          schedule: "plan.json",
          members: "members.json",
          calendar: "calendar.json",
          statuses: "statuses.json",
          colors: "colors.json",
          fieldExtensions: ["risk.fields.json"],
          editableFieldExtension: "custom.fields.json",
        },
        members: { kind: "loaded", label: "members.json", members: [] },
        calendar: {
          kind: "loaded",
          label: "calendar.json",
          document: {
            schemaVersion: 1,
            weekends: ["sat", "sun"],
            workingDays: [],
            nonWorkingDays: [],
          },
        },
        statuses: { kind: "loaded", label: "statuses.json", items: [] },
        colors: { kind: "loaded", label: "colors.json", items: [] },
      }),
    );
    expect(fallback.membersLabel).toBe("members.json");
    expect(fallback.calendarLabel).toBe("calendar.json");
    expect(fallback.fieldExtensionsLabel).toBe("risk.fields.json");
    expect(fallback.editableFieldExtensionLabel).toBe("custom.fields.json");
  });
});

describe("workspace display helpers", () => {
  // feature: FILE-10
  it("returns loaded values, labels, and errors", () => {
    const member = { id: "m1", name: "山田" };
    const calendar = {
      schemaVersion: 1 as const,
      weekends: ["sat", "sun"] as ["sat", "sun"],
      workingDays: [],
      nonWorkingDays: [],
    };
    const status = {
      id: "todo",
      name: "未着手",
      color: {
        light: { bg: "#fff", border: "#000" },
        dark: { bg: "#000", border: "#fff" },
      },
      role: "not-started" as const,
      description: "",
    };
    const color = {
      id: "c1",
      name: "赤",
      color: { light: { bg: "#f00" }, dark: { bg: "#f00" } },
      description: "",
    };

    expect(
      workspaceMembersForDisplay({
        kind: "loaded",
        label: "members.json",
        members: [member],
      }),
    ).toEqual([member]);
    expect(workspaceMembersForDisplay({ kind: "unset" })).toBeNull();
    expect(
      workspaceMemberCatalogLabel({
        kind: "loaded",
        label: "members.json",
        members: [member],
      }),
    ).toBe("members.json");
    expect(workspaceMemberCatalogLabel({ kind: "unset" })).toBeNull();
    expect(workspaceMemberCatalogLabel({ kind: "error", message: "失敗" })).toBeNull();
    expect(workspaceMemberError({ kind: "error", message: "失敗" })).toBe("失敗");
    expect(workspaceMemberError({ kind: "unset" })).toBeNull();

    expect(
      workspaceCalendarForDisplay({
        kind: "loaded",
        label: "calendar.json",
        document: calendar,
      }),
    ).toEqual(calendar);
    expect(workspaceCalendarForDisplay({ kind: "unset" })).toBeNull();
    expect(workspaceCalendarError({ kind: "error", message: "失敗" })).toBe("失敗");
    expect(workspaceCalendarError({ kind: "unset" })).toBeNull();

    expect(
      workspaceStatusesForDisplay({
        kind: "loaded",
        label: "statuses.json",
        items: [status],
      }),
    ).toEqual([status]);
    expect(workspaceStatusesForDisplay({ kind: "unset" })).toBeNull();
    expect(
      workspaceStatusesCatalogLabel({
        kind: "loaded",
        label: "statuses.json",
        items: [status],
      }),
    ).toBe("statuses.json");
    expect(workspaceStatusesCatalogLabel({ kind: "unset" })).toBeNull();
    expect(
      workspaceStatusesCatalogLabel({ kind: "error", message: "失敗" }),
    ).toBeNull();
    expect(workspaceStatusesError({ kind: "error", message: "失敗" })).toBe("失敗");
    expect(workspaceStatusesError({ kind: "unset" })).toBeNull();

    expect(
      workspaceColorsForDisplay({
        kind: "loaded",
        label: "colors.json",
        items: [color],
      }),
    ).toEqual([color]);
    expect(workspaceColorsForDisplay({ kind: "unset" })).toBeNull();
    expect(
      workspaceColorsCatalogLabel({
        kind: "loaded",
        label: "colors.json",
        items: [color],
      }),
    ).toBe("colors.json");
    expect(workspaceColorsCatalogLabel({ kind: "unset" })).toBeNull();
    expect(workspaceColorsCatalogLabel({ kind: "error", message: "失敗" })).toBeNull();
    expect(workspaceColorsError({ kind: "error", message: "失敗" })).toBe("失敗");
    expect(workspaceColorsError({ kind: "unset" })).toBeNull();

    expect(
      workspaceFieldExtensionsForDisplay({
        kind: "loaded",
        documents: [pinnedDoc],
        paths: ["/proj/client/risk.fields.json"],
      }),
    ).toEqual([pinnedDoc]);
    expect(workspaceFieldExtensionsForDisplay({ kind: "unset" })).toBeNull();
    expect(workspaceFieldExtensionsError({ kind: "error", message: "失敗" })).toBe(
      "失敗",
    );
    expect(workspaceFieldExtensionsError({ kind: "unset" })).toBeNull();
    expect(
      workspaceEditableFieldExtensionError({ kind: "error", message: "失敗" }),
    ).toBe("失敗");
    expect(workspaceEditableFieldExtensionError({ kind: "unset" })).toBeNull();
    expect(
      workspacePinnedFieldExtensionPluginIds({
        kind: "loaded",
        documents: [pinnedDoc],
        paths: ["/proj/client/risk.fields.json"],
      }),
    ).toEqual(["risk"]);
    expect(workspacePinnedFieldExtensionPluginIds({ kind: "unset" })).toEqual([]);
    expect(WORKSPACE_STARTUP_FAILED_MESSAGE).toContain("設定ファイル");
    expect(WORKSPACE_DESKTOP_ONLY_DIALOG_TITLE).toBe("設定ファイルは開けません");
    expect(WORKSPACE_DESKTOP_ONLY_MESSAGE).toContain("デスクトップ版");
  });
});

describe("workspaceMergedFieldExtensionsForDisplay", () => {
  // feature: FILE-10
  it("returns pinned only when editable is unset", () => {
    const merged = workspaceMergedFieldExtensionsForDisplay(
      {
        kind: "loaded",
        documents: [pinnedDoc],
        paths: ["/proj/client/risk.fields.json"],
      },
      { kind: "unset" },
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe("risk");
  });

  // feature: FILE-10
  it("appends editable after pinned when loaded", () => {
    const merged = workspaceMergedFieldExtensionsForDisplay(
      {
        kind: "loaded",
        documents: [pinnedDoc],
        paths: ["/proj/client/risk.fields.json"],
      },
      {
        kind: "loaded",
        document: editableDoc,
        path: "/proj/client/custom.fields.json",
        relativePath: "custom.fields.json",
      },
    );
    expect(merged.map((d) => d.id)).toEqual(["risk", "custom"]);
  });

  // feature: FILE-10
  it("keeps pinned when editable failed to load", () => {
    const merged = workspaceMergedFieldExtensionsForDisplay(
      {
        kind: "loaded",
        documents: [pinnedDoc],
        paths: ["/proj/client/risk.fields.json"],
      },
      { kind: "error", message: "読み込めません" },
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe("risk");
  });
});
