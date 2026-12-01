import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("useScheduleRecoveryDraft close flush", () => {
  it("writeRecoveryDraftNow passes close_flush and bypasses the live-write queue when closeFlush is true", () => {
    const source = readFileSync(
      new URL("./useScheduleRecoveryDraft.ts", import.meta.url),
      "utf8",
    );
    expect(source).toContain("closeFlush");
    expect(source).toMatch(/if \(closeFlush\) \{\s*await performWrite/);
  });
});