import { describe, expect, it } from "vitest";
import { setMcpInProgressGeneration } from "../../mcp/model/mcpInProgressInvalidation";
import { shouldApplyTimelineDragCommit } from "./timelineDragCommit";

describe("timelineDragCommit", () => {
  // feature: EDIT-03, MCP-01
  it("allows commit when MCP generation is unchanged", () => {
    setMcpInProgressGeneration(2);
    expect(shouldApplyTimelineDragCommit(true, 2)).toBe(true);
  });

  // feature: EDIT-03, MCP-01
  it("rejects commit after MCP generation advanced", () => {
    setMcpInProgressGeneration(2);
    setMcpInProgressGeneration(3);
    expect(shouldApplyTimelineDragCommit(true, 2)).toBe(false);
  });

  // feature: EDIT-03
  it("rejects when caller already cancelled commit", () => {
    setMcpInProgressGeneration(0);
    expect(shouldApplyTimelineDragCommit(false, 0)).toBe(false);
  });
});
