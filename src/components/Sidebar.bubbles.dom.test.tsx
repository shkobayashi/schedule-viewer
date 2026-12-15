import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import type { ScheduleDocument } from "../model/types";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";
import App from "../App";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
  flushMicrotasks,
  mountApp,
  pressKey,
  waitForAppReady,
} from "../test/appDomMount";
import {
  clearTimelineTaskBarHoverPointCache,
  fireTimelineBodyMouseMoveOverTaskRow,
  prepareTimelineTaskBarHoverPoint,
  timelineSetViewScrollXForTaskBar,
} from "../test/timelineBodyPointerDom";
import { expectExpandedBubbleBorderWidths } from "../test/expectExpandedBubbleBorderWidths";
import { createAppDomInvoke } from "../test/appDomInvoke";
import {
  installDomFlowPrereqs,
  seedRegressionCatalogs,
} from "../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import {
  MCP_TOOL_CURRENT_SCHEDULE,
  MCP_TOOL_EDIT_PLAN,
  MCP_TOOL_REPLACE_SCHEDULE,
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SET_VIEW,
} from "../model/mcpToolNames";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";
import { buildScheduleHtml } from "../model/exportHtml";
import { layoutMilestoneBand } from "../model/milestones";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import { shouldCaptureNodeForMcp } from "../model/captureMainForMcp";

const mcpScreenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));
const mcpListenDeferred = vi.hoisted(
  () => [] as Array<{ event: string; resolve: (off: () => void) => void }>,
);
let mcpRequestSerial = 0;

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Empty = () => null;
  return {
    Stage: Pass,
    Layer: Pass,
    Group: Pass,
    Rect: Empty,
    Line: Empty,
    Text: Empty,
    Arrow: Empty,
    RegularPolygon: Empty,
    Shape: Empty,
  };
});

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    setFocus: vi.fn(),
    close: vi.fn(),
    onCloseRequested: () => Promise.resolve(() => undefined),
    onFocusChanged: () => Promise.resolve(() => undefined),
    onDragDropEvent: () => Promise.resolve(() => undefined),
    setTitle: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.12.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (
      event: string,
      handler: (payload: { payload: McpScreenRequest }) => void,
    ) =>
      new Promise<() => void>((resolve) => {
        if (event === "mcp-screen-request") {
          mcpScreenRequestHandler.current = handler;
        }
        mcpListenDeferred.push({ event, resolve });
      }),
  ),
}));

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn(async () => null),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(),
}));

function sidebarTaskRow(taskName: string): HTMLElement {
  for (const row of document.querySelectorAll(".sidebar-row.task")) {
    if (!(row instanceof HTMLElement)) continue;
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === taskName) return row;
  }
  throw new Error(`sidebar task row missing: ${taskName}`);
}

async function expandSidebarUntilSidebarTask(taskName: string) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    try {
      sidebarTaskRow(taskName);
      return;
    } catch {
      /* row not visible yet */
    }
    const expanders = screen
      .queryAllByRole("button")
      .filter((btn) => btn.getAttribute("aria-label")?.endsWith("を展開"));
    if (expanders.length === 0) break;
    fireEvent.click(expanders[0]!);
  }
  await waitFor(() => {
    sidebarTaskRow(taskName);
  });
}

async function openTaskRowMenu(taskName: string) {
  const row = sidebarTaskRow(taskName);
  fireEvent.contextMenu(row, { clientX: 180, clientY: 120 });
  await screen.findByRole("menu");
}

const TASK_SURVEY = "e1000001-0000-4000-8000-000000000001";
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";
const PRELOADED_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";
const CHAIN_CHILD_BUBBLE_ID = "f1000001-0000-4000-8000-0000000000c1";

async function flushMcpHandler() {
  await act(async () => {
    for (let i = 0; i < 80; i += 1) {
      await Promise.resolve();
    }
  });
}

