// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MCP_TOOL_EXPLAIN_OVERLAY,
  MCP_TOOL_SET_VIEW,
} from "../../../mcp/model/mcpToolNames";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  realPrimaryClick,
} from "../../../../test-support/appDomMount";
import {
  CHART_LINK_CONN_BUBBLE,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../../test/chartLinkBubblesAppHarness";
import { seedRegressionCatalogs } from "../../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../../test-support/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../../mcp/model/mcpScreenBridgeSnap";

const CONN_BUBBLE = CHART_LINK_CONN_BUBBLE;

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

const mcpScreenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));

const mcpListenDeferred = vi.hoisted(
  () => [] as Array<{ event: string; resolve: (off: () => void) => void }>,
);

const mcpBridge = vi.hoisted(
  (): McpScreenBridgeHarness => ({
    mcpScreenRequestHandler,
    mcpListenDeferred,
  }),
);

const widenTimelineSlotForRetarget = vi.hoisted(() => ({ current: false }));

function installChartLinkChromePrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      const width = 1024;
      const height = 480;
      if (
        widenTimelineSlotForRetarget.current &&
        target instanceof HTMLElement &&
        target.classList.contains("timeline-slot")
      ) {
        Object.defineProperty(target, "clientWidth", {
          configurable: true,
          value: width,
        });
        Object.defineProperty(target, "clientHeight", {
          configurable: true,
          value: height,
        });
      }
      this.callback(
        [{ target, contentRect: new DOMRect(0, 0, width, height) } as ResizeObserverEntry],
        this,
      );
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub;
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined;
  }
}

function appChartLinkBubbleElements(): NodeListOf<Element> {
  const app = document.querySelector(".app");
  if (app == null) {
    return document.querySelectorAll("[data-chart-link-bubble='__none__']");
  }
  return app.querySelectorAll("[data-chart-link-bubble]");
}

async function ensureAppChartLinkBubblesVisible(): Promise<number> {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await flushMicrotasks(60);
  for (const scrollX of [0, 8, 16, 24, 32, 40, 48, 56, 64]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(20);
    if (appChartLinkBubbleElements().length > 0) return scrollX;
  }
  await waitFor(() => expect(appChartLinkBubbleElements().length).toBeGreaterThan(0), {
    timeout: 8000,
  });
  return 0;
}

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
        if (event === "mcp-screen-request") {
          mcpScreenRequestHandler.current = handler;
        }
        mcpListenDeferred.push({ event, resolve });
      }),
  ),
}));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn(async () => null) }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

describe("ChartLinkBubbles chrome regression", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    installChartLinkChromePrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1280 });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    widenTimelineSlotForRetarget.current = false;
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
    vi.useRealTimers();
  });

  // feature: EDIT-24, VIEW-16
  it("chartPredecessorChrome_minusCollapsesClearsExplanation", async () => {
    const path = "/tmp/chart-link-bubbles/minus-collapse-pred.json";
    await mountApp({ path, contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
    });
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "前後線吹き出し畳み",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const overlay = document.querySelector(".chart-link-bubbles-overlay") as HTMLElement;
    expect(within(overlay).getAllByRole("button", { name: "吹き出しを畳む" })).toHaveLength(1);
    const collapseBtn = within(overlay).getByRole("button", { name: "吹き出しを畳む" });
    expect(collapseBtn.textContent).toBe("\u2212");
    fireEvent.click(collapseBtn);
    await waitFor(() => {
      expect(within(overlay).queryAllByRole("button", { name: "吹き出しを畳む" })).toHaveLength(
        0,
      );
      expect(within(overlay).getAllByRole("button", { name: "吹き出しを展開" })).toHaveLength(1);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("前後線吹き出し");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  // feature: EDIT-24
  it("chartConnectionChrome_retargetDrag_showsTwentyTwoCandidatesAtLiteralPixels", async () => {
    widenTimelineSlotForRetarget.current = true;
    const path = "/tmp/chart-link-bubbles/retarget-candidates-conn.json";
    await mountApp({ path, contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await expandSidebarUntilTask("検証");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await flushMicrotasks(60);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await flushMicrotasks(40);
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
    });
    const bubble = document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement;
    const bubbleBodyCandidates = bubble.querySelector(".sidebar-bubble-body");
    if (!(bubbleBodyCandidates instanceof HTMLElement)) {
      throw new Error("bubble body missing");
    }
    realPrimaryClick(bubbleBodyCandidates);
    const handle = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble-retarget-handle") as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const rect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      buttons: 1,
      button: 0,
      pointerId: 3,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    });
    fireEvent.pointerMove(handle, { buttons: 1, pointerId: 3, clientX: 4, clientY: 4 });
    await waitFor(() => {
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(27);
    });
    const arcCandidate = document.querySelector(
      '.sidebar-bubble-retarget-candidate[data-retarget-link-kind="connection"][data-retarget-ratio="0.5"]',
    ) as HTMLElement;
    expect(Number.parseFloat(arcCandidate.style.left)).toBe(183);
    expect(Number.parseFloat(arcCandidate.style.top)).toBe(97);
    expect(Number.parseFloat(arcCandidate.style.width)).toBe(8);
    expect(Number.parseFloat(arcCandidate.style.height)).toBe(8);
    const box = document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement;
    expect(Number.parseFloat(box.style.left)).toBe(199);
    expect(Number.parseFloat(box.style.top)).toBe(71);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    widenTimelineSlotForRetarget.current = false;
  }, 15000);
});