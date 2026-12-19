import { describe, expect, it } from "vitest";
import {
  catalogSelectionClearedMessage,
  wasCatalogSelectionCleared,
  wereFieldExtensionSelectionsCleared,
} from "./catalogSelectionCleared";

describe("deleted catalog fallback notice", () => {
  it("detects when the chosen id disappeared from the library", () => {
    expect(wasCatalogSelectionCleared("team", null, ["other"])).toBe(true);
    expect(catalogSelectionClearedMessage("members")).toBe(
      "使っていたメンバー一覧が削除されたため、選択を外しました。",
    );
  });

  it("ignores explicit clear to unselected while the catalog still exists", () => {
    expect(wasCatalogSelectionCleared("team", null, ["team", "other"])).toBe(
      false,
    );
  });

  it("detects removed field-extension checks", () => {
    expect(
      wereFieldExtensionSelectionsCleared(["a", "b"], ["a"], ["a"]),
    ).toBe(true);
  });
});