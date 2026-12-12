import { act } from "@testing-library/react";
import { expect } from "vitest";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import { MCP_TOOL_CURRENT_SCHEDULE } from "../model/mcpToolNames";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";
import type { ScheduleDocument, SpeechBubble, Task } from "../model/types";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";

export const CHART_BAR_TASK_A = "e1000001-0000-4000-8000-000000000001";
export const CHART_BAR_TASK_B = "e1000001-0000-4000-8000-000000000002";
export const CHART_BAR_BUBBLE = "a1000001-0000-4000-8000-000000000001";
export const CHART_BAR_CHILD = "a1000002-0000-4000-8000-000000000002";
export const CHART_BAR_CAT_COLLAPSED = "c1000001-0000-4000-8000-000000000001";
export const CHART_BAR_CAT_TOP = "c1000001-0000-4000-8000-000000000002";
export const CHART_BAR_GRP = "d1000001-0000-4000-8000-000000000001";
export const CHART_BAR_GRP_MID = "d1000001-0000-4000-8000-000000000002";
export const CHART_BAR_GRP_TOP = "d1000001-0000-4000-8000-000000000003";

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

function barBubble(overrides: Partial<SpeechBubble> = {}): SpeechBubble {
  return {
    id: CHART_BAR_BUBBLE,
    target: { kind: "bar", id: CHART_BAR_TASK_A },
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -30,
    width: 140,
    text: "バー吹き出し",
    ...overrides,
  };
}

export function scheduleJsonFilteredBarBubble(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "bar-filter",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_BAR_CAT_TOP,
        name: "C",
        groups: [
          {
            id: CHART_BAR_GRP,
            name: "G",
            tasks: [makeTask(CHART_BAR_TASK_A, "設計")],
          },
        ],
      },
    ],
    bubbles: [barBubble()],
  };
  return documentToJsonString(doc);
}

export function scheduleJsonBarBubbleOnCollapsedCategoryTask(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "bar-collapse",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_BAR_CAT_TOP,
        name: "上",
        groups: [
          {
            id: CHART_BAR_GRP_TOP,
            name: "G",
            tasks: [makeTask(CHART_BAR_TASK_A, "A")],
          },
        ],
      },
      {
        id: CHART_BAR_CAT_COLLAPSED,
        name: "畳む",
        groups: [
          {
            id: CHART_BAR_GRP_MID,
            name: "G",
            tasks: [makeTask(CHART_BAR_TASK_B, "B")],
          },
        ],
      },
    ],
    bubbles: [
      barBubble({
        target: { kind: "bar", id: CHART_BAR_TASK_B },
        text: "畳み行",
      }),
    ],
  };
  return documentToJsonString(doc);
}

export function scheduleJsonBarBubbleChain(): string {
  const child: SpeechBubble = {
    id: CHART_BAR_CHILD,
    target: { kind: "bubble", id: CHART_BAR_BUBBLE },
    attach: { side: "top", ratio: 0.5 },
    dx: 4,
    dy: -10,
    width: 100,
    text: "子チャート",
  };
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "bar-chain",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_BAR_CAT_TOP,
        name: "C",
        groups: [
          {
            id: CHART_BAR_GRP,
            name: "G",
            tasks: [makeTask(CHART_BAR_TASK_A, "設計")],
          },
        ],
      },
    ],
    bubbles: [barBubble(), child],
  };
  return documentToJsonString(doc);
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
        id: `chart-bar-bubbles-test-${mcpRequestSerial}`,
        generation: 1,
        tool,
        arguments: args,
      },
    });
    await flushMcpHandler();
  });
}

function lastMcpReplyText(invoke: { mock: { calls: unknown[][] } }): string {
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