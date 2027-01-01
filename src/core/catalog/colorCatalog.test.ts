import { describe, expect, it } from "vitest";
import { rowFillForColorId, type ColorItem } from "./colorCatalog";

const colors: ColorItem[] = [
  {
    id: "focus",
    name: "注力",
    description: "x",
    color: {
      light: { bg: "#FEF3C7" },
      dark: { bg: "#78350F" },
    },
  },
];

describe("rowFillForColorId", () => {
  // feature: VIEW-14
  it("returns the dark fill for a known id", () => {
    expect(rowFillForColorId(colors, "focus", "dark")).toBe("#78350F");
  });
});
