import { describe, expect, it } from "vitest";
import {
  beginMcpWindowCloseUnregisterWait,
  isMcpWindowCloseUnregisterWaitActive,
  MCP_CLOSE_ABORTED_BEFORE_UNREGISTER,
  rejectActiveMcpWindowCloseUnregisterWait,
  resetMcpWindowCloseCoordinationForTest,
} from "./windowCloseCoordination";

describe("rejectActiveMcpWindowCloseUnregisterWait", () => {
  it("rejects a pending MCP unregister wait and clears coordination state", async () => {
    resetMcpWindowCloseCoordinationForTest();
    const wait = beginMcpWindowCloseUnregisterWait();
    rejectActiveMcpWindowCloseUnregisterWait();
    await expect(wait).rejects.toThrow(MCP_CLOSE_ABORTED_BEFORE_UNREGISTER);
    expect(isMcpWindowCloseUnregisterWaitActive()).toBe(false);
  });

  it("is a no-op when no MCP wait is active", () => {
    resetMcpWindowCloseCoordinationForTest();
    expect(() => rejectActiveMcpWindowCloseUnregisterWait()).not.toThrow();
    expect(isMcpWindowCloseUnregisterWaitActive()).toBe(false);
  });
});