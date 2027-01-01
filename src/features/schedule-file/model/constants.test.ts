import { describe, expect, it } from "vitest";
import {
  EXTERNAL_RELOAD_POLL_MS,
  MISSING_FILE_READ_FAILURES,
  RECOVERY_DEBOUNCE_MS,
  RELOAD_NOTICE_MS,
} from "./constants";

describe("schedule-file timing constants", () => {
  // feature: SYNC-01
  it("keeps the poll, notice, recovery, and missing-file waits", () => {
    expect(EXTERNAL_RELOAD_POLL_MS).toBe(1500);
    expect(RELOAD_NOTICE_MS).toBe(4000);
    expect(RECOVERY_DEBOUNCE_MS).toBe(1000);
    expect(MISSING_FILE_READ_FAILURES).toBe(5);
  });
});
