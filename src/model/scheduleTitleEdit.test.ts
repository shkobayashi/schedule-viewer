import { describe, expect, it } from "vitest";
import { resolveScheduleTitleCommit } from "./scheduleTitleEdit";

describe("resolveScheduleTitleCommit", () => {
  // feature: EDIT-20
  it("treats blank-only input as blank", () => {
    expect(resolveScheduleTitleCommit("計画", "   ")).toEqual({ kind: "blank" });
  });

  // feature: EDIT-20
  it("treats trim-equal title as unchanged", () => {
    expect(resolveScheduleTitleCommit("計画", "  計画  ")).toEqual({
      kind: "unchanged",
    });
  });

  // feature: EDIT-20
  it("keeps internal spaces and reports changed title", () => {
    expect(resolveScheduleTitleCommit("旧", "  新 題  ")).toEqual({
      kind: "changed",
      title: "新 題",
    });
  });
});
