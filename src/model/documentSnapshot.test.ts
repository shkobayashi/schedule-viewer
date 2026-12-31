import { describe, expect, it } from "vitest";
import { cloneSnapshot } from "./documentSnapshot";
import type { DocumentSnapshot } from "../core/schedule/documentSnapshot";
import { documentToJson } from "../core/schedule/serialize";
import { snapshotsEqual } from "../core/schedule/history";

const snapshot: DocumentSnapshot = {
  title: "t",
  categories: [],
  milestoneGroups: [],
  milestones: [],
};

describe("documentSnapshot", () => {
  // feature: FILE-02
  it("cloneSnapshot preserves documentToJson equality", () => {
    const cloned = cloneSnapshot(snapshot);
    expect(snapshotsEqual(snapshot, cloned)).toBe(true);
    expect(documentToJson(snapshot)).toEqual(documentToJson(cloned));
  });
});
