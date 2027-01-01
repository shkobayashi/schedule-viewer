// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../../model/bubbles";
import { parseScheduleText } from "../../../schedule-file/model/parseScheduleText";
import type { ScheduleDocument } from "../../../../core/schedule/types";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
  mountApp,
  renderApp,
  pressKey,
  realPrimaryClick,
  waitForAppReady,
} from "../../../../test-support/appDomMount";
import { createAppDomInvoke } from "../../../../test-support/appDomInvoke";
import {
  installDomFlowPrereqs,
  seedRegressionCatalogs,
} from "../../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../../test-support/searchErrorKeysFixtures";
import {
  MCP_TOOL_EDIT_PLAN,
  MCP_TOOL_REPLACE_SCHEDULE,
} from "../../../mcp/model/mcpToolNames";
import type { McpScreenRequest } from "../../../mcp/model/mcpScreenBridgeSnap";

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

function bubbleByText(text: string): HTMLElement {
  for (const node of document.querySelectorAll(".sidebar-bubble")) {
    if (!(node instanceof HTMLElement)) continue;
    if (within(node).queryByText(text)) return node;
  }
  throw new Error(`bubble not found: ${text}`);
}

function realPrimaryClickBubbleBody(bubble: HTMLElement): void {
  const body = bubble.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("bubble body missing");
  realPrimaryClick(body);
}

async function deleteSelectedBubbleAndUndo(bubble: HTMLElement) {
  realPrimaryClickBubbleBody(bubble);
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

describe("Sidebar speech bubbles regression", () => {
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

  // feature: SET-01, EDIT-24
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
      buttons: 1,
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

  // feature: MCP-01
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

  // feature: MCP-01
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

  // feature: MCP-01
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

  // feature: MCP-01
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

  // feature: EDIT-24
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
    renderApp();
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
});
