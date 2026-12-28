import { describe, expect, it, vi } from "vitest";
import {
  assessWorkspaceSaveReady,
  fixedSiblingCatalogNames,
  planWorkspaceSave,
  siblingAbsolutePathForWorkspace,
  workspaceSaveDriveMismatchMessage,
  workspaceSaveFieldSiblingName,
} from "./workspaceSave";

describe("workspaceSave", () => {
  // feature: FILE-12
  it("omits unset catalogs and keeps schema key order", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: { kind: "omit" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.workspaceText).not.toContain('"members"');
  });

  // feature: FILE-12
  it("writes workspace JSON keys in schema order", async () => {
    const fieldFile = workspaceSaveFieldSiblingName("demo");
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: {
        kind: "appData",
        contents: '{"schemaVersion":1}\n',
        siblingFileName: "members.json",
      },
      statuses: {
        kind: "appData",
        contents: '{"schemaVersion":1}\n',
        siblingFileName: "statuses.json",
      },
      calendar: {
        kind: "appData",
        contents: '{"schemaVersion":1}\n',
        siblingFileName: "calendar.json",
      },
      colors: {
        kind: "appData",
        contents: '{"schemaVersion":1}\n',
        siblingFileName: "colors.json",
      },
      fieldExtensions: [
        {
          kind: "appData",
          contents: '{"schemaVersion":1}\n',
          siblingFileName: fieldFile,
        },
      ],
      editableFieldExtension: {
        kind: "file",
        absolutePath: `/proj/shared/${fieldFile}`,
      },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.workspaceText).toBe(
      [
        "{",
        '  "schemaVersion": 1,',
        '  "schedule": "../plan.json",',
        '  "members": "members.json",',
        '  "statuses": "statuses.json",',
        '  "calendar": "calendar.json",',
        '  "colors": "colors.json",',
        `  "fieldExtensions": [`,
        `    "${fieldFile}"`,
        "  ],",
        `  "editableFieldExtension": "../shared/${fieldFile}"`,
        "}",
        "",
      ].join("\n"),
    );
  });

  // feature: FILE-12
  it("copies app-data catalogs to fixed sibling names", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: {
        kind: "appData",
        contents: "{}\n",
        siblingFileName: "members.json",
      },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.workspaceText).toContain('"members": "members.json"');
    expect(planned.copies).toHaveLength(1);
    expect(planned.copies[0]?.absolutePath).toMatch(/members\.json$/);
  });

  // feature: FILE-12
  it("copies only the selected calendar body from app data", async () => {
    const selectedBody =
      '{"schemaVersion":1,"weekends":["sat","sun"],"nonWorkingDays":[{"date":"2026-01-01","name":"元日"}],"workingDays":[]}\n';
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: { kind: "omit" },
      statuses: { kind: "omit" },
      calendar: {
        kind: "appData",
        contents: selectedBody,
        siblingFileName: "calendar.json",
      },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.workspaceText).toContain('"calendar": "calendar.json"');
    expect(planned.copies).toHaveLength(1);
    expect(planned.copies[0]?.contents).toBe(selectedBody);
    expect(planned.copies[0]?.absolutePath).toMatch(/calendar\.json$/);
  });

  // feature: FILE-12
  it("points at files the bound window already uses and does not copy", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: { kind: "file", absolutePath: "/proj/shared/members.json" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.copies).toHaveLength(0);
    expect(planned.workspaceText).toContain("..");
  });

  // feature: FILE-12
  it("refuses a sample schedule before any file list is built", () => {
    const ready = assessWorkspaceSaveReady({
      filePath: null,
      isDirty: false,
      statusTag: "sample",
      catalogDraftOpen: false,
    });
    expect(ready.ok).toBe(false);
    if (ready.ok) return;
    expect(ready.message).toBe(
      "スケジュールがまだファイルに保存されていないため、設定ファイルを保存できません。先にスケジュールを保存してください。",
    );
  });

  // feature: FILE-12
  it("refuses a dirty schedule before any file list is built", () => {
    const ready = assessWorkspaceSaveReady({
      filePath: "/proj/p.json",
      isDirty: true,
      statusTag: "saved",
      catalogDraftOpen: false,
    });
    expect(ready.ok).toBe(false);
    if (ready.ok) return;
    expect(ready.message).toBe(
      "未保存の変更があります。先にスケジュールを保存してから、設定ファイルを保存してください。",
    );
  });

  // feature: FILE-12
  it("refuses a catalog draft before any file list is built", () => {
    const ready = assessWorkspaceSaveReady({
      filePath: "/proj/p.json",
      isDirty: false,
      statusTag: "saved",
      catalogDraftOpen: true,
    });
    expect(ready.ok).toBe(false);
    if (ready.ok) return;
    expect(ready.message).toBe(
      "一覧の編集を終えてから、設定ファイルを保存してください。",
    );
  });

  // feature: FILE-12
  it("names catalog roles on drive mismatch", () => {
    expect(workspaceSaveDriveMismatchMessage("members")).toBe(
      "メンバーのファイルと設定ファイルが別のドライブにあるため、相対パスで書けません。",
    );
  });

  // feature: FILE-12
  it("lists fixed sibling catalog file names", () => {
    expect(fixedSiblingCatalogNames()).toEqual([
      "members.json",
      "statuses.json",
      "calendar.json",
      "colors.json",
    ]);
  });

  // feature: FILE-12
  it("siblingAbsolutePathForWorkspace places copies beside the workspace file", () => {
    expect(
      siblingAbsolutePathForWorkspace("/proj/ws/workspace.json", "members.json"),
    ).toBe("/proj/ws/members.json");
  });

  // feature: FILE-12
  it("refuses an unreadable catalog before planning copies", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: { kind: "unreadable", role: "members" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "メンバーのファイルを読めないため、設定ファイルは保存していません。",
    );
  });

  // feature: FILE-12
  it("refuses a members file on another drive", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "C:\\ws\\workspace.json",
      scheduleAbsolutePath: "C:\\plan.json",
      members: { kind: "file", absolutePath: "D:\\members.json" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      workspaceSaveDriveMismatchMessage("members"),
    );
  });

  // feature: FILE-12
  it("refuses a different drive and names the role", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "D:\\ws\\workspace.json",
      scheduleAbsolutePath: "C:\\plan.json",
      members: { kind: "omit" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "スケジュールと設定ファイルが別のドライブにあるため、相対パスで書けません。",
    );
  });

  // feature: FILE-12
  it("refuses a schedule target", async () => {
    const read = vi.fn(async (path: string) => {
      if (path.endsWith("workspace.json")) {
        return '{"schemaVersion":3,"categories":[]}\n';
      }
      return null;
    });
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: { kind: "omit" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: read,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "選んだファイルはスケジュールのファイルなので、上書きしません。",
    );
  });

  // feature: FILE-12
  it("refuses a sibling whose bytes differ and names the file", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: {
        kind: "appData",
        contents: "{}\n",
        siblingFileName: "members.json",
      },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async (path) =>
        path.endsWith("members.json") ? '{"other":true}\n' : null,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "members.json が同じ場所に別の内容で既にあるため、何も保存していません。",
    );
  });

  // feature: FILE-12
  it("reuses a sibling whose bytes match", async () => {
    const body = "{}\n";
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: {
        kind: "appData",
        contents: body,
        siblingFileName: "members.json",
      },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async (path) => (path.endsWith("members.json") ? body : null),
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.copies).toHaveLength(0);
  });

  // feature: FILE-12
  it("refuses when a field-extension copy name matches the workspace file", async () => {
    const fieldFile = workspaceSaveFieldSiblingName("risk");
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: `/proj/ws/${fieldFile}`,
      scheduleAbsolutePath: "/proj/plan.json",
      members: { kind: "omit" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [
        {
          kind: "appData",
          contents: "{}\n",
          siblingFileName: fieldFile,
        },
      ],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "この名前は、隣に書き出す一覧のファイル名と同じです。別の名前にしてください。",
    );
  });

  // feature: FILE-12
  it("refuses when a catalog copy targets the open schedule path", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/ws/members.json",
      members: {
        kind: "appData",
        contents: "{}\n",
        siblingFileName: "members.json",
      },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "選んだファイルはスケジュールのファイルなので、上書きしません。",
    );
  });

  // feature: FILE-12
  it("refuses when the workspace target cannot be read", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: { kind: "omit" },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async (path) => {
        if (path.endsWith("workspace.json")) {
          throw new Error("EIO");
        }
        return null;
      },
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "選んだファイルは設定ファイルではないので、上書きしません。",
    );
  });

  // feature: FILE-12
  it("refuses when a sibling cannot be read", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/workspace.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: {
        kind: "appData",
        contents: "{}\n",
        siblingFileName: "members.json",
      },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async (path) => {
        if (path.endsWith("members.json")) {
          throw new Error("EIO");
        }
        return null;
      },
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "members.json が同じ場所に別の内容で既にあるため、何も保存していません。",
    );
  });

  // feature: FILE-12
  it("refuses when the workspace name collides with a sibling copy", async () => {
    const planned = await planWorkspaceSave({
      workspaceAbsolutePath: "/proj/ws/members.json",
      scheduleAbsolutePath: "/proj/plan.json",
      members: {
        kind: "appData",
        contents: "{}\n",
        siblingFileName: "members.json",
      },
      statuses: { kind: "omit" },
      calendar: { kind: "omit" },
      colors: { kind: "omit" },
      fieldExtensions: [],
      editableFieldExtension: { kind: "omit" },
      readFileText: async () => null,
    });
    expect(planned.ok).toBe(false);
    if (planned.ok) return;
    expect(planned.message).toBe(
      "この名前は、隣に書き出す一覧のファイル名と同じです。別の名前にしてください。",
    );
  });
});