async function waitForMcpScreenBridgeReady() {
  await waitFor(
    () => {
      expect(mcpScreenRequestHandler.current).not.toBeNull();
    },
    { timeout: 8000 },
  );
  while (mcpListenDeferred.length > 0) {
    const item = mcpListenDeferred.shift()!;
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

async function runMcpTool(tool: string, args: unknown) {
  mcpRequestSerial += 1;
  const handler = mcpScreenRequestHandler.current;
  if (handler == null) throw new Error("mcp screen bridge is not ready");
  await act(async () => {
    handler({
      payload: {
        id: `sidebar-bubbles-test-${mcpRequestSerial}`,
        generation: 1,
        tool,
        arguments: args,
      },
    });
    await flushMcpHandler();
  });
}

function lastMcpReplyText(): string {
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

async function readCurrentScheduleDocument(): Promise<ScheduleDocument> {
  await runMcpTool(MCP_TOOL_CURRENT_SCHEDULE, {});
  const parsed = parseScheduleText(lastMcpReplyText());
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.document;
}

function dragSidebarBubbleBodyBy(
  bubble: HTMLElement,
  deltaX: number,
  deltaY: number,
  pointerId: number,
) {
  const body = bubble.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("bubble body missing");
  const rect = body.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;
  fireEvent.pointerDown(body, {
    clientX: startX,
    clientY: startY,
    button: 0,
    pointerId,
  });
  fireEvent.pointerMove(window, {
    clientX: startX + deltaX,
    clientY: startY + deltaY,
    button: 0,
    pointerId,
  });
  fireEvent.pointerUp(window, {
    clientX: startX + deltaX,
    clientY: startY + deltaY,
    button: 0,
    pointerId,
  });
}

function bubbleByText(text: string): HTMLElement {
  for (const node of document.querySelectorAll(".sidebar-bubble")) {
    if (!(node instanceof HTMLElement)) continue;
    if (within(node).queryByText(text)) return node;
  }
  throw new Error(`bubble not found: ${text}`);
}

async function deleteSelectedBubbleAndUndo(bubble: HTMLElement) {
  fireEvent.click(bubble);
  await waitFor(() => expect(bubble.classList.contains("selected")).toBe(true));
  pressKey(document.body, { key: "Delete" });
  await waitFor(() =>
    expect(document.querySelectorAll(".sidebar-bubble")).not.toContain(bubble),
  );
  fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
}

function smokeScheduleJsonWithExistingBubble(): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.bubbles = [
    {
      id: PRELOADED_BUBBLE_ID,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: -40,
      width: 160,
      text: "既存の吹き出し",
    },
  ];
  return JSON.stringify(doc);
}

function scheduleJsonOneTaskWithChildBubble(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "one-task-child-bubble",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000099",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000099",
            name: "G",
            tasks: [
              {
                id: TASK_DESIGN,
                name: "設計",
                start: "2026-04-01",
                end: "2026-04-10",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    bubbles: [
      {
        id: PRELOADED_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right", ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text: "親吹き出し",
      },
      {
        id: CHAIN_CHILD_BUBBLE_ID,
        target: { kind: "bubble", id: PRELOADED_BUBBLE_ID },
        attach: { side: "top", ratio: 0.5 },
        dx: 0,
        dy: -12,
        width: 120,
        text: "子吹き出し",
      },
    ],
  };
  return documentToJsonString(doc);
}

function scheduleJsonWithRowBubble(text: string): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "row-bubble-align",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000098",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000098",
            name: "G",
            tasks: [
              {
                id: TASK_DESIGN,
                name: "設計",
                start: "2026-04-01",
                end: "2026-04-10",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    bubbles: [
      {
        id: PRELOADED_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right", ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text,
      },
    ],
  };
  return documentToJsonString(doc);
}

function scheduleJsonOneTaskWithRowBubble(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "one-task-row-bubble",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000098",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000098",
            name: "G",
            tasks: [
              {
                id: TASK_DESIGN,
                name: "設計",
                start: "2026-04-01",
                end: "2026-04-10",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    bubbles: [
      {
        id: PRELOADED_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right", ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text: "設計吹き出し",
      },
    ],
  };
  return documentToJsonString(doc);
}

function smokeScheduleJsonWithBubbleChain(): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.bubbles = [
    {
      id: PRELOADED_BUBBLE_ID,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: -40,
      width: 160,
      text: "親吹き出し",
    },
    {
      id: CHAIN_CHILD_BUBBLE_ID,
      target: { kind: "bubble", id: PRELOADED_BUBBLE_ID },
      attach: { side: "top" as const, ratio: 0.5 },
      dx: 0,
      dy: -12,
      width: 120,
      text: "子吹き出し",
    },
  ];
  return JSON.stringify(doc);
}

describe("Sidebar speech bubbles", () => {
  beforeEach(() => {
    localStorage.clear();
    installDomFlowPrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    Element.prototype.scrollIntoView = () => undefined;
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
  });

  it("creates, edits, drags, undoes, deletes, and hides culled bubbles", async () => {
    const path = "/tmp/sidebar-bubbles/plan.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    expect(bubble.classList.contains("selected")).toBe(true);
    // Chart-left placement and hit-test at scale 1/2: e2e sidebar-bubble-visible-after-add.spec.ts
    expect(bubble.style.left).toBe("12px");
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    expect(textarea).toHaveFocus();
    expect((textarea as HTMLTextAreaElement).selectionStart).toBe(0);
    expect((textarea as HTMLTextAreaElement).selectionEnd).toBe(4);

    fireEvent.change(textarea, { target: { value: "1行目\n2行目" } });
    fireEvent.blur(textarea);
    await waitFor(() =>
      expect(within(bubble).getByText(/1行目/)).toBeInTheDocument(),
    );
    expect(within(bubble).getByText(/2行目/)).toBeInTheDocument();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("bubble body missing");
    const beforeDragTop = bubble.style.top;
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerMove(body, {
      clientX: 120,
      clientY: 120,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerUp(body, {
      clientX: 120,
      clientY: 120,
      button: 0,
      pointerId: 1,
    });
    await waitFor(() => expect(bubble.style.top).not.toBe(beforeDragTop));

    const resizeHandle = bubble.querySelector(".sidebar-bubble-resize-handle");
    if (!(resizeHandle instanceof HTMLElement)) {
      throw new Error("resize handle missing");
    }
    const beforeResizeWidth = bubble.style.width;
    fireEvent.mouseDown(resizeHandle, { clientX: 200, clientY: 120, button: 0 });
    fireEvent.mouseMove(window, { clientX: 240, clientY: 120, buttons: 1 });
    fireEvent.mouseUp(window);
    await waitFor(() => expect(bubble.style.width).not.toBe(beforeResizeWidth));

    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => expect(bubble.style.width).toBe(beforeResizeWidth));

    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => expect(bubble.style.top).toBe(beforeDragTop));

    fireEvent.click(bubble);
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble")).toBeNull(),
    );
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble")).not.toBeNull(),
    );
  });

  it("deletes only the selected bubble with Delete and restores task delete after deselect", async () => {
    const path = "/tmp/sidebar-bubbles/delete-only.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const designRow = screen.getByText("設計").closest(".sidebar-row.task");
    if (!(designRow instanceof HTMLElement)) throw new Error("task row missing");
    fireEvent.click(designRow);
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    pressKey(within(bubble).getByRole("textbox", { hidden: true }), {
      key: "Enter",
    });
    await waitFor(() =>
      expect(within(bubble).queryByRole("textbox", { hidden: true })).toBeNull(),
    );
    fireEvent.click(bubble);
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble")).toBeNull(),
    );
    expect(
      screen.queryByRole("dialog", { name: "タスク削除" }),
    ).not.toBeInTheDocument();
  });

  it("reselects restored middle bubble after undo so Delete removes it only", async () => {
    const path = "/tmp/sidebar-bubbles/undo-middle-delete.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    const taskNames = ["設計", "調査", "期限超過の作業"];
    for (const name of taskNames) {
      await expandSidebarUntilSidebarTask(name);
      fireEvent.click(document.querySelector(".timeline-body") ?? document.body);
      await openTaskRowMenu(name);
      fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
      const addedBubble = await waitFor(() => {
        const nodes = document.querySelectorAll(".sidebar-bubble");
        if (nodes.length === 0) throw new Error("bubble missing");
        return nodes[nodes.length - 1] as HTMLElement;
      });
      pressKey(within(addedBubble).getByRole("textbox", { hidden: true }), {
        key: "Enter",
      });
      await waitFor(() =>
        expect(
          within(addedBubble).queryByRole("textbox", { hidden: true }),
        ).toBeNull(),
      );
    }
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(3),
    );
    const middle = document.querySelectorAll(".sidebar-bubble")[1];
    if (!(middle instanceof HTMLElement)) throw new Error("middle bubble missing");
    fireEvent.click(middle);
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2),
    );
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(3),
    );
    const restoredMiddle = document.querySelectorAll(".sidebar-bubble")[1];
    if (!(restoredMiddle instanceof HTMLElement)) {
      throw new Error("restored middle bubble missing");
    }
    await waitFor(() =>
      expect(restoredMiddle.classList.contains("selected")).toBe(true),
    );
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2),
    );
  });

  it("clears bubble selection when clicking a row outside the bubble", async () => {
    const path = "/tmp/sidebar-bubbles/deselect-row.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("調査");
    const designRow = screen.getByText("設計").closest(".sidebar-row.task");
    if (!(designRow instanceof HTMLElement)) throw new Error("design row missing");
    const surveyRow = screen.getByText("調査").closest(".sidebar-row.task");
    if (!(surveyRow instanceof HTMLElement)) throw new Error("survey row missing");
    fireEvent.click(designRow);
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    await waitFor(() => expect(bubble.classList.contains("selected")).toBe(true));
    const editTextarea = bubble.querySelector(".sidebar-bubble-textarea");
    if (editTextarea instanceof HTMLTextAreaElement) {
      pressKey(editTextarea, { key: "Escape" });
      await waitFor(() =>
        expect(bubble.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0),
      );
    }

    const user = userEvent.setup();
    await user.click(surveyRow);
    await waitFor(() =>
      expect(bubble.classList.contains("selected")).toBe(false),
    );
    expect(surveyRow.classList.contains("selected")).toBe(true);

    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(screen.getByText("「調査」を削除しますか？")).toBeInTheDocument(),
    );
    expect(document.querySelector(".sidebar-bubble")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "キャンセル" }));
  });

  it("does not auto-select bubbles on load and Delete removes nothing", async () => {
    const path = "/tmp/sidebar-bubbles/preloaded.json";
    const contents = smokeScheduleJsonWithExistingBubble();
    await mountApp({ path, contents }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    expect(within(bubble).getByText("既存の吹き出し")).toBeInTheDocument();
    expect(
      within(bubble).queryByRole("textbox", { hidden: true }),
    ).toBeNull();
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1),
    );
  });

  it("does not auto-select a preloaded bubble after pending window startup when rows appear", async () => {
    const path = "/tmp/sidebar-bubbles/pending-startup.json";
    const contents = smokeScheduleJsonWithExistingBubble();
    const parsed = parseScheduleText(contents);
    if (!parsed.ok) throw new Error(parsed.message);
    const flow = createAppDomInvoke(parsed.document);
    flow.setDisk(path, contents);
    flow.setPendingScheduleOpen({
      label: "main",
      path,
      contents,
      workspacePath: null,
    });
    invoke.mockImplementation((command, args) => flow.invoke(command, args));
    render(<App />);
    await waitForAppReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1),
    );
  });

  it("add then Enter commits; Shift+Enter keeps edit mode open", async () => {
    const path = "/tmp/sidebar-bubbles/enter-commit.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textarea, { target: { value: "確定テキスト" } });
    pressKey(textarea, { key: "Enter" });
    await waitFor(() =>
      expect(within(bubble).getByText("確定テキスト")).toBeInTheDocument(),
    );
    expect(bubble.classList.contains("selected")).toBe(true);
    fireEvent.click(bubble);
    pressKey(document.body, { key: "Enter" });
    const textarea2 = await waitFor(() =>
      within(bubble).getByRole("textbox", { hidden: true }),
    );
    fireEvent.change(textarea2, { target: { value: "A" } });
    pressKey(textarea2, { key: "Enter", shiftKey: true });
    expect(within(bubble).getByRole("textbox", { hidden: true })).toBe(
      textarea2,
    );
    expect((textarea2 as HTMLTextAreaElement).value).toBe("A");
  });

  it("Escape restores edit text; composing Enter does not commit", async () => {
    const path = "/tmp/sidebar-bubbles/escape-compose.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textarea, { target: { value: "捨てる" } });
    pressKey(textarea, { key: "Escape" });
    await waitFor(() =>
      expect(within(bubble).getByText("吹き出し")).toBeInTheDocument(),
    );

    fireEvent.click(bubble);
    pressKey(document.body, { key: "Enter" });
    const textarea2 = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textarea2, { target: { value: "変換中" } });
    const composingEnter = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(composingEnter, "isComposing", {
      configurable: true,
      get: () => true,
    });
    Object.defineProperty(composingEnter, "keyCode", {
      configurable: true,
      get: () => 229,
    });
    textarea2.dispatchEvent(composingEnter);
    expect(within(bubble).getByRole("textbox", { hidden: true })).toBe(
      textarea2,
    );
    expect((textarea2 as HTMLTextAreaElement).value).toBe("変換中");
  });

  it("hover alone does not edit; Delete while editing does not delete bubble", async () => {
    const path = "/tmp/sidebar-bubbles/hover-delete-edit.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    const textareaCommit = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textareaCommit, { target: { value: "残す" } });
    pressKey(textareaCommit, { key: "Enter" });
    await waitFor(() =>
      expect(within(bubble).queryByRole("textbox", { hidden: true })).toBeNull(),
    );

    fireEvent.pointerEnter(bubble);
    expect(within(bubble).queryByRole("textbox", { hidden: true })).toBeNull();

    const taskName = screen.getByLabelText("タスク名");
    pressKey(document.body, { key: "Enter" });
    const textarea = await waitFor(() =>
      within(bubble).getByRole("textbox", { hidden: true }),
    );
    expect(taskName).not.toHaveFocus();
    expect(textarea).toHaveFocus();
    pressKey(textarea, { key: "Delete" });
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1);
  });

  it("sidebarCollapsedPlus_keepsSelectionAndShowsNoTail", async () => {
    const path = "/tmp/sidebar-bubbles/collapsed-plus-keeps-selection.json";
    const contents = smokeScheduleJsonWithExistingBubble();
    await mountApp({ path, contents }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
      return el;
    });
    fireEvent.click(bubble);
    expect(bubble.classList.contains("selected")).toBe(true);
    fireEvent.click(
      bubble.querySelector('button[aria-label="吹き出しを畳む"]') as HTMLElement,
    );
    const plus = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
      );
      if (!(el instanceof HTMLButtonElement)) throw new Error("plus missing");
      return el;
    });
    expect(plus.classList.contains("selected")).toBe(true);
    expect(plus.textContent).toBe("+");
    expect(document.querySelectorAll(".sidebar-bubble-body")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0);
    const PLUS_LEFT = 0;
    const PLUS_TOP = 103;
    expect(plus.style.left).toBe(`${PLUS_LEFT}px`);
    expect(plus.style.top).toBe(`${PLUS_TOP}px`);
    const clientX = PLUS_LEFT + 9;
    const clientY = PLUS_TOP + 9;
    fireEvent.pointerDown(plus, {
      button: 0,
      pointerId: 1,
      clientX,
      clientY,
    });
    fireEvent.pointerUp(plus, {
      button: 0,
      pointerId: 1,
      clientX,
      clientY,
    });
    fireEvent.click(plus, { clientX, clientY });
    const opened = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"] .sidebar-bubble-body`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("body missing");
      return el;
    });
    expect(opened.textContent).toBe("既存の吹き出し");
    expect(
      document
        .querySelector(`[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`)
        ?.classList.contains("selected"),
    ).toBe(true);
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("collapseToggleButton_collapsesThenPlusExpands", async () => {
    const path = "/tmp/sidebar-bubbles/collapse-toggle-button.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textarea, { target: { value: "ボタン畳み" } });
    pressKey(textarea, { key: "Enter" });
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).not.toBeNull(),
    );

    fireEvent.click(bubble);
    const selectedBefore = bubble.classList.contains("selected");
    const collapseBtn = within(bubble).getByRole("button", {
      name: "吹き出しを畳む",
    });
    expect(collapseBtn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(collapseBtn);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).toBeNull(),
    );

    const expandBtn = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble-collapsed-marker");
      if (!el) throw new Error("collapsed marker missing");
      return el as HTMLElement;
    });
    expect(expandBtn.classList.contains("selected")).toBe(selectedBefore);
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");
    expect(expandBtn.textContent).toBe("+");
    fireEvent.click(expandBtn);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).not.toBeNull(),
    );
  });

  it("collapseMarker_replacesBubbleBodyUntilKeyboardExpands", async () => {
    const path = "/tmp/sidebar-bubbles/collapse-toggle.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textarea, { target: { value: "畳む" } });
    pressKey(textarea, { key: "Enter" });
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).not.toBeNull(),
    );

    fireEvent.click(bubble);
    pressKey(document.body, {
      key: "ArrowLeft",
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).toBeNull(),
    );
    expect(
      document.querySelector(".sidebar-bubble-collapsed-marker"),
    ).not.toBeNull();

    pressKey(document.body, { key: "F2" });
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).not.toBeNull(),
    );
  });

  it("shows the new bubble when addBubble arrives while bubbles are hidden", async () => {
    const path = "/tmp/sidebar-bubbles/mcp-add-while-hidden.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");
    await runMcpTool(MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0),
    );
    await runMcpTool(MCP_TOOL_EDIT_PLAN, {
      ops: [
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_DESIGN },
          text: "非表示から追加",
        },
      ],
    });
  await waitFor(() => bubbleByText("非表示から追加"));
  });

  it("does not auto-select or open text editor after MCP addBubble", async () => {
    const path = "/tmp/sidebar-bubbles/mcp-add-single.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");
    await runMcpTool(MCP_TOOL_EDIT_PLAN, {
      ops: [
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_DESIGN },
          text: "MCP 単体追加",
        },
      ],
    });
    const bubble = await waitFor(() => bubbleByText("MCP 単体追加"));
    expect(bubble.classList.contains("selected")).toBe(false);
    expect(
      within(bubble).queryByRole("textbox", { hidden: true }),
    ).toBeNull();
  });

  it("reselects bubble after undo when replace_schedule added it with row order change", async () => {
    const path = "/tmp/sidebar-bubbles/mcp-replace-row-change.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    const tasks = doc.categories[0]!.groups[0]!.tasks;
    [tasks[0], tasks[1]] = [tasks[1]!, tasks[0]!];
    doc.bubbles = [
      {
        id: "f1000001-0000-4000-8000-0000000000a1",
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text: "MCP replace 行並び",
      },
    ];
    await runMcpTool(MCP_TOOL_REPLACE_SCHEDULE, doc);
    const bubble = await waitFor(() => bubbleByText("MCP replace 行並び"));
    expect(bubble.classList.contains("selected")).toBe(false);
    await deleteSelectedBubbleAndUndo(bubble);
    const restored = await waitFor(() => bubbleByText("MCP replace 行並び"));
    await waitFor(() =>
      expect(restored.classList.contains("selected")).toBe(true),
    );
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0),
    );
    expect(
      screen.queryByRole("dialog", { name: "タスク削除" }),
    ).not.toBeInTheDocument();
  });

  it("reselects bubble after undo when two MCP addBubble ops ran at once", async () => {
    const path = "/tmp/sidebar-bubbles/mcp-add-two.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");
    await runMcpTool(MCP_TOOL_EDIT_PLAN, {
      ops: [
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_DESIGN },
          text: "MCP 二件目",
        },
        {
          type: "addBubble",
          target: { kind: "row", id: TASK_SURVEY },
          text: "MCP 一件目",
        },
      ],
    });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2),
    );
    const target = bubbleByText("MCP 二件目");
    expect(target.classList.contains("selected")).toBe(false);
    await deleteSelectedBubbleAndUndo(target);
    const restored = await waitFor(() => bubbleByText("MCP 二件目"));
    await waitFor(() =>
      expect(restored.classList.contains("selected")).toBe(true),
    );
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1),
    );
    expect(
      screen.queryByRole("dialog", { name: "タスク削除" }),
    ).not.toBeInTheDocument();
  });

  it("reselects bubble after undo when MCP addBubble and deleteBubble run together", async () => {
    const path = "/tmp/sidebar-bubbles/mcp-add-delete-same.json";
    const contents = smokeScheduleJsonWithExistingBubble();
    const parsed = parseScheduleText(contents);
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents }, invoke);
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilSidebarTask("調査");
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    doc.bubbles = [
      {
        id: "f1000001-0000-4000-8000-0000000000c3",
        target: { kind: "row", id: TASK_SURVEY },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text: "MCP 入替追加",
      },
    ];
    await runMcpTool(MCP_TOOL_REPLACE_SCHEDULE, doc);
    const bubble = await waitFor(() => bubbleByText("MCP 入替追加"));
    expect(within(bubble).queryByText("既存の吹き出し")).toBeNull();
    expect(bubble.classList.contains("selected")).toBe(false);
    await deleteSelectedBubbleAndUndo(bubble);
    const restored = await waitFor(() => bubbleByText("MCP 入替追加"));
    await waitFor(() =>
      expect(restored.classList.contains("selected")).toBe(true),
    );
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0),
    );
    expect(
      screen.queryByRole("dialog", { name: "タスク削除" }),
    ).not.toBeInTheDocument();
  });

  it("reselects bubble after undo when replace_schedule document adds a new bubble", async () => {
    const path = "/tmp/sidebar-bubbles/mcp-replace-new-bubble.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    doc.bubbles = [
      {
        id: "f1000001-0000-4000-8000-0000000000b2",
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text: "MCP replace 新規",
      },
    ];
    await runMcpTool(MCP_TOOL_REPLACE_SCHEDULE, doc);
    const bubble = await waitFor(() => bubbleByText("MCP replace 新規"));
    expect(bubble.classList.contains("selected")).toBe(false);
    await deleteSelectedBubbleAndUndo(bubble);
    const restored = await waitFor(() => bubbleByText("MCP replace 新規"));
    await waitFor(() =>
      expect(restored.classList.contains("selected")).toBe(true),
    );
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0),
    );
    expect(
      screen.queryByRole("dialog", { name: "タスク削除" }),
    ).not.toBeInTheDocument();
  });

  it("hamburgerMenu_hidesSpeechBubblesAndClearsExplanation", async () => {
    const path = "/tmp/sidebar-bubbles/menu-hide.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await waitFor(() => expect(bubbleByText("既存の吹き出し")).toBeTruthy());
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1);
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "メニューで消える",
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "メニュー" }));
    const item = screen.getByRole("menuitemcheckbox", { name: "吹き出しを表示" });
    expect(item).toHaveAttribute("aria-checked", "true");
    expect(item.textContent).toContain("✓");
    fireEvent.click(item);
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0);
      expect(screen.queryByText("既存の吹き出し")).not.toBeInTheDocument();
      expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    const hidden = await readCurrentScheduleDocument();
    expect(hidden.bubbles).toHaveLength(1);
    expect(hidden.bubbles?.[0]?.text).toBe("既存の吹き出し");
    fireEvent.click(screen.getByRole("button", { name: "メニュー" }));
    const again = screen.getByRole("menuitemcheckbox", {
      name: "吹き出しを表示",
    });
    expect(again).toHaveAttribute("aria-checked", "false");
    expect(again.textContent).not.toContain("✓");
    fireEvent.click(again);
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1);
      expect(screen.getByText("既存の吹き出し")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("sidebarBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput", async () => {
    const path = "/tmp/sidebar-bubbles/align.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    expect(bubble.querySelectorAll(".sidebar-bubble-body")).toHaveLength(1);
    const body = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(body.textContent).toBe("寄せ本文");
    expect(getComputedStyle(body).textAlign).toBe("start");

    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
    expect(body.textContent).toBe("寄せ本文");
    expect(getComputedStyle(body).textAlign).toBe("center");

    fireEvent.doubleClick(body);
    const textarea = bubble.querySelector(
      ".sidebar-bubble-textarea",
    ) as HTMLTextAreaElement;
    expect(textarea.value).toBe("寄せ本文");
    expect(getComputedStyle(textarea).textAlign).toBe("center");
    const editMenu = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      button: 2,
    });
    textarea.dispatchEvent(editMenu);
    expect(editMenu.defaultPrevented).toBe(false);
    expect(
      screen.queryAllByRole("menuitemcheckbox", { name: "中央" }),
    ).toHaveLength(0);
    expect(screen.queryAllByRole("menuitem", { name: "削除" })).toHaveLength(0);
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.blur(textarea);

    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "右" }));
    const bodyAfter = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(bodyAfter.textContent).toBe("寄せ本文");
    expect(getComputedStyle(bodyAfter).textAlign).toBe("right");
    fireEvent.doubleClick(bodyAfter);
    const textareaAfter = bubble.querySelector(
      ".sidebar-bubble-textarea",
    ) as HTMLTextAreaElement;
    expect(textareaAfter.value).toBe("寄せ本文");
    expect(getComputedStyle(textareaAfter).textAlign).toBe("right");
    fireEvent.blur(textareaAfter);
  });

  it("sidebarBubbleTextAlign_defaultOmitsFileKeyAndKeepsStart", async () => {
    const path = "/tmp/sidebar-bubbles/align-default.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    const body = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(getComputedStyle(body).textAlign).toBe("start");

    fireEvent.contextMenu(bubble);
    expect(
      screen.getByRole("menuitemcheckbox", { name: "左" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemcheckbox", { name: "中央" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByRole("menuitemcheckbox", { name: "右" }),
    ).toHaveAttribute("aria-checked", "false");
    fireEvent.keyDown(document.body, { key: "Escape" });

    const doc = await readCurrentScheduleDocument();
    expect(doc.bubbles?.[0]?.textAlign).toBeUndefined();
    expect(screen.queryAllByRole("button", { name: /未保存/ })).toHaveLength(0);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "左" }));
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubbleTextAlign_undoRedoAndUnsavedMark", async () => {
    const path = "/tmp/sidebar-bubbles/align-undo.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    const body = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /未保存/ })).toHaveLength(1),
    );
    expect(getComputedStyle(body).textAlign).toBe("center");

    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() =>
      expect(getComputedStyle(body).textAlign).toBe("start"),
    );
    expect(screen.queryAllByRole("button", { name: /未保存/ })).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "やり直し" }));
    await waitFor(() =>
      expect(getComputedStyle(body).textAlign).toBe("center"),
    );
    expect(screen.getAllByRole("button", { name: /未保存/ })).toHaveLength(1);
  });

  it("sidebarBubbleTextAlign_saveAndReopenKeepsCenter", async () => {
    const path = "/tmp/sidebar-bubbles/align-save.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    const { flow } = await mountApp(
      { path, contents: parsed.canonicalJson },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /未保存/ })).toHaveLength(1),
    );
    pressKey(document.body, { key: "Escape" });
    const persisted = await readCurrentScheduleDocument();
    const json = documentToJsonString(persisted);
    expect(json).toContain('"textAlign": "center"');
    await act(async () => {
      await flow.invoke("save_schedule_file", {
        saveAs: false,
        contents: json,
        suggestedName: "align-save.json",
        expectedPath: path,
        skipDiskHashCheck: true,
      });
    });
    const saved = flow.diskStore.get(path);
    expect(saved).toBeDefined();
    expect(saved).toContain('"textAlign": "center"');
    expect(saved).toContain("寄せ本文");

    cleanup();
    invoke.mockReset();
    await mountApp({ path, contents: saved! }, invoke);
    await expandSidebarUntilTask("設計");
    const body = document.querySelector(
      ".sidebar-bubble-body",
    ) as HTMLElement;
    expect(body.textContent).toBe("寄せ本文");
    expect(getComputedStyle(body).textAlign).toBe("center");
  });

  it("sidebarBubbleTextAlign_collapsedPlusUnchanged", async () => {
    const path = "/tmp/sidebar-bubbles/align-collapse.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    fireEvent.click(bubble.querySelector(".sidebar-bubble-toggle")!);
    const markerBefore = await waitFor(() => {
      const el = document.querySelector(
        ".sidebar-bubble-collapsed-marker",
      ) as HTMLButtonElement;
      if (el == null) throw new Error("collapsed marker missing");
      return el;
    });
    fireEvent.click(markerBefore);
    const bubbleExpanded = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble") as HTMLElement;
      if (el?.querySelector(".sidebar-bubble-body") == null) {
        throw new Error("expanded bubble missing");
      }
      return el;
    });

    fireEvent.contextMenu(bubbleExpanded);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "右" }));
    fireEvent.click(bubbleExpanded.querySelector(".sidebar-bubble-toggle")!);

    const marker = document.querySelector(
      ".sidebar-bubble-collapsed-marker",
    ) as HTMLButtonElement;
    expect(marker.textContent).toBe("+");
    expect(getComputedStyle(marker).textAlign).toBe("center");
    expect(marker.style.width).toBe("18px");
    expect(marker.style.height).toBe("18px");
    expect(marker.style.left).toBe("0px");
    expect(marker.style.top).toBe("71px");
  });

  it("sidebarBubbleTextAlign_centerStaysDuringExplanation", async () => {
    const path = "/tmp/sidebar-bubbles/align-explain.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    const body = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
    expect(getComputedStyle(body).textAlign).toBe("center");

    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "寄せのまま",
      marks: [
        { bubbleId: PRELOADED_BUBBLE_ID, kind: "change", label: "注" },
      ],
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    expect(getComputedStyle(body).textAlign).toBe("center");
    expect(body.textContent).toBe("寄せ本文");
    const explanation = document.querySelector(
      ".explanation-balloon",
    ) as HTMLElement;
    expect(getComputedStyle(explanation).textAlign).toBe("start");
  });

  it("sidebarBubbleTextAlign_centerBodyAlignUnchangedAtDisplayScale2", async () => {
    const path = "/tmp/sidebar-bubbles/align-scale2.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    const body = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
    await waitFor(() =>
      expect(getComputedStyle(body).textAlign).toBe("center"),
    );

    pressKey(window, { key: ",", ctrlKey: true });
    const settings = await screen.findByRole("dialog", { name: "設定" });
    fireEvent.change(within(settings).getByLabelText("表示サイズ"), {
      target: { value: "2" },
    });
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue("--s")).toBe("2"),
    );

    expect(getComputedStyle(body).textAlign).toBe("center");
  });

  it("sidebarBubbleTextAlign_editPlanSetsCenterOnBody", async () => {
    const path = "/tmp/sidebar-bubbles/align-mcp.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("寄せ本文"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");

    const bubble = document.querySelector(".sidebar-bubble") as HTMLElement;
    fireEvent.click(bubble);
    await waitFor(() => expect(bubble.classList.contains("selected")).toBe(true));

    await runMcpTool(MCP_TOOL_EDIT_PLAN, {
      ops: [
        {
          type: "updateBubble",
          bubbleId: PRELOADED_BUBBLE_ID,
          textAlign: "center",
        },
      ],
    });
    const body = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    await waitFor(() =>
      expect(getComputedStyle(body).textAlign).toBe("center"),
    );
    expect(body.textContent).toBe("寄せ本文");

    await runMcpTool(MCP_TOOL_SELECTED_BUBBLES, {});
    const selected = JSON.parse(lastMcpReplyText()) as {
      bubbles: Array<{ textAlign?: string; text: string }>;
    };
    expect(selected.bubbles).toHaveLength(1);
    expect(selected.bubbles[0]?.textAlign).toBe("center");
    expect(selected.bubbles[0]?.text).toBe("寄せ本文");

    await runMcpTool(MCP_TOOL_EDIT_PLAN, {
      ops: [
        {
          type: "updateBubble",
          bubbleId: PRELOADED_BUBBLE_ID,
          textAlign: null,
        },
      ],
    });
    await waitFor(() =>
      expect(getComputedStyle(body).textAlign).toBe("start"),
    );
  });

