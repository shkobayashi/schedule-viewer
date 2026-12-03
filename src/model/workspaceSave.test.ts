import { describe, expect, it, vi } from "vitest";
import {
  assessWorkspaceSaveReady,
  planWorkspaceSave,
  workspaceSaveDriveMismatchMessage,
} from "./workspaceSave";

describe("workspaceSave", () => {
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
    expect(planned.workspaceText.indexOf('"schedule"')).toBeLessThan(
      planned.workspaceText.indexOf('"members"') >= 0
        ? planned.workspaceText.indexOf('"members"')
        : Number.POSITIVE_INFINITY,
    );
    expect(planned.workspaceText).not.toContain('"members"');
  });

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
    expect(planned.message).toBe(workspaceSaveDriveMismatchMessage("schedule"));
  });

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