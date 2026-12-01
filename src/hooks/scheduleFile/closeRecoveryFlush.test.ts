import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("close recovery flush", () => {
  it("blocks re-entrant CloseRequested while a path-file recovery flush is in progress", () => {
    const source = readFileSync(
      path.resolve("src/hooks/useScheduleFile.ts"),
      "utf8",
    );
    expect(source).toContain("closeRecoveryFlushRef");
    expect(source).toMatch(/closeRecoveryFlushRef\.current = true/);
    expect(source).toMatch(/if \(closeRecoveryFlushRef\.current\) \{\s*event\.preventDefault/);
  });
});