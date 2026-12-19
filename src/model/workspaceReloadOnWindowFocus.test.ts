import { describe, expect, it } from "vitest";
import {
  shouldFlushDeferredWorkspaceFocusReload,
  shouldReloadWorkspaceBindingOnWindowFocus,
  workspaceFocusReloadOnFocus,
} from "./workspaceReloadOnWindowFocus";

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

describe("workspaceFocusReloadOnFocus", () => {
  const workspace = "/tmp/project/workspace.json";

  it("defers reload when startup is unsettled", () => {
    expect(
      workspaceFocusReloadOnFocus({
        startupSettled: false,
        workspacePath: workspace,
      }),
    ).toEqual({ pendingDeferred: true, reloadNow: false });
  });

  it("defers reload when startup is unsettled even without a workspace path yet", () => {
    expect(
      workspaceFocusReloadOnFocus({
        startupSettled: false,
        workspacePath: null,
      }),
    ).toEqual({ pendingDeferred: true, reloadNow: false });
  });

  it("reloads immediately when startup is settled", () => {
    expect(
      workspaceFocusReloadOnFocus({
        startupSettled: true,
        workspacePath: workspace,
      }),
    ).toEqual({ pendingDeferred: false, reloadNow: true });
  });
});

describe("shouldFlushDeferredWorkspaceFocusReload", () => {
  it("flushes once when a focus was deferred", () => {
    expect(
      shouldFlushDeferredWorkspaceFocusReload(
        true,
        "/tmp/project/workspace.json",
      ),
    ).toBe(true);
  });

  it("does not flush without a deferred focus", () => {
    expect(
      shouldFlushDeferredWorkspaceFocusReload(
        false,
        "/tmp/project/workspace.json",
      ),
    ).toBe(false);
  });
});