import { describe, expect, it } from "vitest";
import {
  safeScheduleJsonFilename,
  scheduleJsonFilename,
  scheduleParentDirectory,
  suggestedJsonFilename,
} from "./scheduleFileName";

describe("scheduleJsonFilename", () => {
  // feature: FILE-01
  it("returns the last path segment and null when the path is missing", () => {
    expect(scheduleJsonFilename("/tmp/plan.json")).toBe("plan.json");
    expect(scheduleJsonFilename("C:\\plans\\plan.json")).toBe("plan.json");
    expect(scheduleJsonFilename(null)).toBeNull();
    expect(scheduleJsonFilename("")).toBeNull();
  });
});

describe("safeScheduleJsonFilename", () => {
  // feature: FILE-07
  it("falls back when the name is empty or still contains a separator", () => {
    expect(safeScheduleJsonFilename("/tmp/plan.json")).toBe("plan.json");
    expect(safeScheduleJsonFilename(null)).toBe("schedule.json");
    expect(safeScheduleJsonFilename("/")).toBe("schedule.json");
  });
});

describe("scheduleParentDirectory", () => {
  // feature: SYNC-03
  it("returns the parent and skips a bare filename", () => {
    expect(scheduleParentDirectory("/tmp/plan.json")).toBe("/tmp");
    expect(scheduleParentDirectory("C:\\plans\\plan.json")).toBe("C:\\plans");
    expect(scheduleParentDirectory("plan.json")).toBeNull();
    expect(scheduleParentDirectory("/plan.json")).toBeNull();
  });
});

describe("suggestedJsonFilename", () => {
  // feature: FILE-03
  it("uses the export filename from the title", () => {
    expect(suggestedJsonFilename("計画")).toBe("計画.json");
  });
});
