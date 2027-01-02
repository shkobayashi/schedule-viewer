// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
  mountApp,
} from "../../../test-support/appDomMount";
import { seedRegressionCatalogs } from "../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test-support/searchErrorKeysFixtures";
import { documentToJsonString } from "../../../core/schedule/serialize";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";
import type { ScheduleDocument } from "../../../core/schedule/types";
import { MCP_TOOL_SET_VIEW } from "../../mcp/model/mcpToolNames";
import type { McpScreenRequest } from "../../mcp/model/mcpScreenBridgeSnap";
import {
  runMcpTool,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";

const TASK = "e1000001-0000-4000-8000-000000000001";
const BUBBLE = "a1000001-0000-4000-8000-000000000001";
const CAT = "c1000001-0000-4000-8000-000000000002";
const GRP = "d1000001-0000-4000-8000-000000000001";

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

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn(async () => null),
}));
vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(),
}));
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
    (event: string, handler: (payload: { payload: McpScreenRequest }) => void) =>
      new Promise<() => void>((resolve) => {
        if (event === "mcp-screen-request") {
          mcpScreenRequestHandler.current = handler;
        }
        mcpListenDeferred.push({ event, resolve });
      }),
  ),
}));

function scheduleJson(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "bubble-pad",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CAT,
        name: "C",
        groups: [
          {
            id: GRP,
            name: "G",
            tasks: [
              {
                id: TASK,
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
        id: BUBBLE,
        target: { kind: "bar", id: TASK },
        attach: { side: "left", ratio: 0.5 },
        dx: 0,
        dy: -20,
        width: 80,
        text: "左寄せ",
      },
    ],
  };
  return documentToJsonString(doc);
}

function chartBubble(): HTMLElement {
  const el = document.querySelector(`[data-bubble-id="${BUBBLE}"]`);
  if (!(el instanceof HTMLElement)) throw new Error("chart bubble missing");
  return el;
}

function bubbleLeft(): number {
  return Number.parseFloat(chartBubble().style.left);
}

function timelineScrollX(): string {
  return (
    document.querySelector(".timeline-body")?.getAttribute("data-timeline-scroll-x") ??
    ""
  );
}

async function showChartBubble() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => expect(chartBubble()).toBeTruthy());
}

async function mountReady() {
  await mountApp(
    { path: "/tmp/bubble-timeline-padding/plan.json", contents: scheduleJson() },
    invoke,
  );
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await showChartBubble();
}

function bubbleBody(): HTMLElement {
  const body = chartBubble().querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("bubble body missing");
  return body;
}

function dragBubbleBy(deltaX: number, pointerId: number, finish: boolean) {
  const body = bubbleBody();
  fireEvent.pointerDown(body, {
    buttons: 1,
    clientX: 80,
    clientY: 80,
    button: 0,
    pointerId,
    bubbles: true,
  });
  fireEvent.pointerMove(body, {
    buttons: 1,
    clientX: 80 + deltaX,
    clientY: 80,
    button: 0,
    pointerId,
    bubbles: true,
  });
  if (finish) {
    fireEvent.pointerUp(body, {
      clientX: 80 + deltaX,
      clientY: 80,
      button: 0,
      pointerId,
      bubbles: true,
    });
  }
}

describe("chart bubble timeline padding DOM", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 1, 12, 0, 0));
    localStorage.clear();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
    Element.prototype.scrollIntoView = () => undefined;
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1280,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    });
    class ResizeObserverStub implements ResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        if (target instanceof HTMLElement) {
          Object.defineProperty(target, "clientWidth", {
            configurable: true,
            value: 1024,
          });
          Object.defineProperty(target, "clientHeight", {
            configurable: true,
            value: 480,
          });
        }
        this.callback(
          [
            {
              target,
              contentRect: new DOMRect(0, 0, 1024, 480),
            } as ResizeObserverEntry,
          ],
          this,
        );
      }
      unobserve(): void {}
      disconnect(): void {}
    }
    globalThis.ResizeObserver = ResizeObserverStub;
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.useRealTimers();
  });

  // feature: VIEW-04, NAV-02, EDIT-24
  it("keeps the month-view box left at least 0 after a left drag in day view", async () => {
    await mountReady();
    fireEvent.click(screen.getByRole("button", { name: "日" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "日" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    await showChartBubble();
    dragBubbleBy(-280, 11, true);
    await waitFor(() => expect(bubbleLeft()).toBeLessThan(240));
    fireEvent.click(screen.getByRole("button", { name: "月" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "月" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    await showChartBubble();
    await waitFor(() => expect(bubbleLeft()).toBeGreaterThanOrEqual(0));
  }, 20000);

  // feature: VIEW-04, EDIT-24
  it("does not change the period while the bubble is dragged", async () => {
    await mountReady();
    fireEvent.click(screen.getByRole("button", { name: "月" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "月" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    await showChartBubble();
    const scrollBefore = timelineScrollX();
    const leftBefore = bubbleLeft();
    dragBubbleBy(-200, 12, false);
    await waitFor(() => expect(bubbleLeft()).toBeLessThan(leftBefore));
    expect(timelineScrollX()).toBe(scrollBefore);
    expect(bubbleLeft()).toBeLessThan(0);
    fireEvent.pointerUp(bubbleBody(), {
      clientX: -120,
      clientY: 80,
      button: 0,
      pointerId: 12,
      bubbles: true,
    });
    await waitFor(() => expect(bubbleLeft()).toBeGreaterThanOrEqual(0));
  }, 20000);
});
