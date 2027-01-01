// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MCP_TOOL_EXPLAIN_OVERLAY, MCP_TOOL_SET_VIEW } from "../../../mcp/model/mcpToolNames";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
  mountApp,
} from "../../../../test-support/appDomMount";
import {
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonMilestoneBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../../test/chartMilestoneBubblesAppHarness";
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
  (): McpScreenBridgeHarness => ({
    mcpScreenRequestHandler,
    mcpListenDeferred,
  }),
);

function installChartMilestoneChromePrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback(
        [{ target, contentRect: new DOMRect(0, 0, 1024, 480) } as ResizeObserverEntry],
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

function appMilestoneBubbleElements(): NodeListOf<Element> {
  const app = document.querySelector(".app");
  if (app == null) {
    return document.querySelectorAll("[data-chart-milestone-bubble='__none__']");
  }
  return app.querySelectorAll("[data-chart-milestone-bubble]");
}

async function ensureAppChartMilestoneBubblesVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => expect(appMilestoneBubbleElements().length).toBeGreaterThan(0), {
    timeout: 8000,
  });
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

describe("ChartMilestoneBubbles chrome regression", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    seedRegressionCatalogs(readRegressionText);
    installChartMilestoneChromePrereqs();
    installMatchMedia();
    invoke.mockReset();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1280 });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
    vi.useRealTimers();
  });

  // feature: EDIT-24, VIEW-16
  it("chartMilestoneChrome_minusCollapsesClearsExplanation", async () => {
    const path = "/tmp/chart-milestone-bubbles/minus-collapse-ms.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    await waitFor(() => {
      expect(appMilestoneBubbleElements()).toHaveLength(1);
    });
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "菱形吹き出し畳み",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const overlay = document.querySelector(".chart-milestone-bubbles-overlay") as HTMLElement;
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
    expect(doc.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);
});