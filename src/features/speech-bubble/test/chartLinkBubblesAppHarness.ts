// 責務: 線の吹き出しのアプリ試験用に、マウントと操作の補助を置く。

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
  TaskConnection,
} from "../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";

export const CHART_LINK_TASK_A = "e1000002-0000-4000-8000-000000000001";
export const CHART_LINK_TASK_B = "e1000002-0000-4000-8000-000000000002";
export const CHART_LINK_TASK_C = "e1000002-0000-4000-8000-000000000003";
export const CHART_LINK_PRED_BUBBLE = "a1000002-0000-4000-8000-000000000001";
export const CHART_LINK_CONN_BUBBLE = "a1000002-0000-4000-8000-000000000002";
export const CHART_LINK_CHILD = "a1000002-0000-4000-8000-000000000003";
export const CHART_LINK_CAT_TOP = "c1000002-0000-4000-8000-000000000001";
export const CHART_LINK_CAT_COLLAPSED = "c1000002-0000-4000-8000-000000000002";
export const CHART_LINK_GRP = "d1000002-0000-4000-8000-000000000001";
export const CHART_LINK_GRP_MID = "d1000002-0000-4000-8000-000000000002";

export type McpScreenBridgeHarness = {
  mcpScreenRequestHandler: {
    current: null | ((event: { payload: McpScreenRequest }) => void);
  };
  mcpListenDeferred: Array<{ event: string; resolve: (off: () => void) => void }>;
};

let mcpRequestSerial = 0;

function makeTask(id: string, name: string, extra?: Partial<Task>): Task {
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
    ...extra,
  };
}

function connectionTarget(a: string, b: string): {
  kind: "connection";
  id: string;
  peer: string;
} {
  return a < b ? { kind: "connection", id: a, peer: b } : { kind: "connection", id: b, peer: a };
}

function predBubble(overrides: Partial<SpeechBubble> = {}): SpeechBubble {
  return {
    id: CHART_LINK_PRED_BUBBLE,
    target: { kind: "predecessor", id: CHART_LINK_TASK_B, peer: CHART_LINK_TASK_A },
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -30,
    width: 140,
    text: "前後線吹き出し",
    ...overrides,
  };
}

function connBubble(overrides: Partial<SpeechBubble> = {}): SpeechBubble {
  return {
    id: CHART_LINK_CONN_BUBBLE,
    target: connectionTarget(CHART_LINK_TASK_A, CHART_LINK_TASK_C),
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -30,
    width: 140,
    text: "繋がり吹き出し",
    ...overrides,
  };
}

function baseConnection(): TaskConnection {
  return {
    label: "関係",
    taskIds: [CHART_LINK_TASK_A, CHART_LINK_TASK_C] as [string, string],
  };
}

function playgroundDoc(overrides: Partial<ScheduleDocument> = {}): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "link-bubbles-playground",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_LINK_CAT_TOP,
        name: "C",
        groups: [
          {
            id: CHART_LINK_GRP,
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計", { end: "2026-04-05" }),
              makeTask(CHART_LINK_TASK_B, "実装", {
                start: "2026-04-06",
                end: "2026-04-12",
                predecessors: [CHART_LINK_TASK_A],
              }),
              makeTask(CHART_LINK_TASK_C, "検証", {
                start: "2026-04-02",
                end: "2026-04-04",
              }),
            ],
          },
        ],
      },
    ],
    connections: [baseConnection()],
    bubbles: [predBubble(), connBubble()],
    ...overrides,
  };
}

/** 前後線と繋がり線の吹き出しが両方ある playground 用 JSON。 */
export function scheduleJsonPlaygroundLinkBubbles(): string {
  return documentToJsonString(playgroundDoc());
}

export function scheduleJsonFilteredPredecessorBubble(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "link-filter-pred",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_LINK_CAT_TOP,
        name: "C",
        groups: [
          {
            id: CHART_LINK_GRP,
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計", { end: "2026-04-05" }),
              makeTask(CHART_LINK_TASK_B, "実装", {
                start: "2026-04-06",
                predecessors: [CHART_LINK_TASK_A],
              }),
            ],
          },
        ],
      },
    ],
    bubbles: [predBubble()],
  };
  return documentToJsonString(doc);
}

export function scheduleJsonFilteredConnectionBubble(): string {
  const doc = playgroundDoc({
    bubbles: [connBubble()],
    connections: [baseConnection()],
  });
  return documentToJsonString(doc);
}

export function scheduleJsonPredecessorBubbleOnCollapsedEndpoint(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "link-collapse-pred",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_LINK_CAT_COLLAPSED,
        name: "畳む",
        groups: [
          {
            id: CHART_LINK_GRP_MID,
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計", { end: "2026-04-05" }),
              makeTask(CHART_LINK_TASK_B, "実装", {
                start: "2026-04-06",
                predecessors: [CHART_LINK_TASK_A],
              }),
            ],
          },
        ],
      },
    ],
    bubbles: [
      predBubble({
        text: "畳み端点",
      }),
    ],
  };
  return documentToJsonString(doc);
}

export function scheduleJsonConnectionBubbleOnCollapsedEndpoint(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "link-collapse-conn",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_LINK_CAT_COLLAPSED,
        name: "畳む",
        groups: [
          {
            id: CHART_LINK_GRP_MID,
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計"),
              makeTask(CHART_LINK_TASK_C, "検証"),
            ],
          },
        ],
      },
    ],
    connections: [
      {
        label: "関係",
        taskIds: [CHART_LINK_TASK_A, CHART_LINK_TASK_C] as [string, string],
      },
    ],
    bubbles: [connBubble({ text: "畳み繋がり" })],
  };
  return documentToJsonString(doc);
}

export function scheduleJsonPredecessorBubbleChain(): string {
  const child: SpeechBubble = {
    id: CHART_LINK_CHILD,
    target: { kind: "bubble", id: CHART_LINK_PRED_BUBBLE },
    attach: { side: "top", ratio: 0.5 },
    dx: 4,
    dy: -10,
    width: 100,
    text: "子前後線",
  };
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "link-pred-chain",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_LINK_CAT_TOP,
        name: "C",
        groups: [
          {
            id: CHART_LINK_GRP,
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計", { end: "2026-04-05" }),
              makeTask(CHART_LINK_TASK_B, "実装", {
                start: "2026-04-06",
                predecessors: [CHART_LINK_TASK_A],
              }),
            ],
          },
        ],
      },
    ],
    bubbles: [predBubble(), child],
  };
  return documentToJsonString(doc);
}

export function scheduleJsonConnectionBubbleChain(): string {
  const child: SpeechBubble = {
    id: CHART_LINK_CHILD,
    target: { kind: "bubble", id: CHART_LINK_CONN_BUBBLE },
    attach: { side: "top", ratio: 0.5 },
    dx: 4,
    dy: -10,
    width: 100,
    text: "子繋がり",
  };
  const doc = playgroundDoc({
    bubbles: [connBubble(), child],
  });
  return documentToJsonString(doc);
}

export function scheduleJsonLinkBubblesHidden(): string {
  return documentToJsonString(playgroundDoc());
}

export { predBubble, connBubble };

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
        id: `chart-link-bubbles-test-${mcpRequestSerial}`,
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