import { describe, expect, it } from "vitest";
import { migrateScheduleV7ToV8, migrateScheduleV8ToV9 } from "./scheduleMigrate";

describe("migrateScheduleV8ToV9", () => {
  // feature: FILE-01, FILE-04
  it("only bumps schemaVersion", () => {
    const raw = { schemaVersion: 8, title: "x", milestoneGroups: [], milestones: [], categories: [] };
    expect(migrateScheduleV8ToV9(raw)).toEqual({ ...raw, schemaVersion: 9 });
    expect(migrateScheduleV8ToV9({ schemaVersion: 9 })).toEqual({ schemaVersion: 9 });
  });
});

describe("migrateScheduleV7ToV8", () => {
  it("raises the version and leaves status values as they are", () => {
    const result = migrateScheduleV7ToV8({
      schemaVersion: 7,
      categories: [{ groups: [{ tasks: [{ status: "in-progress" }] }] }],
    }) as { schemaVersion: number; categories: unknown };
    expect(result.schemaVersion).toBe(8);
    expect(JSON.stringify(result.categories)).toContain('"in-progress"');
  });

  it("leaves other versions alone", () => {
    expect(migrateScheduleV7ToV8({ schemaVersion: 8 })).toEqual({ schemaVersion: 8 });
  });
});
