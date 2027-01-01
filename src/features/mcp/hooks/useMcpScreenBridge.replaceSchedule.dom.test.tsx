/** @vitest-environment jsdom */
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { McpActionExecutorContext } from "../model/mcpActionExecutor";
import {
  useMcpScreenBridge,
  type UseMcpScreenBridgeInput,
} from "./useMcpScreenBridge";
import { MCP_TOOL_EDIT_PLAN } from "../../../model/mcpToolNames";
import {
  MCP_OPERATION_STARTUP_NOT_SETTLED,
  REPLACE_SCHEDULE_RECOVERY_DIALOG_OPEN,
  REPLACE_SCHEDULE_STARTUP_NOT_SETTLED,
  REPLACE_SCHEDULE_UI_BUSY,
} from "../model/mcpOperationGate";
import { MCP_TOOL_REPLACE_SCHEDULE } from "../model/screenContext";
import {
  REPLACE_SCHEDULE_REJECT_REASON,
  type ReplaceScheduleDocumentResult,
} from "../model/replaceSchedule";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";
import { sampleScheduleDocument } from "../../../sample/schedule";

const invoke = vi.hoisted(() => vi.fn(async () => undefined));

type Deferred = {
  event: string;
  resolve: (off: () => void) => void;
};

const pendingListens = vi.hoisted(() => [] as Deferred[]);
const screenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ label: "main" }),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (event: string, handler: (payload: { payload: McpScreenRequest }) => void) =>
      new Promise<() => void>((resolve) => {
        if (event === "mcp-screen-request") {
          screenRequestHandler.current = handler;
        }
        pendingListens.push({ event, resolve });
      }),
  ),
}));

function resolveListen(event: string, off: () => void) {
  const index = pendingListens.findIndex((item) => item.event === event);
  expect(index).toBeGreaterThanOrEqual(0);
  const [item] = pendingListens.splice(index, 1);
  item.resolve(off);
}

function lastMcpReplyBody():
  | { isError: boolean; content: Array<{ type: string; text?: string }> }
  | undefined {
  const calls = invoke.mock.calls.filter(
    (call) => (call as unknown[])[0] === "mcp_reply",
  );
  if (calls.length === 0) return undefined;
  const last = calls[calls.length - 1] as unknown[];
  const args = last[1] as { body: unknown };
  return args.body as {
    isError: boolean;
    content: Array<{ type: string; text?: string }>;
  };
}

const sampleDoc = sampleScheduleDocument();
const replaceScheduleArguments = sampleDoc;
const replaceScheduleJson = JSON.stringify(sampleDoc);

function baseInput(
  overrides: Partial<UseMcpScreenBridgeInput> = {},
): UseMcpScreenBridgeInput {
  return {
    selectedTaskId: null,
    selectedTaskIds: [],
    getScheduleFilePath: () => null,
    scheduleCurrentJson: replaceScheduleJson,
    scheduleBaselineJson: replaceScheduleJson,
    startupSettled: true,
    startupRecoveryDialogOpen: false,
    fileBusy: false,
    mcpReplaceUiBlocking: () => false,
    mcpUiBlocking: () => false,
    onDiscardInProgress: vi.fn(),
    mcpActionExecutor: {} as McpActionExecutorContext,
    replaceScheduleDocument: vi.fn(
      (): ReplaceScheduleDocumentResult => ({
        outcome: "unchanged",
        screenJson: replaceScheduleJson,
      }),
    ),
    explainOverlayLiveAnchorsRef: { current: new Map() },
    bubbleMeasuredHeightsRef: { current: new Map() },
    linkPolylinesRef: { current: [] },
    mainElement: null,
    openScheduleFileRead: {
      resolveComparisonPath: async (path) => path,
      readOpenFile: async () => replaceScheduleJson,
    },
    ...overrides,
  } as UseMcpScreenBridgeInput;
}

async function mountBridgeReady(input: UseMcpScreenBridgeInput) {
  renderHook(() => useMcpScreenBridge(input));
  resolveListen("mcp-in-progress-invalidated", vi.fn());
  resolveListen("mcp-screen-request", vi.fn());
  await waitFor(() => expect(screenRequestHandler.current).not.toBeNull());
}

