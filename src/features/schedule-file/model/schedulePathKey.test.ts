import { describe, expect, it } from "vitest";
import { schedulePathKey } from "./schedulePathKey";

describe("schedulePathKey", () => {
  // feature: FILE-09
  it("normalizes separators and lowercases only the file name", () => {
    expect(schedulePathKey("C:\\Plans\\Plan.JSON")).toBe("C:/Plans/plan.json");
    expect(schedulePathKey("/tmp/Plan.json")).toBe("/tmp/plan.json");
  });
});
