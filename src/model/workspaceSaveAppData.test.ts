import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

import { invoke } from "@tauri-apps/api/core";
import {
  pickWorkspaceSavePathViaTauri,
  saveWorkspaceAtPathViaTauri,
} from "./workspaceSaveAppData";

describe("workspaceSaveAppData", () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  // feature: FILE-12
  it("forwards the save dialog arguments to Tauri", async () => {
    vi.mocked(invoke).mockResolvedValue("/proj/ws/workspace.json");
    await expect(
      pickWorkspaceSavePathViaTauri({
        suggestedName: "client.json",
        directory: "/proj",
      }),
    ).resolves.toBe("/proj/ws/workspace.json");
    expect(invoke).toHaveBeenCalledWith("pick_workspace_save_path", {
      suggestedName: "client.json",
      directory: "/proj",
    });
  });

  // feature: FILE-12
  it("writes the workspace document and catalog copies through Tauri", async () => {
    vi.mocked(invoke).mockResolvedValue(undefined);
    await saveWorkspaceAtPathViaTauri({
      workspacePath: "/proj/ws/workspace.json",
      workspaceText: '{"schemaVersion":1,"schedule":"../plan.json"}\n',
      schedulePath: "/proj/plan.json",
      copies: [{ path: "/proj/ws/members.json", contents: "{}\n" }],
      wasBound: true,
    });
    expect(invoke).toHaveBeenCalledWith("save_workspace_at_path", {
      workspacePath: "/proj/ws/workspace.json",
      workspaceText: '{"schemaVersion":1,"schedule":"../plan.json"}\n',
      schedulePath: "/proj/plan.json",
      copies: [{ path: "/proj/ws/members.json", contents: "{}\n" }],
      wasBound: true,
    });
  });
});