import { describe, expect, it } from "vitest";
import { shouldReloadWorkspaceBindingOnWindowFocus } from "./workspaceReloadOnWindowFocus";

describe("shouldReloadWorkspaceBindingOnWindowFocus", () => {
  it("does not reload while startup recovery is unsettled", () => {
    expect(
      shouldReloadWorkspaceBindingOnWindowFocus(
        false,
        "/tmp/project/workspace.json",
      ),
    ).toBe(false);
  });

  it("reloads after startup settles when a workspace path is bound", () => {
    expect(
      shouldReloadWorkspaceBindingOnWindowFocus(
        true,
        "/tmp/project/workspace.json",
      ),
    ).toBe(true);
  });

  it("does not reload without a workspace path", () => {
    expect(shouldReloadWorkspaceBindingOnWindowFocus(true, null)).toBe(false);
  });
});