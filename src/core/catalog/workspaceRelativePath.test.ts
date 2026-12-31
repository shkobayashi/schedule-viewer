import { describe, expect, it } from "vitest";
import { isWorkspaceRelativePath } from "./workspaceRelativePath";

describe("workspaceRelativePath", () => {
  it("rejects absolute paths", () => {
    expect(isWorkspaceRelativePath("/tmp/a.json")).toBe(false);
    expect(isWorkspaceRelativePath("C:\\proj\\a.json")).toBe(false);
  });

  it("rejects trailing directory separators", () => {
    expect(isWorkspaceRelativePath("plan.json/")).toBe(false);
    expect(isWorkspaceRelativePath("plan.json\\")).toBe(false);
  });
});
