// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import {
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SELECTED_TASKS,
  MCP_TOOL_SET_VIEW,
} from "../../../model/mcpToolNames";
import { parseScheduleText } from "../../../model/scheduleFile";
import type { ScheduleDocument } from "../../../model/types";
import {
  CHART_BAR_BUBBLE,
  CHART_BAR_TASK_A,
  lastMcpReplyText,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonFilteredBarBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_A,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
} from "../test/chartLinkBubblesAppHarness";
import {
  CHART_MS_BUBBLE,
  CHART_MS_TASK,
  scheduleJsonMilestoneBubble,
} from "../test/chartMilestoneBubblesAppHarness";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  openCommandPalette,
  realContextMenu,
  realDoubleClick,
  realPrimaryClick,
} from "../../../test/appDomMount";
import { seedRegressionCatalogs } from "../../../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../../model/mcpScreenBridgeSnap";

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());
const mcpScreenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));
const mcpListenDeferred = vi.hoisted(
  () => [] as Array<{ event: string; resolve: (off: () => void) => void }>,
);
const mcpBridge = vi.hoisted(
  (): McpScreenBridgeHarness => ({ mcpScreenRequestHandler, mcpListenDeferred }),
);

const PRELOADED_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";
const TASK_ROW_ID = "e1000001-0000-4000-8000-000000000002";
const CATEGORY_ID = "c1000001-0000-4000-8000-000000000001";
const CHART_BODY_XY = { clientX: 80, clientY: 80 };

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Stage = ({ children }: { children?: React.ReactNode }) => (
    <div className="konvajs-content">
      <canvas />
      {children}
    </div>
  );
  const Empty = () => null;
  return {
    Stage,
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

vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke }));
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
vi.mock("@tauri-apps/api/app", () => ({ getVersion: async () => "1.12.1" }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (event: string, handler: (payload: { payload: McpScreenRequest }) => void) =>
      new Promise<() => void>((resolve) => {
        if (event === "mcp-screen-request") mcpScreenRequestHandler.current = handler;
        mcpListenDeferred.push({ event, resolve });
      }),
  ),
}));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn(async () => null) }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

function installPrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback([{ target, contentRect: new DOMRect(0, 0, 1024, 480) } as ResizeObserverEntry], this);
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub;
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => undefined;
}

function bubbleByText(text: string): HTMLElement {
  for (const node of document.querySelectorAll(".sidebar-bubble")) {
    if (!(node instanceof HTMLElement)) continue;
    if (within(node).queryByText(text)) return node;
  }
  throw new Error(`bubble not found: ${text}`);
}

function smokeScheduleJsonWithExistingBubble(): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.bubbles = [
    {
      id: PRELOADED_BUBBLE_ID,
      target: { kind: "row", id: TASK_ROW_ID },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: -40,
      width: 160,
      text: "既存の吹き出し",
    },
  ];
  return JSON.stringify(doc);
}

function scheduleJsonSidebarAndBarBubbles(): string {
  const doc = JSON.parse(scheduleJsonFilteredBarBubble()) as ScheduleDocument;
  if (doc.bubbles == null) {
    throw new Error("bar bubble fixture must include bubbles");
  }
  doc.bubbles.push({
    id: PRELOADED_BUBBLE_ID,
    target: { kind: "row", id: CHART_BAR_TASK_A },
    attach: { side: "right" as const, ratio: 0.5 },
    dx: SPEECH_BUBBLE_DEFAULT_DX,
    dy: -40,
    width: 160,
    text: "既存の吹き出し",
  });
  return JSON.stringify(doc);
}

async function expectSelectedBubbleIds(expected: string[]) {
  await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_BUBBLES, {});
  const parsed = JSON.parse(lastMcpReplyText(invoke)) as { bubbles: Array<{ id: string }> };
  expect(parsed.bubbles.map((item) => item.id)).toEqual(expected);
}

async function expectSelectedTaskIds(expected: string[]) {
  await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_TASKS, {});
  const parsed = JSON.parse(lastMcpReplyText(invoke)) as {
    selectedTasks: Array<{ id: string }>;
  };
  expect(parsed.selectedTasks.map((item) => item.id)).toEqual(expected);
}

type SpeechBubblePlace = "sidebar" | "bar" | "milestone" | "predecessor" | "connection";

function bubbleIdForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return PRELOADED_BUBBLE_ID;
    case "bar":
      return CHART_BAR_BUBBLE;
    case "milestone":
      return CHART_MS_BUBBLE;
    case "predecessor":
      return CHART_LINK_PRED_BUBBLE;
    case "connection":
      return CHART_LINK_CONN_BUBBLE;
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

function taskIdForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return TASK_ROW_ID;
    case "bar":
      return CHART_BAR_TASK_A;
    case "milestone":
      return CHART_MS_TASK;
    case "predecessor":
    case "connection":
      return CHART_LINK_TASK_A;
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

