import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("useMcpActionExecutor runCloseWindow", () => {
  it("routes MCP close through getCurrentWindow().close instead of unregister-first finalizeWindowClose", () => {
    const source = readFileSync(
      new URL("./useMcpActionExecutor.ts", import.meta.url),
      "utf8",
    );
    const closeBlock = source.slice(
      source.indexOf("runCloseWindow:"),
      source.indexOf("runMinimizeWindow:"),
    );
    expect(closeBlock).not.toContain("finalizeWindowClose");
    expect(closeBlock).toContain("getCurrentWindow().close()");
  });
});