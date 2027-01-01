import { describe, expect, it } from "vitest";
import { MAX_SCHEDULE_BYTES } from "./scheduleFileLimits";

describe("MAX_SCHEDULE_BYTES", () => {
  // feature: FILE-01
  it("is 10 MiB", () => {
    expect(MAX_SCHEDULE_BYTES).toBe(10 * 1024 * 1024);
  });
});
