// 責務: マイルストン吹き出しのアプリ試験用に、マウントと操作の補助を置く。

import { act } from "@testing-library/react";
import { expect } from "vitest";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../../../core/schedule/serialize";
import { MCP_TOOL_CURRENT_SCHEDULE } from "../../mcp/model/mcpToolNames";
import type { McpScreenRequest } from "../../mcp/model/mcpScreenBridgeSnap";
import type {
  ScheduleDocument,
  SpeechBubble,
  Task,
} from "../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";

export const CHART_MS_GROUP = "c2000001-0000-4000-8000-000000000001";
export const CHART_MS_ID = "f2000001-0000-4000-8000-000000000001";
export const CHART_MS_BUBBLE = "a2000001-0000-4000-8000-000000000001";
export const CHART_MS_CHILD = "a2000002-0000-4000-8000-000000000002";
export const CHART_MS_TASK = "e2000001-0000-4000-8000-000000000001";
export const CHART_MS_CAT = "c2000002-0000-4000-8000-000000000002";

export type McpScreenBridgeHarness = {
  mcpScreenRequestHandler: {
    current: null | ((event: { payload: McpScreenRequest }) => void);
  };
  mcpListenDeferred: Array<{ event: string; resolve: (off: () => void) => void }>;
};

let mcpRequestSerial = 0;

function makeTask(id: string, name: string): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

export function msBubble(overrides: Partial<SpeechBubble> = {}): SpeechBubble {
  return {
    id: CHART_MS_BUBBLE,
    target: { kind: "milestone", id: CHART_MS_ID },
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -30,
    width: 140,
    text: "マイルストン吹き出し",
    ...overrides,
  };
}

function baseDoc(overrides: Partial<ScheduleDocument> = {}): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "ms-bubble",
    milestoneGroups: [{ id: CHART_MS_GROUP, name: "帯" }],
    milestones: [
      {
        id: CHART_MS_ID,
        name: "リリース",
        date: "2026-04-01",
        confidence: "committed",
        groupId: CHART_MS_GROUP,
      },
    ],
    categories: [
      {
        id: CHART_MS_CAT,
        name: "C",
        groups: [
          {
            id: "d2000001-0000-4000-8000-000000000001",
            name: "G",
            tasks: [makeTask(CHART_MS_TASK, "設計")],
          },
        ],
      },
    ],
    bubbles: [msBubble()],
    ...overrides,
  };
}

export function scheduleJsonMilestoneBubble(): string {
  return documentToJsonString(baseDoc());
}

export function scheduleJsonMilestoneBubbleChain(): string {
  const child: SpeechBubble = {
    id: CHART_MS_CHILD,
    target: { kind: "bubble", id: CHART_MS_BUBBLE },
    attach: { side: "top", ratio: 0.5 },
    dx: 4,
    dy: -10,
    width: 100,
    text: "子マイルストン",
  };
  return documentToJsonString(baseDoc({ bubbles: [msBubble(), child] }));
}

async function flushMcpHandler() {
  await act(async () => {
    for (let i = 0; i < 80; i += 1) {
      await Promise.resolve();
    }
  });
}

export async function waitForMcpScreenBridgeReady(
  invoke: { mock: { calls: unknown[][] } },
  bridge: McpScreenBridgeHarness,
) {
  const { waitFor } = await import("@testing-library/react");
  await waitFor(
    () => {
      expect(bridge.mcpScreenRequestHandler.current).not.toBeNull();
    },
    { timeout: 8000 },
  );
  while (bridge.mcpListenDeferred.length > 0) {
    const item = bridge.mcpListenDeferred.shift()!;
    item.resolve(() => undefined);
  }
  await waitFor(
    () => {
      expect(
        invoke.mock.calls.some(
          (call) => (call as unknown[])[0] === "mcp_screen_listener_ready",
        ),
      ).toBe(true);
    },
    { timeout: 8000 },
  );
}

export async function runMcpTool(
  bridge: McpScreenBridgeHarness,
  tool: string,
  args: unknown,
) {
  mcpRequestSerial += 1;
  const handler = bridge.mcpScreenRequestHandler.current;
  if (handler == null) throw new Error("mcp screen bridge is not ready");
  await act(async () => {
    handler({
      payload: {
        id: `chart-ms-bubbles-test-${mcpRequestSerial}`,
        generation: 1,
        tool,
        arguments: args,
      },
    });
    await flushMcpHandler();
  });
}

export function lastMcpReplyText(invoke: { mock: { calls: unknown[][] } }): string {
  const calls = invoke.mock.calls.filter(
    (call) => (call as unknown[])[0] === "mcp_reply",
  );
  if (calls.length === 0) throw new Error("mcp_reply missing");
  const last = calls[calls.length - 1] as unknown[];
  const args = last[1] as {
    body: { content: Array<{ type: string; text?: string }> };
  };
  const text = args.body.content.find((item) => item.type === "text")?.text;
  if (text == null) throw new Error("mcp_reply text missing");
  return text;
}

export async function readCurrentScheduleDocument(
  bridge: McpScreenBridgeHarness,
  invoke: { mock: { calls: unknown[][] } },
): Promise<ScheduleDocument> {
  await runMcpTool(bridge, MCP_TOOL_CURRENT_SCHEDULE, {});
  const parsed = parseScheduleText(lastMcpReplyText(invoke));
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.document;
}