it("TC-SET-11b: sidebar bubble thick border matches the tail and the default stays 1px and 1.5", async () => {
    const path = "/tmp/sidebar-bubbles/border-width.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubbles-overlay .sidebar-bubble");
      if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
      return el;
    });
    expect(document.querySelectorAll(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveLength(1);
    expect(bubble.textContent).toContain("吹き出し");
    expect(bubble.style.left).toBe("12px");
    expectExpandedBubbleBorderWidths(bubble, "1px");
    const tail = document.querySelector(
      ".sidebar-bubbles-overlay .sidebar-bubble-tail",
    );
    if (!(tail instanceof SVGElement)) throw new Error("tail missing");
    expect(document.querySelectorAll(".sidebar-bubbles-overlay .sidebar-bubble-tail")).toHaveLength(1);
    expect(tail.getAttribute("stroke-width")).toBe("1.5");
    expect(getComputedStyle(tail).strokeWidth).toBe("1.5px");

    pressKey(window, { key: ",", ctrlKey: true });
    const settings = await screen.findByRole("dialog", { name: "設定" });
    fireEvent.click(within(settings).getByRole("button", { name: "表示" }));
    fireEvent.change(within(settings).getByLabelText("枠線の太さ"), {
      target: { value: "thick" },
    });
    pressKey(settings, { key: "Escape" });

    await waitFor(() => {
      expectExpandedBubbleBorderWidths(bubble, "2.5px");
      expect(tail.getAttribute("stroke-width")).toBe("2.5");
      expect(getComputedStyle(tail).strokeWidth).toBe("2.5px");
    });
    expect(document.querySelectorAll(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveLength(1);
    expect(bubble.textContent).toContain("吹き出し");
    expect(bubble.style.left).toBe("12px");
  }, 15000);

  it("TC-SET-11g: collapsed plus and retarget candidate dots keep 1px borders when the bubble border is thick", async () => {
    const path = "/tmp/sidebar-bubbles/border-width-collapse.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubbles-overlay .sidebar-bubble");
      if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
      return el;
    });
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textarea, { target: { value: "畳み枠" } });
    pressKey(textarea, { key: "Enter" });
    fireEvent.click(bubble);
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    const plus = await waitFor(() => {
      const el = document.querySelector(
        ".sidebar-bubbles-overlay .sidebar-bubble-collapsed-marker",
      );
      if (!(el instanceof HTMLElement)) throw new Error("plus missing");
      return el;
    });
    expect(
      document.querySelectorAll(".sidebar-bubbles-overlay .sidebar-bubble-collapsed-marker"),
    ).toHaveLength(1);
    expect(plus.textContent).toBe("+");
    expect(plus.style.width).toBe("18px");
    expect(plus.style.height).toBe("18px");
    expect(plus.style.borderTopWidth).toBe("");

    fireEvent.click(plus);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).not.toBeNull(),
    );
    pressKey(window, { key: ",", ctrlKey: true });
    const settings = await screen.findByRole("dialog", { name: "設定" });
    fireEvent.click(within(settings).getByRole("button", { name: "表示" }));
    fireEvent.change(within(settings).getByLabelText("枠線の太さ"), {
      target: { value: "thick" },
    });
    pressKey(settings, { key: "Escape" });
    const bubbleExpanded = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubbles-overlay .sidebar-bubble");
      if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
      if (el.querySelector(".sidebar-bubble-body") == null) {
        throw new Error("bubble not expanded");
      }
      return el;
    });
    fireEvent.click(bubbleExpanded);
    fireEvent.click(
      within(bubbleExpanded).getByRole("button", { name: "吹き出しを畳む" }),
    );
    const plusThick = await waitFor(() => {
      const el = document.querySelector(
        ".sidebar-bubbles-overlay .sidebar-bubble-collapsed-marker",
      );
      if (!(el instanceof HTMLElement)) throw new Error("plus missing");
      return el;
    });
    expect(plusThick.style.width).toBe("18px");
    expect(plusThick.style.height).toBe("18px");
    expect(plusThick.style.borderTopWidth).toBe("");

    fireEvent.click(plusThick);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-body")).not.toBeNull(),
    );
    fireEvent.click(bubble);
    const bubblesOverlay = document.querySelector(".sidebar-bubbles-overlay");
    if (bubblesOverlay == null) throw new Error("overlay missing");
    const tailHit = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubbles-overlay .sidebar-bubble-tail-hit");
      if (!(el instanceof SVGElement)) throw new Error("tail hit missing");
      return el;
    });
    expect(tailHit.getAttribute("stroke-width")).toBe("12");
    fireEvent.pointerDown(tailHit, {
      button: 0,
      pointerId: 44,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 44,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    await waitFor(() => {
      expect(
        bubblesOverlay.querySelectorAll(".sidebar-bubble-retarget-candidate"),
      ).toHaveLength(5);
    });
    for (const dot of bubblesOverlay.querySelectorAll(
      ".sidebar-bubble-retarget-candidate",
    )) {
      if (!(dot instanceof HTMLElement)) continue;
      expect(dot.style.width).toBe("8px");
      expect(dot.style.height).toBe("8px");
      expect(dot.style.borderTopWidth).toBe("");
    }
    const preview = document.querySelector(".sidebar-bubble-tail-preview");
    if (!(preview instanceof SVGElement)) throw new Error("preview missing");
    expect(preview.getAttribute("stroke-width")).toBe("2.5");
    expect(tailHit.getAttribute("stroke-width")).toBe("12");
  }, 15000);


});

function clientPointOnElement(
  element: Element,
  offsetX = 0.5,
  offsetY = 0.5,
): { clientX: number; clientY: number } {
  const rect = element.getBoundingClientRect();
  return {
    clientX: rect.left + rect.width * offsetX,
    clientY: rect.top + rect.height * offsetY,
  };
}