async function mountForSpeechBubblePlace(place: SpeechBubblePlace, jsonPath: string) {
  if (place === "sidebar") {
    await mountApp({ path: jsonPath, contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    return;
  }
  if (place === "bar") {
    await mountApp({ path: jsonPath, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    return;
  }
  if (place === "milestone") {
    await mountApp({ path: jsonPath, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    return;
  }
  if (place === "predecessor") {
    await mountApp(
      { path: jsonPath, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    return;
  }
  if (place === "connection") {
    await mountApp(
      { path: jsonPath, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    return;
  }
  throw new Error(`unknown place: ${place satisfies never}`);
}

async function bubbleHostForPlace(place: SpeechBubblePlace, bubbleId: string): Promise<HTMLElement> {
  if (place === "sidebar") {
    return waitFor(() => bubbleByText("既存の吹き出し"));
  }
  return waitFor(() => {
    const host = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement | null;
    if (host == null) {
      throw new Error(`bubble host missing: ${bubbleId}`);
    }
    return host;
  });
}

async function ensureChartBarVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    expect(document.querySelector(".chart-bar-bubbles-overlay [data-bubble-id]")).not.toBeNull();
  }, { timeout: 8000 });
}

async function ensureChartMilestoneVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    expect(document.querySelector(".chart-milestone-bubbles-overlay [data-bubble-id]")).not.toBeNull();
  }, { timeout: 8000 });
}

async function ensureChartLinkVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await flushMicrotasks(60);
  for (const scrollX of [0, 8, 16, 24, 32, 40, 48, 56, 64]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(20);
    if (document.querySelectorAll(".chart-link-bubbles-overlay [data-bubble-id]").length > 0) return;
  }
  await waitFor(() => {
    expect(document.querySelector(".chart-link-bubbles-overlay [data-bubble-id]")).not.toBeNull();
  }, { timeout: 8000 });
}

async function selectBody(bubble: HTMLElement, bubbleId: string, shiftKey = false) {
  realPrimaryClick(bodyHost(bubble), { ...CHART_BODY_XY, shiftKey });
  await expectSelectedBubbleIds([bubbleId]);
}

function bodyHost(bubble: HTMLElement): HTMLElement {
  const body = bubble.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("body missing");
  return body;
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

async function enterLinkMode() {
  fireEvent.click(screen.getByText("設計"));
  await openCommandPalette();
  fireEvent.change(screen.getByPlaceholderText("コマンドを検索"), {
    target: { value: "線を引く" },
  });
  fireEvent.click(screen.getByRole("option", { name: /^線を引く/ }));
  await waitFor(() =>
    expect(screen.getByText(/次にクリックしたタスク/)).toBeInTheDocument(),
  );
}

const FIVE_PLACES: SpeechBubblePlace[] = [
  "sidebar",
  "bar",
  "milestone",
  "predecessor",
  "connection",
];

const POINTER_DOWN_ON_BODY_CASES = FIVE_PLACES.map(
  (place) =>
    [`hostConsolidate_${place}_pointerDownOnBodyDoesNotSelect`, place] as const,
);

const SELECTED_BODY_DRAG_CASES: Array<readonly [string, SpeechBubblePlace, string]> = [
  ["hostConsolidate_sidebar_selectedBodyDragAt3pxMoves", "sidebar", "15px"],
  ["hostConsolidate_bar_selectedBodyDragAt3pxMoves", "bar", "367px"],
  ["hostConsolidate_milestone_selectedBodyDragAt3pxMoves", "milestone", "152.5px"],
  ["hostConsolidate_predecessor_selectedBodyDragAt3pxMoves", "predecessor", "213px"],
  ["hostConsolidate_connection_selectedBodyDragAt3pxMoves", "connection", "202px"],
];

const BODY_DOUBLE_CLICK_CASES = FIVE_PLACES.map(
  (place) => [`hostConsolidate_${place}_bodyDoubleClickStartsEdit`, place] as const,
);

const PART4_CONTEXT_MENU_CASES = FIVE_PLACES.map(
  (place) => [`hostConsolidate_${place}_collapseToggleContextMenuKeepsSelection`, place] as const,
);

describe("SpeechBubbleHostConsolidate", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    installPrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1280 });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each(POINTER_DOWN_ON_BODY_CASES)(
    "%s",
    async (_testName, place) => {
      const bubbleId = bubbleIdForPlace(place);
      const jsonPath = `/tmp/sbhc/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      const body = bodyHost(bubble);
      fireEvent.pointerDown(body, {
        bubbles: true,
        buttons: 1,
        ...CHART_BODY_XY,
        button: 0,
        pointerId: 2,
      });
      await expectSelectedBubbleIds([]);
      expect(bubble.classList.contains("selected")).toBe(false);
    },
    20000,
  );

  it.each(SELECTED_BODY_DRAG_CASES)(
    "%s",
    async (_testName, place, expectedLeft) => {
      const bubbleId = bubbleIdForPlace(place);
      const jsonPath = `/tmp/sbhc/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      await selectBody(bubble, bubbleId);
      const body = bodyHost(bubble);
      fireEvent.pointerDown(body, {
        bubbles: true,
        buttons: 1,
        ...CHART_BODY_XY,
        button: 0,
        pointerId: 2,
      });
      fireEvent.pointerMove(body, {
        bubbles: true,
        buttons: 1,
        clientX: 83,
        clientY: 80,
        button: 0,
        pointerId: 2,
      });
      fireEvent.pointerUp(body, {
        bubbles: true,
        clientX: 83,
        clientY: 80,
        button: 0,
        pointerId: 2,
      });
      expect(bubble.style.left).toBe(expectedLeft);
      await expectSelectedBubbleIds([bubbleId]);
    },
    20000,
  );

  it.each(BODY_DOUBLE_CLICK_CASES)(
    "%s",
    async (_testName, place) => {
      const bubbleId = bubbleIdForPlace(place);
      const jsonPath = `/tmp/sbhc/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      await realDoubleClick(bodyHost(bubble), CHART_BODY_XY);
      await waitFor(() => {
        expect(within(bubble).queryByRole("textbox")).not.toBeNull();
      });
    },
    20000,
  );

  it.each(PART4_CONTEXT_MENU_CASES)(
    "%s",
    async (_testName, place) => {
      const bubbleId = bubbleIdForPlace(place);
      const taskId = taskIdForPlace(place);
      const jsonPath = `/tmp/sbhc/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      fireEvent.click(screen.getByText("設計"));
      const bubbleHost = await bubbleHostForPlace(place, bubbleId);
      await selectBody(bubbleHost, bubbleId, true);
      await expectSelectedTaskIds([taskId]);
      const toggle = within(bubbleHost).getByRole("button", { name: "吹き出しを畳む" });
      realContextMenu(toggle, 120, 140);
      await waitFor(() => {
        expect(screen.getByRole("menuitem", { name: "畳む" })).toBeTruthy();
        expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
      });
      await expectSelectedBubbleIds([bubbleId]);
      await expectSelectedTaskIds([taskId]);
    },
    20000,
  );

  it("hostConsolidate_linkModeChartOverlaysAriaHidden", async () => {
    const jsonPath = "/tmp/sbhc/hostConsolidate_linkModeChartOverlaysAriaHidden.json";
    await mountApp({ path: jsonPath, contents: scheduleJsonSidebarAndBarBubbles() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    await enterLinkMode();
    await waitFor(() => {
      const chart = document.querySelector(".chart-bar-bubbles-overlay");
      expect(chart).not.toBeNull();
      expect(chart?.getAttribute("aria-hidden")).toBe("true");
    });
    const sidebar = document.querySelector(".sidebar-bubbles-overlay");
    expect(sidebar).not.toBeNull();
    expect(sidebar?.getAttribute("aria-hidden")).not.toBe("true");
  }, 20000);

  it("hostConsolidate_sidebar_buttons0MoveCancelsRetarget", async () => {
    const jsonPath = "/tmp/sbhc/hostConsolidate_sidebar_buttons0MoveCancelsRetarget.json";
    await mountForSpeechBubblePlace("sidebar", jsonPath);
    const bubble = await bubbleHostForPlace("sidebar", PRELOADED_BUBBLE_ID);
    await selectBody(bubble, PRELOADED_BUBBLE_ID);
    const tail = document.querySelector(
      `.sidebar-bubble-tail-hit[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
    );
    if (!(tail instanceof Element)) throw new Error("tail missing");
    fireEvent.pointerDown(tail, {
      bubbles: true,
      button: 0,
      buttons: 1,
      pointerId: 2,
      clientX: 40,
      clientY: 40,
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-candidate").length,
      ).toBeGreaterThan(0);
    });
    const target = retargetCandidateClientCenter(CATEGORY_ID);
    fireEvent.pointerMove(tail, {
      bubbles: true,
      button: 0,
      buttons: 1,
      pointerId: 2,
      clientX: target.x,
      clientY: target.y,
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-candidate").length,
      ).toBeGreaterThan(0);
      expect(document.querySelector(".sidebar-bubble-tail-preview")).not.toBeNull();
    });
    fireEvent.pointerMove(tail, {
      bubbles: true,
      button: -1,
      buttons: 0,
      pointerId: 2,
      clientX: target.x,
      clientY: target.y,
    });
    expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
    expect(document.querySelector(".sidebar-bubble-tail-preview")).toBeNull();
    fireEvent.pointerUp(tail, {
      bubbles: true,
      button: 0,
      pointerId: 2,
      clientX: target.x,
      clientY: target.y,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRELOADED_BUBBLE_ID);
    expect(moved?.target).toEqual({ kind: "row", id: TASK_ROW_ID });
    expect(moved?.dx).toBe(SPEECH_BUBBLE_DEFAULT_DX);
    expect(moved?.dy).toBe(-40);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 20000);
});