function sendRequest(payload: McpScreenRequest) {
  expect(screenRequestHandler.current).not.toBeNull();
  screenRequestHandler.current!({ payload });
}

describe("useMcpScreenBridge replace_schedule MCP replies", () => {
  afterEach(() => {
    pendingListens.length = 0;
    screenRequestHandler.current = null;
    invoke.mockClear();
  });

  it("replies with startup not settled when startupSettled is false", async () => {
    await mountBridgeReady(
      baseInput({ startupSettled: false }),
    );
    sendRequest({
      id: "gate-startup",
      generation: 1,
      tool: MCP_TOOL_REPLACE_SCHEDULE,
      arguments: replaceScheduleArguments,
    });
    await waitFor(() => expect(lastMcpReplyBody()?.isError).toBe(true));
    const body = lastMcpReplyBody();
    expect(body).toEqual({
      isError: true,
      content: [{ type: "text", text: REPLACE_SCHEDULE_STARTUP_NOT_SETTLED }],
    });
    expect(body?.content[0]?.text).not.toBe(REPLACE_SCHEDULE_UI_BUSY);
  });

  it("replies with recovery dialog sentence when startupRecoveryDialogOpen is true", async () => {
    await mountBridgeReady(
      baseInput({ startupRecoveryDialogOpen: true }),
    );
    sendRequest({
      id: "gate-dialog",
      generation: 2,
      tool: MCP_TOOL_REPLACE_SCHEDULE,
      arguments: replaceScheduleArguments,
    });
    await waitFor(() => expect(lastMcpReplyBody()?.isError).toBe(true));
    expect(lastMcpReplyBody()).toEqual({
      isError: true,
      content: [{ type: "text", text: REPLACE_SCHEDULE_RECOVERY_DIALOG_OPEN }],
    });
  });

  it("replies with UI busy when mcpReplaceUiBlocking is true", async () => {
    await mountBridgeReady(
      baseInput({ mcpReplaceUiBlocking: () => true }),
    );
    sendRequest({
      id: "gate-ui",
      generation: 3,
      tool: MCP_TOOL_REPLACE_SCHEDULE,
      arguments: replaceScheduleArguments,
    });
    await waitFor(() => expect(lastMcpReplyBody()?.isError).toBe(true));
    expect(lastMcpReplyBody()).toEqual({
      isError: true,
      content: [{ type: "text", text: REPLACE_SCHEDULE_UI_BUSY }],
    });
  });

  it("replies with startup recovery when replaceScheduleDocument rejects", async () => {
    await mountBridgeReady(
      baseInput({
        replaceScheduleDocument: vi.fn(
          (): ReplaceScheduleDocumentResult => ({
            outcome: "rejected",
            reason: REPLACE_SCHEDULE_REJECT_REASON.startupRecovery,
          }),
        ),
      }),
    );
    sendRequest({
      id: "hook-reject",
      generation: 4,
      tool: MCP_TOOL_REPLACE_SCHEDULE,
      arguments: replaceScheduleArguments,
    });
    await waitFor(() => expect(lastMcpReplyBody()?.isError).toBe(true));
    const body = lastMcpReplyBody();
    expect(body).toEqual({
      isError: true,
      content: [{ type: "text", text: REPLACE_SCHEDULE_STARTUP_NOT_SETTLED }],
    });
    expect(body?.content[0]?.text).not.toBe(REPLACE_SCHEDULE_UI_BUSY);
  });
});

describe("useMcpScreenBridge edit_plan startup gate", () => {
  afterEach(() => {
    pendingListens.length = 0;
    screenRequestHandler.current = null;
    invoke.mockClear();
  });

  it("returns execute startup sentence when startupSettled is false", async () => {
    await mountBridgeReady(baseInput({ startupSettled: false }));
    sendRequest({
      id: "edit-startup",
      generation: 5,
      tool: MCP_TOOL_EDIT_PLAN,
      arguments: { ops: [] },
    });
    await waitFor(() => expect(lastMcpReplyBody()?.isError).toBe(true));
    const body = lastMcpReplyBody();
    expect(body).toEqual({
      isError: true,
      content: [{ type: "text", text: MCP_OPERATION_STARTUP_NOT_SETTLED }],
    });
    expect(body?.content[0]?.text).not.toBe(REPLACE_SCHEDULE_UI_BUSY);
  });
});