describe("Sidebar bubble select on release", () => {
  beforeEach(() => {
    localStorage.clear();
    installDomFlowPrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    Element.prototype.scrollIntoView = () => undefined;
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
  });

  async function expectSelectedBubbleIds(expected: string[]) {
    await runMcpTool(MCP_TOOL_SELECTED_BUBBLES, {});
    const parsed = JSON.parse(lastMcpReplyText()) as {
      bubbles: Array<{ id: string }>;
    };
    expect(parsed.bubbles.map((item) => item.id)).toEqual(expected);
  }

  async function mountSmokeBubbleUnselected() {
    const path = "/tmp/sidebar-bubbles/select-on-release.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectSelectedBubbleIds([]);
    return bubble;
  }

  async function mountOneTaskBubbleUnselected() {
    const path = "/tmp/sidebar-bubbles/escape-one-task.json";
    await mountApp(
      { path, contents: scheduleJsonWithRowBubble("既存の吹き出し") },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectSelectedBubbleIds([]);
    return bubble;
  }

  function bodyElement(bubble: HTMLElement): HTMLElement {
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    return body;
  }

  function textElement(bubble: HTMLElement): HTMLElement {
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    return text;
  }

  function tailHitLine(bubbleId: string): Element {
    const line = document.querySelector(
      `.sidebar-bubble-tail-hit[data-bubble-id="${bubbleId}"]`,
    );
    if (line == null || line.tagName.toLowerCase() !== "line") {
      throw new Error("tail hit missing");
    }
    return line;
  }

  function drawnTailLine(): Element {
    const line = document.querySelector(
      ".sidebar-bubbles-overlay .sidebar-bubble-tail",
    );
    if (line == null || line.tagName.toLowerCase() !== "line") {
      throw new Error("drawn tail missing");
    }
    return line;
  }

  function dispatchPointer(
    target: Element | Document,
    type: "pointerDown" | "pointerMove" | "pointerUp",
    options: {
      clientX: number;
      clientY: number;
      button?: number;
      pointerId?: number;
      buttons?: number;
      bubbles?: boolean;
    },
  ) {
    const eventInit = {
      clientX: options.clientX,
      clientY: options.clientY,
      button: options.button ?? 0,
      pointerId: options.pointerId ?? 1,
      buttons: options.buttons ?? (type === "pointerUp" ? 0 : 1),
      bubbles: options.bubbles ?? true,
    };
    if (type === "pointerDown") {
      fireEvent.pointerDown(target, eventInit);
    } else if (type === "pointerMove") {
      fireEvent.pointerMove(target, eventInit);
    } else {
      fireEvent.pointerUp(target, eventInit);
    }
  }

  function selectElementText(el: HTMLElement): string {
    const node = el.firstChild;
    if (!(node instanceof Text)) throw new Error("text node missing");
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, node.length);
    const selection = window.getSelection();
    if (selection == null) throw new Error("selection missing");
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  }

  it("sidebarBubble_releaseOnBodySelectsUnselected", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bodyElement(bubble);
    expect(bubble.classList.contains("selected")).toBe(false);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    await expectSelectedBubbleIds([]);
    dispatchPointer(body, "pointerUp", {
      clientX: 80,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.classList.contains("selected")).toBe(true);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(body.textContent).toBe("既存の吹き出し");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_pointerDownOnBodyDoesNotSelect", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bodyElement(bubble);
    const start = clientPointOnElement(body);
    dispatchPointer(body, "pointerDown", start);
    await expectSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("sidebarBubble_textReleaseSelectsUnselected", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const text = textElement(bubble);
    dispatchPointer(text, "pointerDown", { clientX: 80, clientY: 88, pointerId: 1 });
    await expectSelectedBubbleIds([]);
    dispatchPointer(text, "pointerUp", {
      clientX: 80,
      clientY: 88,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(text.textContent).toBe("既存の吹き出し");
  });

  it("sidebarBubble_shellReleaseSelectsUnselected", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    dispatchPointer(bubble, "pointerDown", { clientX: 20, clientY: 80, pointerId: 1 });
    await expectSelectedBubbleIds([]);
    dispatchPointer(bubble, "pointerUp", {
      clientX: 20,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  });

  it("sidebarBubble_resizeHandleReleaseSelectsWithoutWidthCommit", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const handle = bubble.querySelector(".sidebar-bubble-resize-handle");
    if (!(handle instanceof HTMLElement)) throw new Error("resize handle missing");
    const widthBefore = bubble.style.width;
    dispatchPointer(handle, "pointerDown", { clientX: 170, clientY: 80, pointerId: 1 });
    await expectSelectedBubbleIds([]);
    dispatchPointer(handle, "pointerMove", {
      clientX: 172,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([]);
    dispatchPointer(handle, "pointerUp", {
      clientX: 170,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(bubble.style.width).toBe(widthBefore);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_resizeHandleReturnUnder3pxDoesNotCommitWidth", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const handle = bubble.querySelector(".sidebar-bubble-resize-handle");
    if (!(handle instanceof HTMLElement)) throw new Error("resize handle missing");
    const widthBefore = bubble.style.width;
    dispatchPointer(handle, "pointerDown", { clientX: 170, clientY: 80, pointerId: 1 });
    dispatchPointer(handle, "pointerMove", {
      clientX: 175,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    dispatchPointer(handle, "pointerMove", {
      clientX: 171,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    dispatchPointer(handle, "pointerUp", {
      clientX: 171,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.style.width).toBe(widthBefore);
    expect(bubble.style.left).toBe("13px");
    const afterMove = await readCurrentScheduleDocument();
    expect(afterMove.bubbles?.[0]?.width).toBe(160);
    expect(afterMove.bubbles?.[0]?.dx).toBe(13);
    expect(afterMove.bubbles?.[0]?.dy).toBe(-40);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  });

  it("sidebarBubble_edgeAndCornerHitsAtScale1", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const right = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const top = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="top"]',
    );
    const corner = bubble.querySelector(
      '.sidebar-bubble-corner-hit[data-bubble-corner="top-right"]',
    );
    if (!(right instanceof HTMLElement)) throw new Error("right edge missing");
    if (!(top instanceof HTMLElement)) throw new Error("top edge missing");
    if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
    expect(right.style.width).toBe("6px");
    expect(right.style.right).toBe("-3.5px");
    expect(right.style.cursor).toBe("ew-resize");
    expect(top.style.height).toBe("6px");
    expect(top.style.cursor).toBe("grab");
    expect(corner.style.width).toBe("10px");
    expect(corner.style.height).toBe("10px");
    expect(corner.style.right).toBe("-5.5px");
    expect(corner.style.cursor).toBe("ew-resize");
    expect(bubble.querySelectorAll(".sidebar-bubble-edge-hit")).toHaveLength(4);
    expect(bubble.querySelectorAll(".sidebar-bubble-corner-hit")).toHaveLength(
      4,
    );
  }, 15000);

  it("sidebarBubble_selectedRightEdgeDragWidensWidth", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(bubble.style.left).toBe("12px");
    const before = await readCurrentScheduleDocument();
    expect(before.bubbles?.[0]?.width).toBe(160);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-40);
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("170px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  }, 15000);

  it("sidebarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "右辺で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("170px");
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(bubble.style.left).toBe("12px");
      expect(bubble.style.width).toBe("160px");
    });
    const undone = await readCurrentScheduleDocument();
    expect(undone.bubbles?.[0]?.width).toBe(160);
    expect(undone.bubbles?.[0]?.dx).toBe(12);
    expect(undone.bubbles?.[0]?.dy).toBe(-40);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  async function selectSmokeBubbleBody(bubble: HTMLElement) {
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  }

  it("sidebarBubble_selectedLeftEdgeDragKeepsRightEdge", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="left"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("left edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("2px");
    expect(bubble.style.width).toBe("170px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(2);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  }, 15000);

  it("sidebarBubble_selectedTopEdgeDragMovesLikeBody", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="top"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("top edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 90,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 90,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("22px");
    expect(bubble.style.width).toBe("160px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
  }, 15000);

  it("sidebarBubble_selectedBottomEdgeDragMovesLikeBody", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="bottom"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("bottom edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 90,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 90,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("22px");
    expect(bubble.style.width).toBe("160px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
  }, 15000);

  it("sidebarBubble_selectedTopRightCornerIgnoresVertical", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const corner = bubble.querySelector(
      '.sidebar-bubble-corner-hit[data-bubble-corner="top-right"]',
    );
    if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
    fireEvent.pointerDown(corner, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(corner, {
      clientX: 110,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(corner, {
      clientX: 110,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("170px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("sidebarBubble_selectedBottomRightCornerIgnoresVertical", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const corner = bubble.querySelector(
      '.sidebar-bubble-corner-hit[data-bubble-corner="bottom-right"]',
    );
    if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
    fireEvent.pointerDown(corner, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(corner, {
      clientX: 110,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(corner, {
      clientX: 110,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("170px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("sidebarBubble_selectedTopLeftCornerIgnoresVertical", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const corner = bubble.querySelector(
      '.sidebar-bubble-corner-hit[data-bubble-corner="top-left"]',
    );
    if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
    fireEvent.pointerDown(corner, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(corner, {
      clientX: 90,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(corner, {
      clientX: 90,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("2px");
    expect(bubble.style.width).toBe("170px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(2);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("sidebarBubble_selectedBottomLeftCornerIgnoresVertical", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const corner = bubble.querySelector(
      '.sidebar-bubble-corner-hit[data-bubble-corner="bottom-left"]',
    );
    if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
    fireEvent.pointerDown(corner, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(corner, {
      clientX: 90,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(corner, {
      clientX: 90,
      clientY: 100,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("2px");
    expect(bubble.style.width).toBe("170px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(2);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("sidebarBubble_nonLeftEdgeDragDoesNotResize", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("160px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("sidebarBubble_selectedLeftEdgeDragStopsAtWidth72", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    await selectSmokeBubbleBody(bubble);
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="left"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("left edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 200,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 200,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("100px");
    expect(bubble.style.width).toBe("72px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(72);
    expect(after.bubbles?.[0]?.dx).toBe(100);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("sidebarBubble_unselectedRightEdgeDragAt3pxMovesNotWidth", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await expectSelectedBubbleIds([]);
    fireEvent.pointerMove(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    fireEvent.pointerUp(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("15px");
    expect(bubble.style.width).toBe("160px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.dx).toBe(15);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("sidebarBubble_widthFloorKeepsFullText", async () => {
    const path = "/tmp/sidebar-bubbles/width-floor.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
    doc.bubbles = [
      {
        id: PRELOADED_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text: "あ".repeat(40),
      },
    ];
    await mountApp({ path, contents: JSON.stringify(doc) }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("あ".repeat(40)));
    await selectSmokeBubbleBody(bubble);
    const dyBefore = (await readCurrentScheduleDocument()).bubbles?.[0]?.dy;
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="left"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("left edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 200,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 200,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.width).toBe("72px");
    const textSpan = bubble.querySelector(".sidebar-bubble-text");
    expect(textSpan?.textContent).toBe("あ".repeat(40));
    expect(textSpan?.textContent).not.toContain("…");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(72);
    expect(after.bubbles?.[0]?.dy).toBe(dyBefore);
  }, 15000);

  it("sidebarBubble_dragAt2pxStaysUnselectedUntilUp", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    dispatchPointer(body, "pointerMove", {
      clientX: 82,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([]);
    dispatchPointer(body, "pointerUp", {
      clientX: 82,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  });

  it("sidebarBubble_dragAt3pxSelectsOnMove", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    await expectSelectedBubbleIds([]);
    dispatchPointer(body, "pointerMove", {
      clientX: 83,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    dispatchPointer(body, "pointerUp", {
      clientX: 83,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  });

  it("sidebarBubble_nonLeftPointerDoesNotSelect", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 2,
    });
    dispatchPointer(body, "pointerMove", {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    dispatchPointer(body, "pointerUp", {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("sidebarBubble_unselectedTailHitMatchesDrawnLine", async () => {
    await mountSmokeBubbleUnselected();
    const hit = document.querySelector(
      `.sidebar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
    );
    const drawn = drawnTailLine();
    if (hit == null || hit.tagName.toLowerCase() !== "line") {
      throw new Error("tail hit missing");
    }
    expect(hit.getAttribute("data-bubble-id")).toBe(PRELOADED_BUBBLE_ID);
    expect(hit.getAttribute("x1")).toBe(drawn.getAttribute("x1"));
    expect(hit.getAttribute("y1")).toBe(drawn.getAttribute("y1"));
    expect(hit.getAttribute("x2")).toBe(drawn.getAttribute("x2"));
    expect(hit.getAttribute("y2")).toBe(drawn.getAttribute("y2"));
    expect(hit.getAttribute("stroke-width")).toBe("1.5");
    expect(drawn.classList.contains("sidebar-bubble-tail")).toBe(true);
    expect(hit.classList.contains("sidebar-bubble-tail-hit")).toBe(true);
    expect(window.getComputedStyle(drawn).pointerEvents).toBe("none");
    expect(window.getComputedStyle(hit).pointerEvents).toBe("stroke");
    const grabbed = hit;
    dispatchPointer(hit, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    dispatchPointer(hit, "pointerMove", {
      clientX: 83,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    expect(
      document.querySelector(
        `.sidebar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
      ),
    ).toBe(grabbed);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(hit.getAttribute("stroke-width")).toBe("12");
  });

  it("sidebarBubble_unselectedTailReleaseSelects", async () => {
    await mountSmokeBubbleUnselected();
    const hit = tailHitLine(PRELOADED_BUBBLE_ID);
    dispatchPointer(hit, "pointerDown", {
      clientX: 40,
      clientY: 40,
      pointerId: 7,
    });
    await expectSelectedBubbleIds([]);
    expect(
      document.querySelectorAll(".sidebar-bubble-retarget-candidate"),
    ).toHaveLength(0);
    dispatchPointer(hit, "pointerUp", {
      clientX: 40,
      clientY: 40,
      pointerId: 7,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  });

  it("sidebarBubble_unselectedTailReleaseClearsPendingRetarget", async () => {
    await mountSmokeBubbleUnselected();
    const hit = tailHitLine(PRELOADED_BUBBLE_ID);
    dispatchPointer(hit, "pointerDown", {
      clientX: 40,
      clientY: 40,
      pointerId: 7,
    });
    dispatchPointer(hit, "pointerUp", {
      clientX: 40,
      clientY: 40,
      pointerId: 7,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    dispatchPointer(hit, "pointerMove", {
      clientX: 60,
      clientY: 40,
      pointerId: 7,
      bubbles: true,
    });
    expect(
      document.querySelectorAll(".sidebar-bubble-retarget-candidate").length,
    ).toBe(0);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  });

  it("sidebarBubble_unselectedTailDragAt3pxSelectsAndStays", async () => {
    await mountSmokeBubbleUnselected();
    const hit = tailHitLine(PRELOADED_BUBBLE_ID);
    dispatchPointer(hit, "pointerDown", { clientX: 40, clientY: 40, pointerId: 1 });
    dispatchPointer(hit, "pointerMove", {
      clientX: 43,
      clientY: 40,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(
      document.querySelectorAll(".sidebar-bubble-retarget-candidate").length,
    ).toBeGreaterThanOrEqual(1);
    dispatchPointer(hit, "pointerUp", {
      clientX: 43,
      clientY: 40,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_outsidePointerUpClearsOnRelease", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    dispatchPointer(body, "pointerUp", {
      clientX: 80,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    try {
      for (const button of [0, 2]) {
        await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
        dispatchPointer(outside, "pointerDown", {
          clientX: 10,
          clientY: 10,
          button,
          pointerId: 20 + button,
          bubbles: true,
        });
        await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
        dispatchPointer(outside, "pointerUp", {
          clientX: 10,
          clientY: 10,
          button,
          pointerId: 20 + button,
          bubbles: true,
        });
        await expectSelectedBubbleIds([]);
        dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
        dispatchPointer(body, "pointerUp", {
          clientX: 80,
          clientY: 80,
          pointerId: 1,
          bubbles: true,
        });
        await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
      }
    } finally {
      outside.remove();
    }
  });

  it("sidebarBubble_outsidePointerUpOnTailClassKeepsSelection", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    dispatchPointer(body, "pointerUp", {
      clientX: 80,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    const classNames = [
      "sidebar-bubble-tail-hit",
      "sidebar-bubble-retarget-hit",
      "sidebar-bubble-retarget-handle",
      "sidebar-bubble-retarget-candidate",
    ];
    const selectPreloaded = async () => {
      dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 99 });
      dispatchPointer(body, "pointerUp", {
        clientX: 80,
        clientY: 80,
        pointerId: 99,
        bubbles: true,
      });
      await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    };
    for (const className of classNames) {
      const detached = document.createElement("div");
      detached.className = className;
      document.body.appendChild(detached);
      try {
        for (const button of [0, 2]) {
          await selectPreloaded();
          dispatchPointer(detached, "pointerDown", {
            clientX: 10,
            clientY: 10,
            button,
            pointerId: 30 + button,
            bubbles: true,
          });
          await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
          dispatchPointer(detached, "pointerUp", {
            clientX: 10,
            clientY: 10,
            button,
            pointerId: 30 + button,
            bubbles: true,
          });
          const afterUp =
            className === "sidebar-bubble-retarget-candidate" ? [] : [PRELOADED_BUBBLE_ID];
          await expectSelectedBubbleIds(afterUp);
        }
      } finally {
        detached.remove();
      }
    }
  });

  it("sidebarBubble_dragReleaseOutsideKeepsSelection", async () => {
    await mountSmokeBubbleUnselected();
    const bubble = bubbleByText("既存の吹き出し");
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 17 });
    dispatchPointer(body, "pointerMove", {
      clientX: 83,
      clientY: 80,
      pointerId: 17,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    dispatchPointer(body, "pointerUp", {
      clientX: 83,
      clientY: 80,
      pointerId: 17,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  });

  it("sidebarUnselectedTail_staysDuringExplanationAndSelectDoesNotClearBand", async () => {
    await mountSmokeBubbleUnselected();
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "尾のまま",
      marks: [
        { bubbleId: PRELOADED_BUBBLE_ID, kind: "change", label: "注" },
      ],
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    const hit = document.querySelector(
      `.sidebar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
    );
    if (hit == null) throw new Error("tail hit missing");
    expect(hit.getAttribute("stroke-width")).toBe("1.5");
    expect(hit.hasAttribute("data-explanation-overlay")).toBe(true);
    const bubble = bubbleByText("既存の吹き出し");
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    dispatchPointer(body, "pointerUp", {
      clientX: 80,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    await waitFor(() => expect(hit.getAttribute("stroke-width")).toBe("12"));
  });

  it("sidebarUnselectedTail_hiddenWhenRowFiltered", async () => {
    await mountSmokeBubbleUnselected();
    expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(1);
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0),
    );
  });

  it("sidebarUnselectedTail_hiddenWhenRowCollapsed", async () => {
    const path = "/tmp/sidebar-bubbles/unselected-tail-collapsed-row.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
      return el;
    });
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    fireEvent.change(textarea, { target: { value: "行折りたたみ" } });
    pressKey(textarea, { key: "Enter" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(1),
    );
    const groupCollapse = screen
      .getAllByRole("button")
      .find((btn) => btn.getAttribute("aria-label") === "Gを折りたたむ");
    if (groupCollapse == null) {
      const fallback = screen
        .getAllByRole("button")
        .find((btn) => btn.getAttribute("aria-label")?.endsWith("を折りたたむ"));
      if (fallback == null) throw new Error("group collapse missing");
      fireEvent.click(fallback);
    } else {
      fireEvent.click(groupCollapse);
    }
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0),
    );
  });

  it("sidebarUnselectedTail_absentWhileCollapsed", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(1);
    expect(document.querySelectorAll(".sidebar-bubble-tail")).toHaveLength(1);
    fireEvent.click(
      bubble.querySelector('button[aria-label="吹き出しを畳む"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-tail")).toHaveLength(0);
    });
  });

  it("sidebarUnselectedTail_absentWhenBubblesHidden", async () => {
    await mountSmokeBubbleUnselected();
    await runMcpTool(MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0),
    );
  });

  it("sidebarUnselectedTail_omittedFromExportHtml", async () => {
    await mountSmokeBubbleUnselected();
    const doc = await readCurrentScheduleDocument();
    const bubble = doc.bubbles?.[0];
    if (bubble == null) throw new Error("bubble missing");
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    const task = parsed.document.categories[0]!.groups[0]!.tasks.find(
      (item) => item.name === "設計",
    );
    if (task == null) throw new Error("task missing");
    const html = buildScheduleHtml({
      title: "export-tail",
      tierLabel: "日表示",
      lineageName: null,
      visibleRows: [{ type: "task", task, y: 0 }],
      milestones: [],
      milestoneBandLayout: layoutMilestoneBand(
        [],
        [],
        new Set(),
        22,
        11,
        11,
        26,
        "export",
      ),
      links: [],
      timelineStart: new Date(Date.UTC(2026, 2, 26)),
      timelineEnd: new Date(Date.UTC(2026, 3, 10)),
      totalDays: 15,
      pxPerDay: 22,
      tier: "week",
      headerHeight: 40,
      rowHeight: 32,
      barHeight: 20,
      milestoneBandHeight: 0,
      milestoneLaneHeight: 26,
      milestoneDiamondSize: 11,
      milestoneFontSize: 11,
      labelScale: 1,
      today: "2026-04-02",
      memberCatalog: null,
      calendar: null,
      filterSummary: "",
      colorScheme: "light",
      showLightningLine: false,
      milestoneGuideLineIds: new Set(),
      bubbles: [bubble],
    });
    expect(html).not.toContain("sidebar-bubble-tail-hit");
    expect(html).toContain('stroke-width="1.5"');
  });

  it("sidebarUnselectedTail_strokeStays1_5AtScale2", async () => {
    localStorage.setItem(DISPLAY_SCALE_LS_KEY, "2");
    const path = "/tmp/sidebar-bubbles/unselected-tail-scale2.json";
    const parsedOneTask = parseScheduleText(scheduleJsonOneTaskWithChildBubble());
    if (!parsedOneTask.ok) throw new Error(parsedOneTask.message);
    const parentBubble = parsedOneTask.document.bubbles?.find(
      (item) => item.id === PRELOADED_BUBBLE_ID,
    );
    if (parentBubble == null) throw new Error("parent bubble missing");
    parentBubble.text = "既存の吹き出し";
    parsedOneTask.document.bubbles = [parentBubble];
    await mountApp(
      { path, contents: documentToJsonString(parsedOneTask.document) },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilSidebarTask("設計");
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue("--s")).toBe("2"),
    );
    const hit = await waitFor(() => tailHitLine(PRELOADED_BUBBLE_ID));
    expect(hit.getAttribute("stroke-width")).toBe("1.5");
    const bubble = bubbleByText("既存の吹き出し");
    const body = bodyElement(bubble);
    dispatchPointer(body, "pointerDown", { clientX: 80, clientY: 80, pointerId: 1 });
    dispatchPointer(body, "pointerUp", {
      clientX: 80,
      clientY: 80,
      pointerId: 1,
      bubbles: true,
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(hit.getAttribute("stroke-width")).toBe("24");
  });

  it("sidebarUnselectedTail_excludedFromMcpPng", async () => {
    await mountSmokeBubbleUnselected();
    const hit = tailHitLine(PRELOADED_BUBBLE_ID);
    const drawn = drawnTailLine();
    expect(shouldCaptureNodeForMcp(hit)).toBe(false);
    expect(shouldCaptureNodeForMcp(drawn)).toBe(true);
  });

  it("sidebarBubbleEdge_hiddenWhenRowFiltered", async () => {
    await mountSmokeBubbleUnselected();
    expect(document.querySelectorAll(".sidebar-bubble-edge-hit")).toHaveLength(4);
    expect(document.querySelectorAll(".sidebar-bubble-corner-hit")).toHaveLength(4);
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-edge-hit")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-corner-hit")).toHaveLength(0);
    });
  }, 15000);

  it("sidebarBubbleEdge_hiddenWhenRowCollapsed", async () => {
    await mountSmokeBubbleUnselected();
    expect(document.querySelectorAll(".sidebar-bubble-edge-hit")).toHaveLength(4);
    expect(document.querySelectorAll(".sidebar-bubble-corner-hit")).toHaveLength(4);
    const groupCollapse = screen
      .getAllByRole("button")
      .find((btn) => btn.getAttribute("aria-label") === "Gを折りたたむ");
    if (groupCollapse == null) {
      const fallback = screen
        .getAllByRole("button")
        .find((btn) => btn.getAttribute("aria-label")?.endsWith("を折りたたむ"));
      if (fallback == null) throw new Error("group collapse missing");
      fireEvent.click(fallback);
    } else {
      fireEvent.click(groupCollapse);
    }
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-edge-hit")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-corner-hit")).toHaveLength(0);
    });
  }, 15000);

  it("sidebarBubbleEdge_absentWhileCollapsed", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const right = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(right instanceof HTMLElement)) throw new Error("right edge missing");
    expect(right.style.width).toBe("6px");
    fireEvent.click(
      bubble.querySelector('button[aria-label="吹き出しを畳む"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-edge-hit")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-corner-hit")).toHaveLength(0);
    });
    fireEvent.click(screen.getByRole("button", { name: "吹き出しを展開" }));
    await waitFor(() => {
      const expanded = bubbleByText("既存の吹き出し");
      const edge = expanded.querySelector(
        '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
      );
      if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
      expect(edge.style.width).toBe("6px");
    });
  }, 15000);

  it("sidebarBubbleEdge_absentWhenBubblesHidden", async () => {
    await mountSmokeBubbleUnselected();
    await runMcpTool(MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-edge-hit")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-corner-hit")).toHaveLength(0);
    });
  }, 15000);

  it("sidebarBubbleEdge_omittedFromExportHtml", async () => {
    await mountSmokeBubbleUnselected();
    const doc = await readCurrentScheduleDocument();
    const bubble = doc.bubbles?.[0];
    if (bubble == null) throw new Error("bubble missing");
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    const task = parsed.document.categories[0]!.groups[0]!.tasks.find(
      (item) => item.name === "設計",
    );
    if (task == null) throw new Error("task missing");
    const html = buildScheduleHtml({
      title: "export-edge",
      tierLabel: "日表示",
      lineageName: null,
      visibleRows: [{ type: "task", task, y: 0 }],
      milestones: [],
      milestoneBandLayout: layoutMilestoneBand(
        [],
        [],
        new Set(),
        22,
        11,
        11,
        26,
        "export",
      ),
      links: [],
      timelineStart: new Date(Date.UTC(2026, 2, 26)),
      timelineEnd: new Date(Date.UTC(2026, 3, 10)),
      totalDays: 15,
      pxPerDay: 22,
      tier: "week",
      headerHeight: 40,
      rowHeight: 32,
      barHeight: 20,
      milestoneBandHeight: 0,
      milestoneLaneHeight: 26,
      milestoneDiamondSize: 11,
      milestoneFontSize: 11,
      labelScale: 1,
      today: "2026-04-02",
      memberCatalog: null,
      calendar: null,
      filterSummary: "",
      colorScheme: "light",
      showLightningLine: false,
      milestoneGuideLineIds: new Set(),
      bubbles: [bubble],
    });
    expect(html).not.toContain("sidebar-bubble-edge-hit");
    expect(html).toContain("既存の吹き出し");
  }, 15000);

  it("sidebarBubbleEdge_excludedFromMcpPng", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(shouldCaptureNodeForMcp(edge)).toBe(false);
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
  }, 15000);

  it("sidebarBubbleEdge_hitIs12pxAndCorner20pxAtScale2", async () => {
    localStorage.setItem(DISPLAY_SCALE_LS_KEY, "2");
    const path = "/tmp/sidebar-bubbles/edge-scale2.json";
    const parsedOneTask = parseScheduleText(scheduleJsonOneTaskWithChildBubble());
    if (!parsedOneTask.ok) throw new Error(parsedOneTask.message);
    const parentBubble = parsedOneTask.document.bubbles?.find(
      (item) => item.id === PRELOADED_BUBBLE_ID,
    );
    if (parentBubble == null) throw new Error("parent bubble missing");
    parentBubble.text = "既存の吹き出し";
    parsedOneTask.document.bubbles = [parentBubble];
    await mountApp(
      { path, contents: documentToJsonString(parsedOneTask.document) },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilSidebarTask("設計");
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue("--s")).toBe("2"),
    );
    const bubble = bubbleByText("既存の吹き出し");
    const right = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const corner = bubble.querySelector(
      '.sidebar-bubble-corner-hit[data-bubble-corner="top-right"]',
    );
    if (!(right instanceof HTMLElement)) throw new Error("right edge missing");
    if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
    expect(right.style.width).toBe("12px");
    expect(right.style.right).toBe("-6.5px");
    expect(corner.style.width).toBe("20px");
    expect(corner.style.height).toBe("20px");
    expect(corner.style.right).toBe("-10.5px");
  }, 15000);

  it("sidebarBubble_textPointerDoesNotSelect", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(getComputedStyle(text).userSelect).toBe("none");
    expect(bubble.style.left).toBe("12px");
    expect(selectElementText(text)).toBe("既存の吹き出し");
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    text.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(true);

    fireEvent.pointerDown(text, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerMove(text, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(text, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    expect(bubble.style.left).toBe("12px");
    const afterRight = await readCurrentScheduleDocument();
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-40);
    expect(afterRight.bubbles?.[0]?.width).toBe(160);

    expect(selectElementText(text)).toBe("既存の吹き出し");
    fireEvent.pointerDown(text, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerMove(text, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerUp(text, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    expect(bubble.style.left).toBe("15px");
    const afterLeft = await readCurrentScheduleDocument();
    expect(afterLeft.bubbles?.[0]?.dx).toBe(15);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-40);
    expect(afterLeft.bubbles?.[0]?.width).toBe(160);
    expect(screen.queryByText("スケジュールの JSON は、1つだけドロップしてください。")).toBeNull();
  });

  it("sidebarBubble_edgePointerDoesNotSelect", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("既存の吹き出し");
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
    expect(getComputedStyle(edge).userSelect).toBe("none");
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    edge.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(true);

    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("160px");
    const afterRight = await readCurrentScheduleDocument();
    expect(afterRight.bubbles?.[0]?.width).toBe(160);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-40);

    expect(selectElementText(text)).toBe("既存の吹き出し");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("170px");
    const afterLeft = await readCurrentScheduleDocument();
    expect(afterLeft.bubbles?.[0]?.width).toBe(170);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-40);
  });

  it("sidebarBubble_tailPointerDoesNotSelect", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const tail = tailHitLine(PRELOADED_BUBBLE_ID);
    expect(getComputedStyle(tail).userSelect).toBe("none");
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    tail.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(true);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("既存の吹き出し");

    fireEvent.pointerDown(tail, {
      clientX: 40,
      clientY: 40,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerMove(tail, {
      clientX: 40,
      clientY: 40,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(tail, {
      clientX: 40,
      clientY: 40,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    const afterRight = await readCurrentScheduleDocument();
    expect(afterRight.bubbles?.[0]?.text).toBe("既存の吹き出し");
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-40);
    expect(afterRight.bubbles?.[0]?.width).toBe(160);

    expect(selectElementText(text)).toBe("既存の吹き出し");
    fireEvent.pointerDown(tail, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    const afterLeft = await readCurrentScheduleDocument();
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.text).toBe("既存の吹き出し");
  });

  it("sidebarBubble_editorKeepsTextSelection", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    fireEvent.pointerDown(text, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(text, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    pressKey(document.body, { key: "Enter" });
    const textarea = bubble.querySelector(".sidebar-bubble-textarea");
    if (!(textarea instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
    expect(textarea.value).toBe("既存の吹き出し");
    expect(getComputedStyle(textarea).userSelect).toBe("text");
    textarea.setSelectionRange(0, 7);
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(7);
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    textarea.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(false);

    fireEvent.pointerDown(textarea, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(7);
    fireEvent.pointerMove(textarea, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(textarea, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(7);

    fireEvent.pointerDown(textarea, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 3,
      bubbles: true,
    });
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(7);
    fireEvent.pointerMove(textarea, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 3,
      bubbles: true,
    });
    fireEvent.pointerUp(textarea, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 3,
      bubbles: true,
    });
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(7);
  });

  it("sidebarBubble_textDragStartDoesNotOpenDropError", async () => {
    const bubble = await mountSmokeBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("既存の吹き出し");
    const dragStart = new Event("dragstart", { bubbles: true, cancelable: true });
    text.dispatchEvent(dragStart);
    expect(dragStart.defaultPrevented).toBe(true);
    expect(window.getSelection()?.toString()).toBe("既存の吹き出し");
    fireEvent.pointerDown(text, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    expect(screen.queryByText("スケジュールの JSON は、1つだけドロップしてください。")).toBeNull();
  });

  it("searchInput_keepsTextSelection", async () => {
    await mountSmokeBubbleUnselected();
    const input = document.querySelector(".search-input");
    if (!(input instanceof HTMLInputElement)) throw new Error("search input missing");
    expect(getComputedStyle(input).userSelect).toBe("text");
    fireEvent.change(input, { target: { value: "設計" } });
    input.setSelectionRange(0, 2);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(2);
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    input.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(false);

    fireEvent.pointerDown(input, {
      clientX: 20,
      clientY: 20,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(2);
    fireEvent.pointerMove(input, {
      clientX: 20,
      clientY: 20,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(input, {
      clientX: 20,
      clientY: 20,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(2);

    fireEvent.pointerDown(input, {
      clientX: 20,
      clientY: 20,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(2);
    fireEvent.pointerMove(input, {
      clientX: 20,
      clientY: 20,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(input, {
      clientX: 20,
      clientY: 20,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(2);
  });

  it("searchInput_copyAndPasteKeepSelection", async () => {
    await mountSmokeBubbleUnselected();
    const input = document.querySelector(".search-input");
    if (!(input instanceof HTMLInputElement)) throw new Error("search input missing");
    fireEvent.change(input, { target: { value: "設計" } });
    input.setSelectionRange(0, 2);
    const copyEvent = new Event("copy", { bubbles: true, cancelable: true });
    input.dispatchEvent(copyEvent);
    expect(copyEvent.defaultPrevented).toBe(false);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(2);
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true });
    input.dispatchEvent(pasteEvent);
    expect(pasteEvent.defaultPrevented).toBe(false);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(2);
  });

  it("rowNameDialog_keepsNameSelection", async () => {
    const path = "/tmp/sidebar-bubbles/row-name-selection.json";
    await mountApp({ path, contents: scheduleJsonOneTaskWithChildBubble() }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const categoryRow = screen.getByText("C").closest(".sidebar-row");
    if (!(categoryRow instanceof HTMLElement)) throw new Error("category row missing");
    fireEvent.doubleClick(categoryRow);
    const nameInput = await waitFor(() => {
      const input = document.querySelector("#hierarchyName");
      if (!(input instanceof HTMLInputElement)) throw new Error("hierarchy name missing");
      return input;
    });
    expect(nameInput.value).toBe("C");
    await waitFor(() => {
      expect(nameInput.selectionStart).toBe(0);
      expect(nameInput.selectionEnd).toBe(1);
    });
    expect(getComputedStyle(nameInput).userSelect).toBe("text");
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    nameInput.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(false);

    fireEvent.pointerDown(nameInput, {
      clientX: 20,
      clientY: 20,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(nameInput.selectionStart).toBe(0);
    expect(nameInput.selectionEnd).toBe(1);
    expect(nameInput.value).toBe("C");
    fireEvent.pointerMove(nameInput, {
      clientX: 20,
      clientY: 20,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(nameInput, {
      clientX: 20,
      clientY: 20,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(nameInput.selectionStart).toBe(0);
    expect(nameInput.selectionEnd).toBe(1);
    expect(nameInput.value).toBe("C");

    fireEvent.pointerDown(nameInput, {
      clientX: 20,
      clientY: 20,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(nameInput.selectionStart).toBe(0);
    expect(nameInput.selectionEnd).toBe(1);
    expect(nameInput.value).toBe("C");
    fireEvent.pointerMove(nameInput, {
      clientX: 20,
      clientY: 20,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(nameInput, {
      clientX: 20,
      clientY: 20,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    expect(nameInput.selectionStart).toBe(0);
    expect(nameInput.selectionEnd).toBe(1);
    expect(nameInput.value).toBe("C");
  });

  it("explanationBanner_pointerDoesNotSelectText", async () => {
    await mountSmokeBubbleUnselected();
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "右辺で消える",
    });
    const bannerText = screen.getByText("説明を表示しています");
    expect(getComputedStyle(bannerText).userSelect).toBe("none");
    expect(selectElementText(bannerText)).toBe("説明を表示しています");
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    bannerText.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(true);

    fireEvent.pointerDown(bannerText, {
      clientX: 8,
      clientY: 8,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    fireEvent.pointerMove(bannerText, {
      clientX: 8,
      clientY: 8,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(bannerText, {
      clientX: 8,
      clientY: 8,
      button: 2,
      pointerId: 1,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");

    expect(selectElementText(bannerText)).toBe("説明を表示しています");
    fireEvent.pointerDown(bannerText, {
      clientX: 8,
      clientY: 8,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");

    const summary = document.querySelector(".explanation-banner-summary");
    if (!(summary instanceof HTMLElement)) throw new Error("summary missing");
    expect(summary.textContent).toBe("右辺で消える");
    expect(getComputedStyle(summary).userSelect).toBe("none");
    expect(selectElementText(summary)).toBe("右辺で消える");
    fireEvent.pointerDown(summary, {
      clientX: 8,
      clientY: 8,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
  });

  it("sidebarBubble_editEdgePressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const edge = bubble.querySelector(
        '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
      );
      if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(edge, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(edge, {
        clientX: 80,
        clientY: 80,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(edge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editTailPressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const tail = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
        );
        if (el == null) throw new Error("tail hit missing");
        return el;
      });
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(tail, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerMove(tail, {
        clientX: 110,
        clientY: 110,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(tail, {
        clientX: 110,
        clientY: 110,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(tail, {
        button,
        bubbles: true,
        clientX: 110,
        clientY: 110,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  function readDesignTaskAnchorX(): number {
    const timelineBody = document.querySelector(".timeline-body");
    if (!(timelineBody instanceof HTMLElement)) {
      throw new Error("timeline-body missing");
    }
    const raw = timelineBody.getAttribute("data-timeline-task-anchors");
    if (raw == null) {
      throw new Error("data-timeline-task-anchors missing");
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("data-timeline-task-anchors is not an array");
    }
    const anchor = (parsed as { id: string; x: number }[]).find(
      (entry) => entry.id === TASK_DESIGN,
    );
    if (anchor == null) {
      throw new Error("design anchor missing");
    }
    return anchor.x;
  }

  it("sidebarBubble_editUndoPointerDownClickUndoesOneStep", async () => {
    const typed = "既存の吹き出し追記";
    let observedCommitPointerDown: PointerEvent | undefined;
    const onObservedPointerDown = (event: Event) => {
      observedCommitPointerDown = event as PointerEvent;
    };
    document.addEventListener("pointerdown", onObservedPointerDown, true);
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    const undo = screen.getByRole("button", { name: "取り消し" });
    fireEvent.pointerDown(undo, {
      button: 0,
      bubbles: true,
      cancelable: true,
      pointerId: 1,
    });
    if (observedCommitPointerDown == null) {
      throw new Error("pointerdown listener missing");
    }
    expect(observedCommitPointerDown.defaultPrevented).toBe(false);
    document.removeEventListener("pointerdown", onObservedPointerDown, true);
    fireEvent.click(undo);
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== "既存の吹き出し") {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("既存の吹き出し");
    expect(shell.classList.contains("selected")).toBe(true);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editTodayPointerDownClickScrollsAndCommits", async () => {
    const typed = "既存の吹き出し追記";
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    const designAnchorXAtScroll800 = -352;
    const designAnchorXAfterTodayFromScroll800 = -268;
    let observedCommitPointerDown: PointerEvent | undefined;
    const onObservedPointerDown = (event: Event) => {
      observedCommitPointerDown = event as PointerEvent;
    };
    document.addEventListener("pointerdown", onObservedPointerDown, true);
    const bubble = await mountOneTaskBubbleUnselected();
    await runMcpTool(MCP_TOOL_SET_VIEW, { scrollX: 800, scrollY: 0 });
    await waitFor(() => {
      expect(readDesignTaskAnchorX()).toBe(designAnchorXAtScroll800);
    });
    expect(designAnchorXAtScroll800).not.toBe(designAnchorXAfterTodayFromScroll800);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    expect(readDesignTaskAnchorX()).toBe(designAnchorXAtScroll800);
    expect(designAnchorXAtScroll800).not.toBe(designAnchorXAfterTodayFromScroll800);
    const today = screen.getByRole("button", { name: "今日" });
    fireEvent.pointerDown(today, {
      button: 0,
      bubbles: true,
      cancelable: true,
      pointerId: 1,
    });
    if (observedCommitPointerDown == null) {
      throw new Error("pointerdown listener missing");
    }
    expect(observedCommitPointerDown.defaultPrevented).toBe(false);
    document.removeEventListener("pointerdown", onObservedPointerDown, true);
    fireEvent.click(today);
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
    expect(shell.classList.contains("selected")).toBe(true);
    await waitFor(() => {
      expect(readDesignTaskAnchorX()).toBe(designAnchorXAfterTodayFromScroll800);
    });
  });

  it("sidebarBubble_editDiffStripHandleClickOpensDiffAndCommits", async () => {
    const path = "/tmp/sidebar-bubbles/edit-diff-strip-handle.json";
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    let observedCommitPointerDown: PointerEvent | undefined;
    const onObservedPointerDown = (event: Event) => {
      observedCommitPointerDown = event as PointerEvent;
    };
    document.addEventListener("pointerdown", onObservedPointerDown, true);
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));

    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!el) throw new Error("bubble missing");
      return el as HTMLElement;
    });
    const textarea = within(bubble).getByRole("textbox", { hidden: true });
    if (!(textarea instanceof HTMLTextAreaElement)) {
      throw new Error("textarea missing");
    }
    fireEvent.change(textarea, { target: { value: "編集中の差分帯" } });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^差分$/ })).toBeInTheDocument();
    });

    const diffHandle = screen.getByRole("button", { name: /^差分$/ });
    fireEvent.pointerDown(diffHandle, {
      button: 0,
      bubbles: true,
      cancelable: true,
      pointerId: 1,
    });
    if (observedCommitPointerDown == null) {
      throw new Error("pointerdown listener missing");
    }
    expect(observedCommitPointerDown.defaultPrevented).toBe(false);

    const handleForClick = await waitFor(() =>
      screen.getByRole("button", { name: /^差分$/ }),
    );
    fireEvent.click(handleForClick, { bubbles: true, cancelable: true });

    expect(screen.getByRole("region", { name: "差分" })).toBeInTheDocument();
    expect(document.querySelector(".diff-strip-handle")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    expect(bubble.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(within(bubble).getByText("編集中の差分帯")).toBeInTheDocument();
    document.removeEventListener("pointerdown", onObservedPointerDown, true);
  });

  it("sidebarBubble_editOutsidePressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const today = screen.getByRole("button", { name: "今日" });
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(today, {
        clientX: 8,
        clientY: 8,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(today, {
        clientX: 8,
        clientY: 8,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(today, { button, bubbles: true, clientX: 8, clientY: 8 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(today.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editHidesHandleAndDoesNotMoveFocus", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    expect(document.querySelectorAll(".sidebar-bubble-retarget-handle")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
    expect(
      document.querySelector(
        `.sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
      ),
    ).not.toBeNull();
    const today = screen.getByRole("button", { name: "今日" });
    fireEvent.pointerDown(today, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 1,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(today, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.click(today, { button: 0, bubbles: true, clientX: 8, clientY: 8 });
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    const active = document.activeElement;
    expect(active?.classList.contains("search-input")).toBe(false);
    if (active instanceof Element) {
      expect(active.closest(".sidebar-row")).toBeNull();
      expect(active.closest(".sidebar-bubble")).toBeNull();
    }
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editOtherBubblePressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    const OTHER_BUBBLE_ID = "f1000001-0000-4000-8000-000000000098";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const path = "/tmp/sidebar-bubbles/edit-other-bubble.json";
      const parsed = parseScheduleText(scheduleJsonWithRowBubble("既存の吹き出し"));
      if (!parsed.ok) throw new Error(parsed.message);
      const doc = structuredClone(parsed.document) as ScheduleDocument;
      doc.bubbles = [
        ...(doc.bubbles ?? []),
        {
          id: OTHER_BUBBLE_ID,
          target: { kind: "row", id: TASK_DESIGN },
          attach: { side: "right", ratio: 0.5 },
          dx: 200,
          dy: -40,
          width: 160,
          text: "別の吹き出し",
        },
      ];
      await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
      await waitForMcpScreenBridgeReady();
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
      const otherBubble = await waitFor(() => bubbleByText("別の吹き出し"));
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
      if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
      const otherLeftBefore = otherBubble.style.left;
      const otherTopBefore = otherBubble.style.top;
      const otherWidthBefore = otherBubble.style.width;
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(otherBody, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(otherBody, {
        clientX: 80,
        clientY: 80,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(otherBody, {
        button,
        bubbles: true,
        clientX: 80,
        clientY: 80,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${OTHER_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("other shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== "別の吹き出し") {
          throw new Error("other text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(otherAfter.classList.contains("selected")).toBe(false);
      expect(otherAfter.querySelector(".sidebar-bubble-text")?.textContent).toBe("別の吹き出し");
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editSecondRowClickSelectsRow", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const bubble = await mountOneTaskBubbleUnselected();
    const designRow = sidebarTaskRow("設計");
    expect(designRow.classList.contains("selected")).toBe(false);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    fireEvent.pointerDown(designRow, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 1,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(designRow, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.click(designRow, { button: 0, bubbles: true, clientX: 8, clientY: 8 });
    const shell = document.querySelector(
      `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
    );
    if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
    expect(designRow.classList.contains("selected")).toBe(false);
    expect(designRow.getAttribute("aria-selected")).toBe("false");
    fireEvent.pointerDown(designRow, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 1,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(designRow, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.click(designRow, { button: 0, bubbles: true, clientX: 8, clientY: 8 });
    expect(designRow.classList.contains("selected")).toBe(true);
    expect(designRow.getAttribute("aria-selected")).toBe("true");
  });

  it("sidebarBubble_editOtherRowPressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const designRow = sidebarTaskRow("設計");
      expect(designRow.classList.contains("selected")).toBe(false);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(designRow, {
        clientX: 8,
        clientY: 8,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(designRow, {
        clientX: 8,
        clientY: 8,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(designRow, { button, bubbles: true, clientX: 8, clientY: 8 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editEdgeDragDoesNotMove", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const edge = bubble.querySelector(
        '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
      );
      if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(edge, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerMove(edge, {
        clientX: 110,
        clientY: 110,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(edge, {
        clientX: 110,
        clientY: 110,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(edge, {
        button,
        bubbles: true,
        clientX: 110,
        clientY: 110,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editEdgeContextMenuDoesNotOpen", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 80,
      clientY: 80,
      button: 2,
      buttons: 2,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 80,
      clientY: 80,
      button: 2,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.contextMenu(edge, {
      button: 2,
      clientX: 80,
      clientY: 80,
      bubbles: true,
      cancelable: true,
    });
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
      true,
    );
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editReeditTextareaContextMenuNotPrevented", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.click(edge, {
      button: 0,
      bubbles: true,
      clientX: 80,
      clientY: 80,
    });
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      if (el.querySelectorAll(".sidebar-bubble-textarea").length !== 0) {
        throw new Error("textarea pending");
      }
      return el;
    });
    const bodyAfter = shell.querySelector(".sidebar-bubble-body");
    if (!(bodyAfter instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(bodyAfter);
    const textarea2 = await waitFor(() => {
      const el = shell.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    const menuEvent = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      button: 2,
    });
    textarea2.dispatchEvent(menuEvent);
    expect(menuEvent.defaultPrevented).toBe(false);
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
  });

  it("sidebarBubble_editOutsidePressUnchangedTextLeavesUndoDisabled", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const today = screen.getByRole("button", { name: "今日" });
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(today, {
        clientX: 8,
        clientY: 8,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(today, {
        clientX: 8,
        clientY: 8,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(today, { button, bubbles: true, clientX: 8, clientY: 8 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("既存の吹き出し");
      expect(shell.classList.contains("selected")).toBe(true);
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
    }
  });

  it("sidebarBubble_editTextareaPressKeepsEditing", async () => {
    const typed = "既存の吹き出し追記";
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    fireEvent.pointerDown(textarea, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(textarea, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerDown(textarea, {
      clientX: 80,
      clientY: 80,
      button: 2,
      buttons: 2,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(textarea, {
      clientX: 80,
      clientY: 80,
      button: 2,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
    });
    const shell = document.querySelector(
      `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
    );
    if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
    expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect(textarea.value).toBe(typed);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
  });

  it("sidebarBubble_editTopEdgePressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const topEdge = bubble.querySelector(
        '.sidebar-bubble-edge-hit[data-bubble-edge="top"]',
      );
      if (!(topEdge instanceof HTMLElement)) throw new Error("top edge missing");
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(topEdge, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(topEdge, {
        clientX: 80,
        clientY: 80,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(topEdge, {
        button,
        bubbles: true,
        clientX: 80,
        clientY: 80,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(topEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editCornerPressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const corner = bubble.querySelector(
        '.sidebar-bubble-corner-hit[data-bubble-corner="top-right"]',
      );
      if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(corner, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(corner, {
        clientX: 80,
        clientY: 80,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(corner, {
        button,
        bubbles: true,
        clientX: 80,
        clientY: 80,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(corner.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editBottomEdgePressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const bottomEdge = bubble.querySelector(
        '.sidebar-bubble-edge-hit[data-bubble-edge="bottom"]',
      );
      if (!(bottomEdge instanceof HTMLElement)) throw new Error("bottom edge missing");
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(bottomEdge, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(bottomEdge, {
        clientX: 80,
        clientY: 80,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(bottomEdge, {
        button,
        bubbles: true,
        clientX: 80,
        clientY: 80,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(bottomEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editShellPressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountOneTaskBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const shellTarget = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(shellTarget instanceof HTMLElement)) throw new Error("shell missing");
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(shellTarget, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(shellTarget, {
        clientX: 80,
        clientY: 80,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(shellTarget, {
        button,
        bubbles: true,
        clientX: 80,
        clientY: 80,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editOtherBubbleTextPressCommitsAndKeepsSelection", async () => {
    const typed = "既存の吹き出し追記";
    const OTHER_BUBBLE_ID = "f1000001-0000-4000-8000-000000000098";
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const path = "/tmp/sidebar-bubbles/edit-other-bubble-text.json";
      const parsed = parseScheduleText(scheduleJsonWithRowBubble("既存の吹き出し"));
      if (!parsed.ok) throw new Error(parsed.message);
      const doc = structuredClone(parsed.document) as ScheduleDocument;
      doc.bubbles = [
        ...(doc.bubbles ?? []),
        {
          id: OTHER_BUBBLE_ID,
          target: { kind: "row", id: TASK_DESIGN },
          attach: { side: "right", ratio: 0.5 },
          dx: 200,
          dy: -40,
          width: 160,
          text: "別の吹き出し",
        },
      ];
      await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
      await waitForMcpScreenBridgeReady();
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
      const otherBubble = await waitFor(() => bubbleByText("別の吹き出し"));
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: typed } });
      const otherText = otherBubble.querySelector(".sidebar-bubble-text");
      if (!(otherText instanceof HTMLElement)) throw new Error("other text missing");
      const otherLeftBefore = otherBubble.style.left;
      const otherTopBefore = otherBubble.style.top;
      const otherWidthBefore = otherBubble.style.width;
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(otherText, {
        clientX: 80,
        clientY: 80,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(otherText, {
        clientX: 80,
        clientY: 80,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(otherText, {
        button,
        bubbles: true,
        clientX: 80,
        clientY: 80,
      });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `[data-bubble-id="${OTHER_BUBBLE_ID}"].sidebar-bubble`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("other shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== "別の吹き出し") {
          throw new Error("other text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(otherAfter.classList.contains("selected")).toBe(false);
      expect(otherAfter.querySelector(".sidebar-bubble-text")?.textContent).toBe("別の吹き出し");
      expect(shell.style.left).toBe("12px");
      expect(shell.style.top).toBe("40px");
      expect(shell.style.width).toBe("160px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      const undo = screen.getByRole("button", { name: "取り消し" });
      expect(undo).toBeEnabled();
      fireEvent.click(undo);
      await waitFor(() => {
        const restored = document.querySelector(
          `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
        );
        expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          "既存の吹き出し",
        );
      });
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    }
  });

  it("sidebarBubble_editOutsidePressOnBlankTextRestoresOriginal", async () => {
    for (const button of [0, 2] as const) {
      for (const blankValue of ["   ", ""] as const) {
        cleanup();
        localStorage.clear();
        const bubble = await mountOneTaskBubbleUnselected();
        const body = bubble.querySelector(".sidebar-bubble-body");
        if (!(body instanceof HTMLElement)) throw new Error("body missing");
        fireEvent.doubleClick(body);
        const textarea = await waitFor(() => {
          const el = bubble.querySelector(".sidebar-bubble-textarea");
          if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
          return el;
        });
        fireEvent.change(textarea, { target: { value: blankValue } });
        const today = screen.getByRole("button", { name: "今日" });
        const buttons = button === 0 ? 1 : 2;
        fireEvent.pointerDown(today, {
          clientX: 8,
          clientY: 8,
          button,
          buttons,
          pointerId: 1,
          bubbles: true,
        });
        fireEvent.pointerUp(today, {
          clientX: 8,
          clientY: 8,
          button,
          buttons: 0,
          pointerId: 1,
          bubbles: true,
        });
        fireEvent.click(today, { button, bubbles: true, clientX: 8, clientY: 8 });
        const shell = await waitFor(() => {
          const el = document.querySelector(
            `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("shell missing");
          return el;
        });
        expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
        expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("既存の吹き出し");
        expect(shell.classList.contains("selected")).toBe(true);
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(shell.style.left).toBe("12px");
        expect(shell.style.top).toBe("40px");
        expect(shell.style.width).toBe("160px");
      }
    }
  });

  it("sidebarBubble_editEnterCommitsChangedText", async () => {
    const typed = "既存の吹き出し追記";
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    pressKey(textarea, { key: "Enter" });
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editCtrlEnterCommitsChangedText", async () => {
    const typed = "既存の吹き出し追記";
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    pressKey(textarea, { key: "Enter", ctrlKey: true });
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editMetaEnterCommitsChangedText", async () => {
    const typed = "既存の吹き出し追記";
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    pressKey(textarea, { key: "Enter", metaKey: true });
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(typed);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editEscapeRestoresOriginalText", async () => {
    const typed = "既存の吹き出し追記";
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    pressKey(textarea, { key: "Escape" });
    const shell = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== "既存の吹き出し") {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("既存の吹き出し");
    expect(shell.classList.contains("selected")).toBe(true);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editImeEnterKeepsEditing", async () => {
    const typed = "既存の吹き出し追記";
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    const composingEnter = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(composingEnter, "isComposing", { value: true });
    textarea.dispatchEvent(composingEnter);
    expect(bubble.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect((bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement).value).toBe(
      typed,
    );
    const imeEnter = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
      keyCode: 229,
    });
    textarea.dispatchEvent(imeEnter);
    expect(bubble.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect((bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement).value).toBe(
      typed,
    );
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(bubble.classList.contains("selected")).toBe(true);
  });

  const EDIT_OTHER_BUBBLE_ID = "f1000001-0000-4000-8000-000000000098";

  async function mountTwoSidebarBubblesForEdit() {
    const path = "/tmp/sidebar-bubbles/edit-two-bubbles.json";
    const parsed = parseScheduleText(scheduleJsonWithRowBubble("既存の吹き出し"));
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    doc.bubbles = [
      ...(doc.bubbles ?? []),
      {
        id: EDIT_OTHER_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right", ratio: 0.5 },
        dx: 200,
        dy: -40,
        width: 160,
        text: "別の吹き出し",
      },
    ];
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    const otherBubble = await waitFor(() => bubbleByText("別の吹き出し"));
    return { bubble, otherBubble };
  }

  async function sidebarBubbleCommitEditedTextViaRightEdge(
    bubble: HTMLElement,
    typed: string,
    pointerModifiers: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean } = {},
  ) {
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 1,
      bubbles: true,
      ...pointerModifiers,
    });
    fireEvent.pointerUp(edge, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
      ...pointerModifiers,
    });
    fireEvent.click(edge, {
      button: 0,
      bubbles: true,
      clientX: 80,
      clientY: 80,
      ...pointerModifiers,
    });
    return waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
        throw new Error("text pending");
      }
      return el;
    });
  }

  it("sidebarBubble_editOtherToggleKeepsEditingAndCollapses", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const { bubble, otherBubble } = await mountTwoSidebarBubblesForEdit();
    const otherToggle = otherBubble.querySelector(".sidebar-bubble-toggle");
    if (!(otherToggle instanceof HTMLElement)) throw new Error("other toggle missing");
    expect(otherToggle.textContent).toBe("−");
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: typed } });
    expect(bubble.querySelector(".sidebar-bubble-toggle")).toBeNull();
    fireEvent.pointerDown(otherToggle, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 1,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect((bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement).value).toBe(
      typed,
    );
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    fireEvent.pointerUp(otherToggle, {
      clientX: 8,
      clientY: 8,
      button: 0,
      buttons: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.click(otherToggle, { button: 0, bubbles: true, clientX: 8, clientY: 8 });
    expect(bubble.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect((bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement).value).toBe(
      typed,
    );
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    const otherMarker = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${EDIT_OTHER_BUBBLE_ID}"].sidebar-bubble-collapsed-marker`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("other collapsed marker missing");
      return el;
    });
    expect(otherMarker.textContent).toBe("+");
    expect(otherMarker.getAttribute("aria-expanded")).toBe("false");
    expect(
      document.querySelector(
        `[data-bubble-id="${EDIT_OTHER_BUBBLE_ID}"] .sidebar-bubble-body`,
      ),
    ).toBeNull();
  });

  it("sidebarBubble_editShiftEdgePressCommitsSingleSelection", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const { bubble, otherBubble } = await mountTwoSidebarBubblesForEdit();
    const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
    if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
    fireEvent.pointerDown(otherBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(otherBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 0,
      pointerId: 2,
      bubbles: true,
    });
    await waitFor(() => {
      expect(otherBubble.classList.contains("selected")).toBe(true);
    });
    await expectSelectedBubbleIds([EDIT_OTHER_BUBBLE_ID]);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
    });
    const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: typed } });
    const shell = await sidebarBubbleCommitEditedTextViaRightEdge(bubble, typed, {
      shiftKey: true,
    });
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    expect(edge?.classList.contains("selected")).toBe(false);
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(otherBubble.classList.contains("selected")).toBe(false);
    expect(document.querySelectorAll(".sidebar-bubble.selected")).toHaveLength(1);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editCtrlEdgePressCommitsSingleSelection", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const { bubble, otherBubble } = await mountTwoSidebarBubblesForEdit();
    const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
    if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
    fireEvent.pointerDown(otherBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(otherBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 0,
      pointerId: 2,
      bubbles: true,
    });
    await waitFor(() => {
      expect(otherBubble.classList.contains("selected")).toBe(true);
    });
    await expectSelectedBubbleIds([EDIT_OTHER_BUBBLE_ID]);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
    });
    const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: typed } });
    const shell = await sidebarBubbleCommitEditedTextViaRightEdge(bubble, typed, {
      ctrlKey: true,
    });
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    expect(edge?.classList.contains("selected")).toBe(false);
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(otherBubble.classList.contains("selected")).toBe(false);
    expect(document.querySelectorAll(".sidebar-bubble.selected")).toHaveLength(1);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_editMetaEdgePressCommitsSingleSelection", async () => {
    const typed = "既存の吹き出し追記";
    cleanup();
    localStorage.clear();
    const { bubble, otherBubble } = await mountTwoSidebarBubblesForEdit();
    const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
    if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
    fireEvent.pointerDown(otherBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(otherBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 0,
      pointerId: 2,
      bubbles: true,
    });
    await waitFor(() => {
      expect(otherBubble.classList.contains("selected")).toBe(true);
    });
    await expectSelectedBubbleIds([EDIT_OTHER_BUBBLE_ID]);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
    });
    const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: typed } });
    const shell = await sidebarBubbleCommitEditedTextViaRightEdge(bubble, typed, {
      metaKey: true,
    });
    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    expect(edge?.classList.contains("selected")).toBe(false);
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(otherBubble.classList.contains("selected")).toBe(false);
    expect(document.querySelectorAll(".sidebar-bubble.selected")).toHaveLength(1);
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("12px");
    expect(shell.style.top).toBe("40px");
    expect(shell.style.width).toBe("160px");
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "既存の吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarBubble_escapeDuringMoveRestoresDxDyAndSelection", async () => {
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");
    expect(bubble.classList.contains("selected")).toBe(false);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("22px");
      expect(bubble.style.top).toBe("40px");
    });
    expect(bubble.classList.contains("selected")).toBe(true);

    let seen = 0;
    const later = () => {
      seen += 1;
    };
    window.addEventListener("keydown", later, true);
    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    body.dispatchEvent(escape);
    window.removeEventListener("keydown", later, true);
    expect(escape.defaultPrevented).toBe(true);
    expect(seen).toBe(0);

    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");
    expect(bubble.classList.contains("selected")).toBe(false);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");
    expect(bubble.classList.contains("selected")).toBe(false);
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "row",
      id: "e1000001-0000-4000-8000-000000000002",
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  });

  it("sidebarBubble_escapeDuringMoveWithFirstRunCardRestoresDxDy", async () => {
    const path = "/tmp/sidebar-bubbles/escape-one-task-first-run.json";
    const scheduleContents = scheduleJsonWithRowBubble("既存の吹き出し");
    const parsed = parseScheduleText(scheduleContents);
    if (!parsed.ok) throw new Error(parsed.message);
    const flow = createAppDomInvoke(parsed.document);
    const startupRead = {
      path,
      workspacePath: null,
      sample: false as const,
      contents: scheduleContents,
      error: null,
      draftText: null,
      transientMain: false,
    };
    flow.setStartupRead(startupRead);
    flow.setDisk(path, scheduleContents);
    invoke.mockImplementation((command, args) => flow.invoke(command, args));
    flow.holdStartup();
    render(<App />);
    await act(async () => {
      flow.resolveStartup(startupRead);
      await flow.invoke("accept_opened_schedule", {
        path,
        contents: scheduleContents,
      });
    });
    await waitForAppReady();
    await waitForMcpScreenBridgeReady();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");
    expect(bubble.classList.contains("selected")).toBe(false);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("22px");
      expect(bubble.style.top).toBe("40px");
    });
    expect(bubble.classList.contains("selected")).toBe(true);

    const firstRunHeading =
      screen.queryByRole("heading", { name: "次の 3 つを終えましょう" }) ??
      screen.queryByRole("heading", { name: "サンプルを表示しています" });
    expect(firstRunHeading).not.toBeNull();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();

    let seen = 0;
    const later = () => {
      seen += 1;
    };
    window.addEventListener("keydown", later, true);
    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    body.dispatchEvent(escape);
    window.removeEventListener("keydown", later, true);
    expect(escape.defaultPrevented).toBe(true);
    expect(seen).toBe(0);

    expect(firstRunHeading).toBeInTheDocument();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();

    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");
    expect(bubble.classList.contains("selected")).toBe(false);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");
    expect(bubble.classList.contains("selected")).toBe(false);
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "row",
      id: "e1000001-0000-4000-8000-000000000002",
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  });

  it("sidebarBubble_escapeDuringRetargetRestoresTargetAndSelection", async () => {
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.classList.contains("selected")).toBe(true);
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");

    const tail = document.querySelector(
      `.sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
    );
    if (!(tail instanceof Element)) throw new Error("tail missing");
    fireEvent.pointerDown(tail, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(tail, {
      clientX: 50,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate").length).toBeGreaterThan(0);
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    tail.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
    expect(bubble.classList.contains("selected")).toBe(true);
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");

    fireEvent.pointerUp(tail, {
      clientX: 50,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "row",
      id: "e1000001-0000-4000-8000-000000000002",
    });
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  });

  it("sidebarBubble_escapeDuringWidthResizeRestoresWidth", async () => {
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");

    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.width).toBe("170px");
      expect(bubble.style.left).toBe("12px");
      expect(bubble.style.top).toBe("40px");
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    edge.dispatchEvent(escape);
    expect(bubble.style.width).toBe("160px");
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.classList.contains("selected")).toBe(true);

    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  });

  it("sidebarBubble_escapeDuringWidthResizeBefore3pxRestoresWidth", async () => {
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });

    const edge = bubble.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    fireEvent.pointerDown(edge, {
      clientX: 100,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    fireEvent.pointerMove(edge, {
      clientX: 102,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.width).toBe("162px");
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    edge.dispatchEvent(escape);
    expect(bubble.style.width).toBe("160px");
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(escape.defaultPrevented).toBe(true);

    fireEvent.pointerUp(edge, {
      clientX: 102,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(bubble.classList.contains("selected")).toBe(true);
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  });

  it("sidebarBubble_escapeBefore3pxOnBodyStillSelects", async () => {
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerMove(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.classList.contains("selected")).toBe(false);

    let seen = 0;
    const later = () => {
      seen += 1;
    };
    window.addEventListener("keydown", later, true);
    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    body.dispatchEvent(escape);
    window.removeEventListener("keydown", later, true);
    expect(escape.defaultPrevented).toBe(false);
    expect(seen).toBe(1);

    fireEvent.pointerUp(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(bubble.classList.contains("selected")).toBe(true);
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  });

  it("sidebarBubble_escapeOnSelectedTailAtZeroPxRestoresTarget", async () => {
    const bubble = await mountOneTaskBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });

    const tail = document.querySelector(
      `.sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
    );
    if (!(tail instanceof Element)) throw new Error("tail missing");
    fireEvent.pointerDown(tail, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate").length).toBeGreaterThan(0);
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    tail.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
    expect(bubble.classList.contains("selected")).toBe(true);
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.top).toBe("40px");
    expect(bubble.style.width).toBe("160px");

    fireEvent.pointerUp(tail, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument();
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "row",
      id: "e1000001-0000-4000-8000-000000000002",
    });
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  });
});

function bubbleTailY1(): number {
  const line = document.querySelector(".sidebar-bubbles-tails line");
  if (line == null) throw new Error("tail line missing");
  const value = line.getAttribute("y1");
  if (value == null) throw new Error("tail y1 missing");
  return Number(value);
}

function retargetCandidateClientCenter(rowId: string): { x: number; y: number } {
  const node = document.querySelector(
    `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${rowId}"]`,
  );
  const overlay = document.querySelector(".sidebar-bubbles-overlay");
  if (!(node instanceof HTMLElement) || !(overlay instanceof HTMLElement)) {
    throw new Error(`retarget candidate missing: ${rowId}`);
  }
  const overlayRect = overlay.getBoundingClientRect();
  const left = Number.parseFloat(node.style.left);
  const top = Number.parseFloat(node.style.top);
  const width = Number.parseFloat(node.style.width);
  const height = Number.parseFloat(node.style.height);
  return {
    x: overlayRect.left + left + width / 2,
    y: overlayRect.top + top + height / 2,
  };
}

function retargetHandleClientCenter(): { x: number; y: number } {
  const handle = document.querySelector(".sidebar-bubble-retarget-handle");
  const overlay = document.querySelector(".sidebar-bubbles-overlay");
  if (!(handle instanceof HTMLElement) || !(overlay instanceof HTMLElement)) {
    throw new Error("retarget handle missing");
  }
  const overlayRect = overlay.getBoundingClientRect();
  const left = Number.parseFloat(handle.style.left);
  const top = Number.parseFloat(handle.style.top);
  const width = Number.parseFloat(handle.style.width);
  const height = Number.parseFloat(handle.style.height);
  return {
    x: overlayRect.left + left + width / 2,
    y: overlayRect.top + top + height / 2,
  };
}

async function dragBubbleRetargetToRow(rowId: string) {
  const handle = document.querySelector(".sidebar-bubble-retarget-handle");
  if (!(handle instanceof HTMLElement)) {
    throw new Error("retarget handle missing");
  }
  const start = retargetHandleClientCenter();
  const startX = start.x;
  const startY = start.y;
  fireEvent.pointerDown(handle, {
    clientX: startX,
    clientY: startY,
    button: 0,
    pointerId: 2,
  });
  await waitFor(() =>
    expect(
      document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${rowId}"]`,
      ),
    ).not.toBeNull(),
  );
  const target = retargetCandidateClientCenter(rowId);
  fireEvent.pointerMove(document, {
    clientX: target.x,
    clientY: target.y,
    buttons: 1,
    pointerId: 2,
  });
  fireEvent.pointerUp(document, {
    clientX: target.x,
    clientY: target.y,
    buttons: 0,
    pointerId: 2,
  });
}

async function mountSmokeWithDesignBubble() {
  const path = "/tmp/sidebar-bubbles/retarget-design.json";
  await mountApp(
    { path, contents: smokeScheduleJsonWithExistingBubble() },
    invoke,
  );
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
  fireEvent.click(bubble);
  await waitFor(() =>
    expect(document.querySelector(".sidebar-bubble-retarget-handle")).not.toBeNull(),
  );
  return bubble;
}

describe("Sidebar bubble retarget handle", () => {
  beforeEach(() => {
    localStorage.clear();
    installDomFlowPrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    Element.prototype.scrollIntoView = () => undefined;
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
  });

  it("retargetBubble_dropOnRowKeepsScreenPosition", async () => {
    const bubble = await mountSmokeWithDesignBubble();
    const beforeLeft = bubble.style.left;
    const beforeTop = bubble.style.top;
    const beforeTailY = bubbleTailY1();
    await dragBubbleRetargetToRow(TASK_SURVEY);
    await waitFor(() => expect(bubbleTailY1()).not.toBe(beforeTailY));
    expect(bubble.style.left).toBe(beforeLeft);
    expect(bubble.style.top).toBe(beforeTop);
  });

  it("retargetBubble_dropElsewhereLeavesDocumentUnchanged", async () => {
    await mountSmokeWithDesignBubble();
    const beforeTailY = bubbleTailY1();
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeDisabled();
    const handle = document.querySelector(".sidebar-bubble-retarget-handle");
    if (!(handle instanceof HTMLElement)) throw new Error("retarget handle missing");
    const start = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      clientX: start.x + start.width / 2,
      clientY: start.y + start.height / 2,
      button: 0,
      pointerId: 3,
    });
    fireEvent.pointerMove(document, {
      clientX: 4,
      clientY: 4,
      buttons: 1,
      pointerId: 3,
    });
    fireEvent.pointerUp(document, {
      clientX: 4,
      clientY: 4,
      buttons: 0,
      pointerId: 3,
    });
    expect(bubbleTailY1()).toBe(beforeTailY);
    expect(undo).toBeDisabled();
  });

  it("retargetBubble_isOneUndoStep", async () => {
    const bubble = await mountSmokeWithDesignBubble();
    const beforeTailY = bubbleTailY1();
    await dragBubbleRetargetToRow(TASK_SURVEY);
    await waitFor(() => expect(bubbleTailY1()).not.toBe(beforeTailY));
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => expect(bubbleTailY1()).toBe(beforeTailY));
    expect(bubble.style.left).toBeTruthy();
  });

  it("retargetBubble_clearsExplanationWhenCommitSucceeds", async () => {
    const path = "/tmp/sidebar-bubbles/retarget-explain.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "付け替えで消える",
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    fireEvent.click(bubble);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-retarget-handle")).not.toBeNull(),
    );
    await dragBubbleRetargetToRow(TASK_SURVEY);
    await waitFor(() =>
      expect(
        screen.queryByText("説明を表示しています"),
      ).not.toBeInTheDocument(),
    );
  });

  it("retargetBubble_keepsExplanationBandDuringDrag", async () => {
    const path = "/tmp/sidebar-bubbles/retarget-explain-drag.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "ドラッグ中も残る",
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    fireEvent.click(bubble);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-retarget-handle")).not.toBeNull(),
    );
    const handle = document.querySelector(".sidebar-bubble-retarget-handle");
    if (!(handle instanceof HTMLElement)) throw new Error("retarget handle missing");
    const start = retargetHandleClientCenter();
    fireEvent.pointerDown(handle, {
      clientX: start.x,
      clientY: start.y,
      button: 0,
      pointerId: 14,
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        document.querySelector(".sidebar-bubble-retarget-candidate"),
      ).not.toBeNull(),
    );
    const target = retargetCandidateClientCenter(TASK_SURVEY);
    fireEvent.pointerMove(document, {
      clientX: target.x,
      clientY: target.y,
      buttons: 1,
      pointerId: 14,
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    fireEvent.pointerUp(document, {
      clientX: target.x,
      clientY: target.y,
      buttons: 0,
      pointerId: 14,
    });
    await waitFor(() =>
      expect(
        screen.queryByText("説明を表示しています"),
      ).not.toBeInTheDocument(),
    );
  });

  it("retargetBubble_dropOutsideRadiusKeepsExplanationBand", async () => {
    const path = "/tmp/sidebar-bubbles/retarget-explain-miss.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "半径外では消えない",
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    fireEvent.click(bubble);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-retarget-handle")).not.toBeNull(),
    );
    const handle = document.querySelector(".sidebar-bubble-retarget-handle");
    if (!(handle instanceof HTMLElement)) throw new Error("retarget handle missing");
    const start = retargetHandleClientCenter();
    fireEvent.pointerDown(handle, {
      clientX: start.x,
      clientY: start.y,
      button: 0,
      pointerId: 15,
    });
    fireEvent.pointerMove(document, {
      clientX: 4,
      clientY: 4,
      buttons: 1,
      pointerId: 15,
    });
    fireEvent.pointerUp(document, {
      clientX: 4,
      clientY: 4,
      buttons: 0,
      pointerId: 15,
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
  });

  async function mountBubbleChainForDelete() {
    const path = "/tmp/sidebar-bubbles/chain-delete.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithBubbleChain() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const parent = await waitFor(() => bubbleByText("親吹き出し"));
    return parent;
  }

  it("bubbleOnBubble_expandRestoresChildOffset", async () => {
    const path = "/tmp/sidebar-bubbles/expand-keeps-offset.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithBubbleChain() },
      invoke,
    );
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const child = await waitFor(() => {
      const el = bubbleByText("子吹き出し");
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2);
    expect(screen.getByText("親吹き出し")).toBeTruthy();
    expect(Number.parseFloat(child.style.left)).toBe(92);
    expect(Number.parseFloat(child.style.top)).toBe(60);
    const before = await readCurrentScheduleDocument();
    const beforeChild = before.bubbles?.find((item) => item.text === "子吹き出し");
    expect(before.bubbles).toHaveLength(2);
    expect(beforeChild?.dx).toBe(0);
    expect(beforeChild?.dy).toBe(-12);
    const parentBubble = bubbleByText("親吹き出し");
    fireEvent.click(parentBubble);
    fireEvent.click(
      within(parentBubble).getByRole("button", { name: "吹き出しを畳む" }),
    );
    await waitFor(() => {
      expect(screen.queryByText("子吹き出し")).not.toBeInTheDocument();
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "吹き出しを展開" }));
    const restored = await waitFor(() => {
      const el = bubbleByText("子吹き出し");
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2);
    expect(Number.parseFloat(restored.style.left)).toBe(92);
    expect(Number.parseFloat(restored.style.top)).toBe(60);
    const after = await readCurrentScheduleDocument();
    const afterChild = after.bubbles?.find((item) => item.text === "子吹き出し");
    expect(after.bubbles).toHaveLength(2);
    expect(afterChild?.dx).toBe(0);
    expect(afterChild?.dy).toBe(-12);
    expect(screen.getByText("親吹き出し")).toBeTruthy();
  }, 15000);

  it("bubbleOnBubble_expandKeepsDraggedChildOffset", async () => {
    const path = "/tmp/sidebar-bubbles/expand-keeps-dragged-offset.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithBubbleChain() },
      invoke,
    );
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const child = await waitFor(() => {
      const el = bubbleByText("子吹き出し");
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2);
    const beforeDrag = await readCurrentScheduleDocument();
    const beforeDragChild = beforeDrag.bubbles?.find(
      (item) => item.text === "子吹き出し",
    );
    expect(beforeDragChild?.dx).toBe(0);
    expect(beforeDragChild?.dy).toBe(-12);
    dragSidebarBubbleBodyBy(child, 40, 30, 22);
    await waitFor(async () => {
      const doc = await readCurrentScheduleDocument();
      const moved = doc.bubbles?.find((item) => item.text === "子吹き出し");
      expect(moved?.dx).toBe(40);
      expect(moved?.dy).toBe(18);
    });
    const draggedChild = await waitFor(() => {
      const el = bubbleByText("子吹き出し");
      expect(Number.parseInt(el.style.left, 10)).toBe(132);
      expect(Number.parseInt(el.style.top, 10)).toBe(90);
      return el as HTMLElement;
    });
    const afterDrag = await readCurrentScheduleDocument();
    const afterDragChild = afterDrag.bubbles?.find(
      (item) => item.text === "子吹き出し",
    );
    expect(afterDragChild?.dx).toBe(40);
    expect(afterDragChild?.dy).toBe(18);
    expect(Number.parseInt(draggedChild.style.left, 10)).toBe(132);
    expect(Number.parseInt(draggedChild.style.top, 10)).toBe(90);
    const parentBubble = bubbleByText("親吹き出し");
    fireEvent.click(parentBubble);
    fireEvent.click(
      within(parentBubble).getByRole("button", { name: "吹き出しを畳む" }),
    );
    await waitFor(() => {
      expect(screen.queryByText("子吹き出し")).not.toBeInTheDocument();
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "吹き出しを展開" }));
    const restored = await waitFor(() => {
      const el = bubbleByText("子吹き出し");
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2);
    expect(Number.parseInt(restored.style.left, 10)).toBe(132);
    expect(Number.parseInt(restored.style.top, 10)).toBe(90);
    const after = await readCurrentScheduleDocument();
    const afterChild = after.bubbles?.find((item) => item.text === "子吹き出し");
    expect(after.bubbles).toHaveLength(2);
    expect(afterChild?.dx).toBe(40);
    expect(afterChild?.dy).toBe(18);
    expect(screen.getByText("親吹き出し")).toBeTruthy();
  }, 15000);

  it("bubbleOnBubble_collapseParent_hidesChildDom_keepsTwoBubblesInDocument", async () => {
    const parent = await mountBubbleChainForDelete();
    expect(bubbleByText("子吹き出し")).toBeTruthy();
    fireEvent.click(parent);
    pressKey(document.body, {
      key: "ArrowLeft",
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() =>
      expect(screen.queryByText("子吹き出し")).not.toBeInTheDocument(),
    );
    await waitForMcpScreenBridgeReady();
    const doc = await readCurrentScheduleDocument();
    expect(doc.bubbles).toHaveLength(2);
  });

  it("deleteBubble_withChildren_removesDescendantsWithoutDialog", async () => {
    const parent = await mountBubbleChainForDelete();
    fireEvent.click(parent);
    pressKey(document.body, { key: "Delete" });
    expect(
      screen.queryByRole("dialog", { name: "吹き出しの削除" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0),
    );
    await waitForMcpScreenBridgeReady();
    const doc = await readCurrentScheduleDocument();
    expect(doc.bubbles ?? []).toHaveLength(0);
  });

  it("deleteBubble_withChildren_undoRestoresAllInOneStep", async () => {
    const parent = await mountBubbleChainForDelete();
    fireEvent.click(parent);
    pressKey(document.body, { key: "Delete" });
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0),
    );
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() =>
      expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(2),
    );
    expect(bubbleByText("親吹き出し")).toBeTruthy();
    expect(bubbleByText("子吹き出し")).toBeTruthy();
    await waitForMcpScreenBridgeReady();
    const doc = await readCurrentScheduleDocument();
    expect(doc.bubbles?.map((item) => item.id).sort()).toEqual(
      [CHAIN_CHILD_BUBBLE_ID, PRELOADED_BUBBLE_ID].sort(),
    );
  });

  it("bubbleOnBubble_dropOnSelfReverts", async () => {
    const path = "/tmp/sidebar-bubbles/retarget-cycle.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithBubbleChain() },
      invoke,
    );
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const parent = await waitFor(() => bubbleByText("親吹き出し"));
    fireEvent.click(parent);
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-retarget-handle")).not.toBeNull(),
    );
    const beforeTailY = bubbleTailY1();
    const handle = document.querySelector(".sidebar-bubble-retarget-handle");
    if (!(handle instanceof HTMLElement)) throw new Error("retarget handle missing");
    const start = retargetHandleClientCenter();
    fireEvent.pointerDown(handle, {
      clientX: start.x,
      clientY: start.y,
      button: 0,
      pointerId: 16,
    });
    const rect = parent.getBoundingClientRect();
    const dropX = rect.left + rect.width / 2;
    const dropY = rect.top + 2;
    fireEvent.pointerMove(document, {
      clientX: dropX,
      clientY: dropY,
      buttons: 1,
      pointerId: 16,
    });
    fireEvent.pointerUp(document, {
      clientX: dropX,
      clientY: dropY,
      buttons: 0,
      pointerId: 16,
    });
    expect(bubbleTailY1()).toBe(beforeTailY);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("sidebarChildRetarget_showsFourBarCandidates", async () => {
    const path = "/tmp/sidebar-bubbles/child-bar-candidates.json";
    await mountApp({ path, contents: scheduleJsonOneTaskWithChildBubble() }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await runMcpTool(MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await runMcpTool("explain_overlay", {
      translucent: true,
      summary: "子ドラッグ中も残る",
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    expect(
      document.querySelectorAll("[data-retarget-bar-id]"),
    ).toHaveLength(0);
    const child = await waitFor(() => {
      const el = bubbleByText("子吹き出し");
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(child);
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const rect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: 3,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    });
    fireEvent.pointerMove(document, {
      pointerId: 3,
      clientX: rect.left + 40,
      clientY: rect.top,
      buttons: 1,
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    await waitFor(() => {
      expect(document.querySelectorAll("[data-retarget-bar-id]")).toHaveLength(4);
    });
    const right = document.querySelector(
      '[data-retarget-bar-id][data-retarget-side="right"]',
    ) as HTMLElement;
    expect(Number.parseFloat(right.style.left)).toBe(348);
    expect(Number.parseFloat(right.style.top)).toBe(76);
    expect(Number.parseFloat(right.style.width)).toBe(8);
    expect(Number.parseFloat(right.style.height)).toBe(8);
    const during = await readCurrentScheduleDocument();
    expect(during.bubbles).toHaveLength(2);
    expect(during.bubbles?.find((item) => item.text === "子吹き出し")?.target.kind).toBe(
      "bubble",
    );
    fireEvent.pointerUp(document, {
      pointerId: 3,
      clientX: 4,
      clientY: 4,
      buttons: 0,
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    const missed = await readCurrentScheduleDocument();
    expect(missed.bubbles).toHaveLength(2);
    expect(missed.bubbles?.find((item) => item.text === "子吹き出し")?.target.kind).toBe(
      "bubble",
    );
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("sidebarChildRetarget_dropOnRightMidpointCommitsBar", async () => {
    const path = "/tmp/sidebar-bubbles/child-bar-commit.json";
    await mountApp({ path, contents: scheduleJsonOneTaskWithChildBubble() }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await runMcpTool(MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    const child = await waitFor(() => bubbleByText("子吹き出し"));
    fireEvent.click(child);
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const start = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: 3,
      clientX: start.left + start.width / 2,
      clientY: start.top + start.height / 2,
    });
    fireEvent.pointerMove(document, {
      pointerId: 3,
      clientX: start.left + 40,
      clientY: start.top,
      buttons: 1,
    });
    const right = await waitFor(() => {
      const el = document.querySelector(
        '[data-retarget-bar-id][data-retarget-side="right"]',
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const overlay = document.querySelector(".sidebar-bubbles-overlay");
    if (!(overlay instanceof HTMLElement)) throw new Error("sidebar overlay missing");
    const overlayRect = overlay.getBoundingClientRect();
    const dropX =
      overlayRect.left + Number.parseFloat(right.style.left) + 4;
    const dropY =
      overlayRect.top + Number.parseFloat(right.style.top) + 4;
    fireEvent.pointerMove(document, {
      pointerId: 3,
      clientX: dropX,
      clientY: dropY,
      buttons: 1,
    });
    fireEvent.pointerUp(document, {
      pointerId: 3,
      clientX: dropX,
      clientY: dropY,
      buttons: 0,
    });
    const committed = await readCurrentScheduleDocument();
    expect(committed.bubbles).toHaveLength(2);
    const afterChild = committed.bubbles?.find(
      (item) => item.text === "子吹き出し",
    );
    expect(afterChild?.target.kind).toBe("bar");
    expect(afterChild?.attach.side).toBe("right");
    expect(afterChild?.attach.ratio).toBe(0.5);
    expect(screen.getByRole("button", { name: "取り消し" })).not.toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    const undone = await readCurrentScheduleDocument();
    expect(undone.bubbles?.find((item) => item.text === "子吹き出し")?.target.kind).toBe(
      "bubble",
    );
  }, 15000);

  function unselectedSidebarTaskRow(): HTMLElement {
    for (const row of document.querySelectorAll(".sidebar-row.task")) {
      if (!(row instanceof HTMLElement)) continue;
      if (!row.classList.contains("selected")) return row;
    }
    throw new Error("unselected sidebar task row missing");
  }

  it("sidebarBubble_dragBlocksOtherBubbleHoverAndPress", async () => {
    const path = "/tmp/sidebar-bubbles/drag-blocks-other.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithBubbleChain() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await runMcpTool(MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    const parent = await waitFor(() => bubbleByText("親吹き出し"));
    const child = await waitFor(() => bubbleByText("子吹き出し"));
    const row = unselectedSidebarTaskRow();
    const rowTaskId = row.getAttribute("data-task-id");
    if (rowTaskId == null) throw new Error("task row id missing");
    const scheduleDocument = await readCurrentScheduleDocument();
    const scrollXForBar = timelineSetViewScrollXForTaskBar(rowTaskId);
    if (scrollXForBar > 0) {
      await runMcpTool(MCP_TOOL_SET_VIEW, { scrollX: scrollXForBar });
      await flushMicrotasks(20);
      clearTimelineTaskBarHoverPointCache();
    }
    await prepareTimelineTaskBarHoverPoint(row, scheduleDocument);
    expect(child.style.left).toBe("92px");
    expect(child.style.top).toBe("60px");
    const parentBody = parent.querySelector(".sidebar-bubble-body");
    if (!(parentBody instanceof HTMLElement)) throw new Error("parent body missing");
    fireEvent.pointerDown(parentBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerMove(parentBody, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      buttons: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(parent.classList.contains("selected")).toBe(true);
    });
    expect(child.style.left).toBe("102px");
    expect(child.style.top).toBe("60px");
    const childBody = child.querySelector(".sidebar-bubble-body");
    if (!(childBody instanceof HTMLElement)) throw new Error("child body missing");
    fireEvent.pointerEnter(child);
    fireEvent.pointerDown(childBody, {
      clientX: 100,
      clientY: 70,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(childBody, {
      clientX: 100,
      clientY: 70,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(child.classList.contains("selected")).toBe(false);
    expect(child.style.left).toBe("102px");
    expect(child.style.top).toBe("60px");
    clearTimelineTaskBarHoverPointCache();
    const rowForTimelineHover = document.querySelector(
      `[data-task-id="${rowTaskId}"]`,
    );
    if (!(rowForTimelineHover instanceof HTMLElement)) {
      throw new Error("task row missing before timeline hover");
    }
    await prepareTimelineTaskBarHoverPoint(rowForTimelineHover, scheduleDocument);
    await fireTimelineBodyMouseMoveOverTaskRow(rowForTimelineHover, scheduleDocument);
    await waitFor(() => {
      const rowAfterTimelineMove = document.querySelector(
        `[data-task-id="${rowTaskId}"]`,
      );
      if (!(rowAfterTimelineMove instanceof HTMLElement)) {
        throw new Error("task row missing after timeline move");
      }
      expect(rowAfterTimelineMove.classList.contains("hovered")).toBe(false);
    });
    fireEvent.pointerDown(row, {
      clientX: 20,
      clientY: 40,
      button: 0,
      bubbles: true,
    });
    fireEvent.click(row, {
      clientX: 20,
      clientY: 40,
      button: 0,
      bubbles: true,
    });
    expect(row.classList.contains("selected")).toBe(false);
    expect(row.classList.contains("hovered")).toBe(false);
    fireEvent.pointerUp(parentBody, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await flushMicrotasks();
    fireEvent.keyDown(child, { key: "Enter", bubbles: true });
    expect(child.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(child.style.left).toBe("102px");
    expect(child.style.top).toBe("60px");
    expect(child.classList.contains("selected")).toBe(false);
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("sidebarBubble_retargetCandidateActivatesWhileOtherBubbleDoesNot", async () => {
    const path = "/tmp/sidebar-bubbles/retarget-blocks-other.json";
    await mountApp(
      { path, contents: smokeScheduleJsonWithBubbleChain() },
      invoke,
    );
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const parent = await waitFor(() => bubbleByText("親吹き出し"));
    const child = await waitFor(() => bubbleByText("子吹き出し"));
    const parentBody = parent.querySelector(".sidebar-bubble-body");
    if (!(parentBody instanceof HTMLElement)) throw new Error("parent body missing");
    fireEvent.pointerDown(parentBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerUp(parentBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    const handle = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble-retarget-handle");
      if (!(el instanceof HTMLElement)) throw new Error("handle missing");
      return el;
    });
    fireEvent.pointerDown(handle, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    fireEvent.pointerMove(window, {
      clientX: 50,
      clientY: 40,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-candidate").length,
      ).toBeGreaterThan(0);
    });
    await waitFor(() => {
      expect(
        document.querySelector(
          ".sidebar-bubble-retarget-candidate[data-retarget-row-id]",
        ),
      ).not.toBeNull();
    });
    const rowCandidate = document.querySelector(
      `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_DESIGN}"]`,
    );
    if (!(rowCandidate instanceof HTMLElement)) {
      throw new Error("row retarget candidate missing");
    }
    const target = retargetCandidateClientCenter(TASK_DESIGN);
    fireEvent.pointerMove(window, {
      clientX: Math.round(target.x),
      clientY: Math.round(target.y),
      button: 0,
      pointerId: 3,
      buttons: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(rowCandidate.className).toContain("active");
    });
    expect(
      document.querySelectorAll(".sidebar-bubble-retarget-candidate.active").length,
    ).toBeGreaterThan(0);
    const childBody = child.querySelector(".sidebar-bubble-body");
    if (!(childBody instanceof HTMLElement)) throw new Error("child body missing");
    fireEvent.pointerDown(childBody, {
      clientX: 100,
      clientY: 70,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(childBody, {
      clientX: 100,
      clientY: 70,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(child.classList.contains("selected")).toBe(false);
    const childLeftAfterRetarget = child.style.left;
    const childTopAfterRetarget = child.style.top;
    expect(childLeftAfterRetarget).toBe("92px");
    expect(childTopAfterRetarget).toBe("60px");
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("sidebarRowRetarget_showsFourBarCandidates", async () => {
    const path = "/tmp/sidebar-bubbles/row-bar-candidates.json";
    await mountApp({ path, contents: scheduleJsonOneTaskWithRowBubble() }, invoke);
    await waitForMcpScreenBridgeReady();
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await runMcpTool(MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    expect(
      document.querySelectorAll("[data-retarget-bar-id]"),
    ).toHaveLength(0);
    const bubble = await waitFor(() => bubbleByText("設計吹き出し"));
    fireEvent.click(bubble);
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const rect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: 3,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    });
    fireEvent.pointerMove(document, {
      pointerId: 3,
      clientX: rect.left + 40,
      clientY: rect.top,
      buttons: 1,
    });
    await waitFor(() => {
      expect(document.querySelectorAll("[data-retarget-bar-id]")).toHaveLength(4);
    });
    const right = document.querySelector(
      '[data-retarget-bar-id][data-retarget-side="right"]',
    ) as HTMLElement;
    expect(Number.parseFloat(right.style.left)).toBe(348);
    expect(Number.parseFloat(right.style.top)).toBe(76);
    expect(Number.parseFloat(right.style.width)).toBe(8);
    expect(Number.parseFloat(right.style.height)).toBe(8);
    fireEvent.pointerUp(document, {
      pointerId: 3,
      clientX: 4,
      clientY: 4,
      buttons: 0,
    });
    const missed = await readCurrentScheduleDocument();
    expect(missed.bubbles?.find((item) => item.text === "設計吹き出し")?.target.kind).toBe(
      "row",
    );
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);
});
