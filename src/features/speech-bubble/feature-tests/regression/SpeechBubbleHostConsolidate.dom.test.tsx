// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../../model/bubbles";
import {
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SET_VIEW,
} from "../../../mcp/model/mcpToolNames";
import { parseScheduleText } from "../../../schedule-file/model/parseScheduleText";
import type { ScheduleDocument } from "../../../../core/schedule/types";
import {
  lastMcpReplyText,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonFilteredBarBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../../test/chartBarBubblesAppHarness";
import {
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
} from "../../test/chartLinkBubblesAppHarness";
import { scheduleJsonMilestoneBubble } from "../../test/chartMilestoneBubblesAppHarness";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  realPrimaryClick,
} from "../../../../test-support/appDomMount";
import { seedRegressionCatalogs } from "../../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../../test-support/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../../mcp/model/mcpScreenBridgeSnap";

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

async function expectSelectedBubbleIds(expected: string[]) {
  await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_BUBBLES, {});
  const parsed = JSON.parse(lastMcpReplyText(invoke)) as { bubbles: Array<{ id: string }> };
  expect(parsed.bubbles.map((item) => item.id)).toEqual(expected);
}

type SpeechBubblePlace = "sidebar" | "bar" | "milestone" | "predecessor" | "connection";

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

describe("SpeechBubbleHostConsolidate regression", () => {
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

  // feature: EDIT-24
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
