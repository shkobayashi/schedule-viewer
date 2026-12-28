import { describe, expect, it } from "vitest";
import {
  isWorkspaceRelativePath,
  relativePathBetweenFiles,
  resolveWorkspaceRelativePath,
  workspaceSaveDefaultDirectory,
  workspaceSaveDefaultSuggestedName,
} from "./workspacePath";

describe("workspacePath", () => {
  it("rejects absolute paths", () => {
    expect(isWorkspaceRelativePath("/tmp/a.json")).toBe(false);
    expect(isWorkspaceRelativePath("C:\\proj\\a.json")).toBe(false);
  });

  it("rejects trailing directory separators", () => {
    expect(isWorkspaceRelativePath("plan.json/")).toBe(false);
    expect(isWorkspaceRelativePath("plan.json\\")).toBe(false);
  });

  it("resolves relative paths with parent segments", () => {
    expect(
      resolveWorkspaceRelativePath("/proj/workspace.json", "sched/plan.json"),
    ).toBe("/proj/sched/plan.json");
    expect(
      resolveWorkspaceRelativePath("/proj/ws/workspace.json", "../shared/m.json"),
    ).toBe("/proj/shared/m.json");
  });

  // feature: FILE-12
  it("relativePathBetweenFiles stays in the same folder", () => {
    expect(
      relativePathBetweenFiles(
        "/proj/ws/workspace.json",
        "/proj/ws/members.json",
      ),
    ).toBe("members.json");
  });

  // feature: FILE-12
  it("relativePathBetweenFiles uses parent segments", () => {
    expect(
      relativePathBetweenFiles(
        "/proj/ws/workspace.json",
        "/proj/shared/plan.json",
      ),
    ).toBe("../shared/plan.json");
  });

  // feature: FILE-12
  it("relativePathBetweenFiles returns null across Windows drives", () => {
    expect(
      relativePathBetweenFiles("C:\\ws\\workspace.json", "D:\\plan.json"),
    ).toBeNull();
  });

  // feature: FILE-12
  it("relativePathBetweenFiles returns null across UNC shares", () => {
    expect(
      relativePathBetweenFiles(
        "\\\\server\\a\\ws\\workspace.json",
        "\\\\server\\b\\plan.json",
      ),
    ).toBeNull();
  });

  // feature: FILE-12
  it("relativePathBetweenFiles ignores drive-letter case", () => {
    const rel = relativePathBetweenFiles(
      "c:\\proj\\ws\\workspace.json",
      "C:\\proj\\plan.json",
    );
    expect(rel).toBe("..\\plan.json");
  });

  // feature: FILE-12
  it("relativePathBetweenFiles keeps case on a case-sensitive path", () => {
    const rel = relativePathBetweenFiles(
      "/Data/ws/workspace.json",
      "/data/plan.json",
    );
    expect(rel).toBe("../../data/plan.json");
    expect(
      resolveWorkspaceRelativePath("/Data/ws/workspace.json", rel ?? ""),
    ).toBe("/data/plan.json");
  });

  // feature: FILE-12
  it("relativePathBetweenFiles round-trips through resolveWorkspaceRelativePath", () => {
    const workspace = "/proj/nested/ws/workspace.json";
    const target = "/proj/plan.json";
    const rel = relativePathBetweenFiles(workspace, target);
    expect(rel).not.toBeNull();
    if (!rel) return;
    expect(resolveWorkspaceRelativePath(workspace, rel)).toBe(target);
  });

  // feature: FILE-12
  it("workspaceSaveDefaultSuggestedName falls back when not bound", () => {
    expect(workspaceSaveDefaultSuggestedName(false, null)).toBe("workspace.json");
  });

  // feature: FILE-12
  it("workspaceSaveDefaultSuggestedName reuses the bound workspace file name", () => {
    expect(
      workspaceSaveDefaultSuggestedName(true, "/proj/ws/my-workspace.json"),
    ).toBe("my-workspace.json");
  });

  // feature: FILE-12
  it("workspaceSaveDefaultDirectory prefers the bound workspace parent", () => {
    expect(
      workspaceSaveDefaultDirectory(
        true,
        "/proj/ws/workspace.json",
        "/elsewhere/plan.json",
      ),
    ).toBe("/proj/ws");
  });

  // feature: FILE-12
  it("workspaceSaveDefaultDirectory uses the open schedule parent when unbound", () => {
    expect(
      workspaceSaveDefaultDirectory(false, null, "/proj/plan.json"),
    ).toBe("/proj");
  });
});
