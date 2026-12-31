import { describe, expect, it } from "vitest";
import {
  BUILTIN_STATUSES,
  BUILTIN_STATUS_ITEMS,
  type StatusItem,
} from "../core/catalog/statusCatalog";
import { validateStatuses } from "./validateStatuses";

const review: StatusItem = {
  id: "review",
  name: "確認待ち",
  color: {
    light: { bg: "#FFF3C4", border: "#B58900" },
    dark: { bg: "#4a4020", border: "#d9b43a" },
  },
  role: "started",
  description: "作業は終わり、確認を待っている。",
};

describe("built-in statuses", () => {
  // feature: SET-08
  it("validates as a statuses document", () => {
    expect(validateStatuses(BUILTIN_STATUSES).ok).toBe(true);
  });
});

describe("validateStatuses", () => {
  // feature: SET-08
  it("rejects a duplicate id", () => {
    const result = validateStatuses({
      schemaVersion: 2,
      statuses: [BUILTIN_STATUS_ITEMS[0], BUILTIN_STATUS_ITEMS[0]],
    });
    expect(result.ok).toBe(false);
  });

  // feature: SET-08
  it("rejects a color that is not a 6 digit hex value", () => {
    const bad = {
      ...review,
      color: { ...review.color, light: { bg: "yellow", border: "#B58900" } },
    };
    expect(validateStatuses({ schemaVersion: 2, statuses: [bad] }).ok).toBe(false);
  });

  // feature: SET-08
  it("rejects an empty list and a missing description", () => {
    expect(validateStatuses({ schemaVersion: 2, statuses: [] }).ok).toBe(false);
    const noDescription: Record<string, unknown> = { ...review };
    delete noDescription.description;
    expect(
      validateStatuses({ schemaVersion: 2, statuses: [noDescription] }).ok,
    ).toBe(false);
  });

  it("accepts instruction and drops a blank instruction on intake", () => {
    const result = validateStatuses({
      schemaVersion: 2,
      statuses: [{ ...review, instruction: "進捗は 100 にする。" }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.statuses[0].instruction).toBe("進捗は 100 にする。");
    }
    const blank = validateStatuses({
      schemaVersion: 2,
      statuses: [{ ...review, instruction: "   " }],
    });
    expect(blank.ok).toBe(true);
    if (blank.ok) {
      expect(blank.document.statuses[0].instruction).toBeUndefined();
    }
    const empty = validateStatuses({
      schemaVersion: 2,
      statuses: [{ ...review, instruction: "" }],
    });
    expect(empty.ok).toBe(true);
    if (empty.ok) {
      expect(empty.document.statuses[0]).not.toHaveProperty("instruction");
    }
  });
});
