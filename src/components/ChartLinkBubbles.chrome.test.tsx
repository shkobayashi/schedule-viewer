// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChartLinkBubbles } from "./ChartLinkBubbles";
import { shouldCaptureNodeForMcp } from "../model/captureMainForMcp";
import { buildChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import { connectionArcGeometry } from "../model/connections";
import {
  MCP_TOOL_EDIT_PLAN,
  MCP_TOOL_EXPLAIN_OVERLAY,
  MCP_TOOL_SET_VIEW,
} from "../model/mcpToolNames";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import type { SpeechBubble } from "../model/types";
import type { TimelineLinkPolyline } from "../model/timelineLinkPolylines";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
  flushMicrotasks,
  mountApp,
} from "../test/appDomMount";
import {
  CHART_LINK_CAT_COLLAPSED,
  CHART_LINK_CHILD,
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_A,
  CHART_LINK_TASK_B,
  CHART_LINK_TASK_C,
  connBubble,
  lastMcpReplyText,
  predBubble,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonConnectionBubbleChain,
  scheduleJsonConnectionBubbleOnCollapsedEndpoint,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
  scheduleJsonPredecessorBubbleChain,
  scheduleJsonPredecessorBubbleOnCollapsedEndpoint,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartLinkBubblesAppHarness";
import { seedRegressionCatalogs } from "../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";

const TASK_A = CHART_LINK_TASK_A;
const TASK_B = CHART_LINK_TASK_B;
const TASK_C = CHART_LINK_TASK_C;
const PRED_BUBBLE = CHART_LINK_PRED_BUBBLE;
const CONN_BUBBLE = CHART_LINK_CONN_BUBBLE;
const CHILD = CHART_LINK_CHILD;
const CAT_COLLAPSED = CHART_LINK_CAT_COLLAPSED;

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
        [
          {
            target,
            contentRect: new DOMRect(0, 0, width, height),
          } as ResizeObserverEntry,
        ],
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

function straightPredecessorPolyline(): TimelineLinkPolyline {
  return {
    fromId: TASK_A,
    toId: TASK_B,
    kind: "predecessor",
    broken: false,
    points: [100, 20, 200, 20],
  };
}

function horizontalConnectionPolyline(): TimelineLinkPolyline {
  const geom = connectionArcGeometry(10, 40, 100, 200, 50, 140, 20, 10, []);
  const id = TASK_A < TASK_C ? TASK_A : TASK_C;
  const peer = TASK_A < TASK_C ? TASK_C : TASK_A;
  return {
    fromId: id,
    toId: peer,
    kind: "connection",
    broken: false,
    points: geom.points,
  };
}

function renderChartLink(
  bubbles: SpeechBubble[],
  options: {
    linkPolylines?: TimelineLinkPolyline[];
    scrollX?: number;
    uiScale?: number;
    bubblesHidden?: boolean;
    collapsedBubbleIds?: Set<string>;
    selected?: boolean;
    canEditDocument?: boolean;
  } = {},
) {
  const polylines =
    options.linkPolylines ??
    (bubbles.some((b) => b.target.kind === "connection")
      ? [horizontalConnectionPolyline()]
      : [straightPredecessorPolyline()]);
  const selectedId =
    options.selected === true ? bubbles[0]?.id ?? null : null;
  const chartRetargetContext = buildChartBubbleRetargetContext({
    bubbles,
    rows: [],
    scrollX: options.scrollX ?? 0,
    scrollY: 0,
    viewportWidth: 800,
    viewportHeight: 400,
    rowHeight: 24,
    barHeight: 16,
    hiddenIndexes: [],
    stickyDraws: [],
    scale: options.uiScale ?? 1,
    liveAnchors: new Map(),
    linkPolylines: polylines,
    milestones: [],
    bandLayout: {
      blocks: [],
      totalHeight: 0,
      centerYById: new Map(),
      displayLabels: new Map(),
    },
    bandVisible: false,
    pxPerDay: 8,
    dateToX: () => 0,
    diamondSize: 12,
    collapsedBubbleIds: options.collapsedBubbleIds ?? new Set(),
    bubblesHidden: options.bubblesHidden ?? false,
  });
  return render(
    <ChartLinkBubbles
      bubbles={bubbles}
      linkPolylines={polylines}
      scrollX={options.scrollX ?? 0}
      viewportWidth={800}
      viewportHeight={400}
      uiScale={options.uiScale ?? 1}
      selectedBubbleId={selectedId}
      onSelectedBubbleIdChange={() => {}}
      onBubbleContextMenu={() => {}}
      collapsedBubbleIds={options.collapsedBubbleIds}
      bubblesHidden={options.bubblesHidden}
      chartRetargetContext={chartRetargetContext}
      canEditDocument={options.canEditDocument ?? options.selected === true}
      speechBubbleEditingId={null}
      onCommitSpeechBubbleRetarget={() => undefined}
    />,
  ).container;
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
  await waitFor(
    () => expect(appChartLinkBubbleElements().length).toBeGreaterThan(0),
    { timeout: 8000 },
  );
  return 0;
}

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

describe("ChartLinkBubbles chrome", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    installChartLinkChromePrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    Element.prototype.scrollIntoView = () => undefined;
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1280,
    });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
    vi.useRealTimers();
  });

  it("chartPredecessorChrome_hiddenWhenEndpointFilteredOut", async () => {
    const isolatedHidden = renderChartLink([predBubble()], { linkPolylines: [] });
    expect(isolatedHidden.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(
      0,
    );
    cleanup();
    const isolatedVisible = renderChartLink([predBubble()], {
      linkPolylines: [straightPredecessorPolyline()],
    });
    expect(isolatedVisible.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(
      1,
    );
    cleanup();

    const path = "/tmp/chart-link-bubbles/filtered-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() => {
      expect(document.querySelector(`[data-task-id="${TASK_A}"]`)).toBeNull();
      expect(appChartLinkBubbleElements()).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("前後線吹き出し");
  }, 15000);

  it("chartPredecessorChrome_hiddenWhenEndpointRowCollapsed", async () => {
    const isolated = renderChartLink([predBubble()], { linkPolylines: [] });
    expect(isolated.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(0);
    cleanup();

    const path = "/tmp/chart-link-bubbles/collapsed-pred.json";
    await mountApp(
      { path, contents: scheduleJsonPredecessorBubbleOnCollapsedEndpoint() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await waitFor(() => {
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      expect(taskRows.some((row) => row.textContent?.includes("実装"))).toBe(true);
    });
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedCategoryIds: [CAT_COLLAPSED],
    });
    await waitFor(() => {
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      expect(taskRows.some((row) => row.textContent?.includes("実装"))).toBe(
        false,
      );
      expect(appChartLinkBubbleElements()).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("畳み端点");
  }, 15000);

  it("chartPredecessorChrome_scrollXShiftsBoxLeftWithLink", async () => {
    const path = "/tmp/chart-link-bubbles/scroll-x-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    const baseScrollX = await ensureAppChartLinkBubblesVisible();
    await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"]`,
      ) as HTMLElement;
      expect(Number.parseFloat(el.style.left)).toBe(202);
      expect(Number.parseFloat(el.style.top)).toBe(64);
    });
    const el0 = document.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"]`,
    ) as HTMLElement;
    const left0 = Number.parseFloat(el0.style.left);
    const top0 = Number.parseFloat(el0.style.top);

    const scrollDelta = 8;
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      scrollX: baseScrollX + scrollDelta,
    });
    await flushMicrotasks(40);
    await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"]`,
      ) as HTMLElement;
      expect(Number.parseFloat(el.style.left)).toBe(186);
      expect(Number.parseFloat(el.style.top)).toBe(top0);
    });
    const elScrolled = document.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(elScrolled.style.left)).toBe(left0 - scrollDelta * 2);
  }, 15000);

  it("chartPredecessorChrome_boxAtLiteralPixelsWhenUiScale2", () => {
    const bubble = predBubble({
      dx: 12,
      dy: -24,
      attach: { side: "right", ratio: 0.5 },
    });
    const container = renderChartLink([bubble], { uiScale: 2 });
    const el = container.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"]`,
    ) as HTMLElement;
    expect(el).not.toBeNull();
    expect(Number.parseFloat(el.style.left)).toBe(174);
    expect(Number.parseFloat(el.style.top)).toBe(-28);
  });

  it("chartPredecessorChrome_childHiddenWhenParentCollapsed", async () => {
    const child: SpeechBubble = {
      id: CHILD,
      target: { kind: "bubble", id: PRED_BUBBLE },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -10,
      width: 100,
      text: "子前後線",
    };
    const isolated = renderChartLink([predBubble(), child], {
      collapsedBubbleIds: new Set([PRED_BUBBLE]),
    });
    expect(isolated.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(1);
    expect(isolated.textContent).not.toContain("子前後線");
    cleanup();

    const path = "/tmp/chart-link-bubbles/parent-collapsed-pred.json";
    await mountApp(
      { path, contents: scheduleJsonPredecessorBubbleChain() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(2);
    expect(document.body.textContent).toContain("子前後線");
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [PRED_BUBBLE],
    });
    expect(lastMcpReplyText(invoke)).toContain("見方を変えました");
    await waitFor(() => {
      expect(document.body.textContent).not.toContain("子前後線");
      expect(appChartLinkBubbleElements()).toHaveLength(1);
    });
    const collapsedLinkBubble = document.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"].sidebar-bubble-collapsed-marker`,
    ) as HTMLElement | null;
    expect(collapsedLinkBubble).toBeDefined();
    expect(collapsedLinkBubble!.textContent).toBe("+");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(2);
    expect(doc.bubbles?.map((item) => item.text).sort()).toEqual(
      ["前後線吹き出し", "子前後線"].sort(),
    );
  }, 15000);

  it("chartPredecessorChrome_hiddenWhenBubblesHidden", async () => {
    const container = renderChartLink([predBubble()], { bubblesHidden: true });
    expect(container.querySelector("[data-chart-link-bubble]")).toBeNull();

    const path = "/tmp/chart-link-bubbles/hidden-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() =>
      expect(document.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(0),
    );
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles?.length).toBeGreaterThanOrEqual(1);
    expect(doc.bubbles?.some((item) => item.text === "前後線吹き出し")).toBe(true);
  }, 15000);

  it("chartPredecessorChrome_minusCollapsesClearsExplanation", async () => {
    const path = "/tmp/chart-link-bubbles/minus-collapse-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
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
    const overlay = document.querySelector(
      ".chart-link-bubbles-overlay",
    ) as HTMLElement;
    expect(
      within(overlay).getAllByRole("button", { name: "吹き出しを畳む" }),
    ).toHaveLength(1);
    const collapseBtn = within(overlay).getByRole("button", {
      name: "吹き出しを畳む",
    });
    expect(collapseBtn.textContent).toBe("\u2212");
    fireEvent.click(collapseBtn);
    await waitFor(() => {
      expect(
        within(overlay).queryAllByRole("button", { name: "吹き出しを畳む" }),
      ).toHaveLength(0);
      expect(
        within(overlay).getAllByRole("button", { name: "吹き出しを展開" }),
      ).toHaveLength(1);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("前後線吹き出し");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  it("chartPredecessorChrome_pngIncludesBoxExcludesHandle", () => {
    const container = renderChartLink([predBubble()], { selected: true });
    const body = container.querySelector(".sidebar-bubble-body");
    expect(body).not.toBeNull();
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
    const handle = container.querySelector(".sidebar-bubble-retarget-handle");
    expect(handle).not.toBeNull();
    expect(shouldCaptureNodeForMcp(handle)).toBe(false);
  });

  it("chartPredecessorChrome_showsRetargetHandleWhenSelected", () => {
    const unselected = renderChartLink([predBubble()]);
    expect(
      unselected.querySelectorAll(".sidebar-bubble-retarget-handle"),
    ).toHaveLength(0);
    cleanup();
    const container = renderChartLink([predBubble()], { selected: true });
    expect(
      container.querySelectorAll(".sidebar-bubble-retarget-handle"),
    ).toHaveLength(1);
    const handle = container.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(Number.parseFloat(handle.style.width)).toBe(10);
    expect(Number.parseFloat(handle.style.height)).toBe(10);
  });

  it("chartConnectionChrome_hiddenWhenEndpointFilteredOut", async () => {
    const isolatedHidden = renderChartLink([connBubble()], { linkPolylines: [] });
    expect(isolatedHidden.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(
      0,
    );
    cleanup();
    const isolatedVisible = renderChartLink([connBubble()], {
      linkPolylines: [horizontalConnectionPolyline()],
    });
    expect(isolatedVisible.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(
      1,
    );
    cleanup();

    const path = "/tmp/chart-link-bubbles/filtered-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    const bubbleBeforeFilter = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.pointerDown(bubbleBeforeFilter, { button: 0, pointerId: 11 });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(1);
    });
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() => {
      expect(document.querySelector(`[data-task-id="${TASK_A}"]`)).toBeNull();
      expect(appChartLinkBubbleElements()).toHaveLength(0);
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(0);
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-candidate"),
      ).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("繋がり吹き出し");
  }, 15000);

  it("chartConnectionChrome_hiddenWhenEndpointRowCollapsed", async () => {
    const isolated = renderChartLink([connBubble()], { linkPolylines: [] });
    expect(isolated.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(0);
    cleanup();

    const path = "/tmp/chart-link-bubbles/collapsed-conn.json";
    await mountApp(
      { path, contents: scheduleJsonConnectionBubbleOnCollapsedEndpoint() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await waitFor(() => {
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      expect(taskRows.some((row) => row.textContent?.includes("検証"))).toBe(true);
    });
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    fireEvent.pointerDown(
      document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement,
      { button: 0, pointerId: 12 },
    );
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(1);
    });
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedCategoryIds: [CAT_COLLAPSED],
    });
    await waitFor(() => {
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      expect(taskRows.some((row) => row.textContent?.includes("検証"))).toBe(
        false,
      );
      expect(appChartLinkBubbleElements()).toHaveLength(0);
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("畳み繋がり");
  }, 15000);

  it("chartConnectionChrome_boxAtLiteralPixelsWhenUiScale2", () => {
    const poly = horizontalConnectionPolyline();
    const bubble = connBubble({
      dx: 12,
      dy: -24,
      attach: { side: "right", ratio: 0.5 },
    });
    const container = renderChartLink([bubble], { uiScale: 2, linkPolylines: [poly] });
    const el = container.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    expect(el).not.toBeNull();
    expect(Number.parseFloat(el.style.left)).toBe(154);
    expect(Number.parseFloat(el.style.top)).toBe(48);
  });

  it("chartConnectionChrome_scrollXShiftsBoxLeftWithArc", async () => {
    const path = "/tmp/chart-link-bubbles/scroll-x-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await flushMicrotasks(60);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await flushMicrotasks(40);
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"]`,
      ) as HTMLElement;
      expect(Number.parseFloat(el.style.left)).toBe(199);
      expect(Number.parseFloat(el.style.top)).toBe(71);
    });
    const el0 = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    const left0 = Number.parseFloat(el0.style.left);
    const top0 = Number.parseFloat(el0.style.top);

    const scrollDelta = 8;
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      scrollX: scrollDelta,
    });
    await flushMicrotasks(40);
    await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"]`,
      ) as HTMLElement;
      expect(Number.parseFloat(el.style.left)).toBe(183);
      expect(Number.parseFloat(el.style.top)).toBe(top0);
    });
    const elScrolled = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(elScrolled.style.left)).toBe(
      left0 - scrollDelta * 2,
    );
  }, 15000);

  it("chartConnectionChrome_childHiddenWhenParentCollapsed", async () => {
    const child: SpeechBubble = {
      id: CHILD,
      target: { kind: "bubble", id: CONN_BUBBLE },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -10,
      width: 100,
      text: "子繋がり",
    };
    const isolated = renderChartLink([connBubble(), child], {
      collapsedBubbleIds: new Set([CONN_BUBBLE]),
    });
    expect(isolated.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(1);
    expect(isolated.textContent).not.toContain("子繋がり");
    cleanup();

    const path = "/tmp/chart-link-bubbles/parent-collapsed-conn.json";
    await mountApp(
      { path, contents: scheduleJsonConnectionBubbleChain() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(2);
    expect(document.body.textContent).toContain("子繋がり");
    fireEvent.pointerDown(
      document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement,
      { button: 0, pointerId: 13 },
    );
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(1);
    });
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [CONN_BUBBLE],
    });
    expect(lastMcpReplyText(invoke)).toContain("見方を変えました");
    await waitFor(() => {
      expect(document.body.textContent).not.toContain("子繋がり");
      expect(appChartLinkBubbleElements()).toHaveLength(1);
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(1);
    });
    const collapsedLinkBubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"].sidebar-bubble-collapsed-marker`,
    ) as HTMLElement | null;
    expect(collapsedLinkBubble).toBeDefined();
    expect(collapsedLinkBubble!.textContent).toBe("+");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(2);
    expect(doc.bubbles?.map((item) => item.text).sort()).toEqual(
      ["繋がり吹き出し", "子繋がり"].sort(),
    );
  }, 15000);

  it("chartConnectionChrome_hiddenWhenBubblesHidden", async () => {
    const container = renderChartLink([connBubble()], { bubblesHidden: true });
    expect(container.querySelector("[data-chart-link-bubble]")).toBeNull();

    const path = "/tmp/chart-link-bubbles/hidden-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    fireEvent.pointerDown(
      document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement,
      { button: 0, pointerId: 14 },
    );
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(1);
    });
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() => {
      expect(document.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(0);
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles?.some((item) => item.text === "繋がり吹き出し")).toBe(true);
  }, 15000);

  it("chartConnectionChrome_pngIncludesBoxExcludesHandle", () => {
    const container = renderChartLink([connBubble()], { selected: true });
    const body = container.querySelector(".sidebar-bubble-body");
    expect(body).not.toBeNull();
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
    const handle = container.querySelector(".sidebar-bubble-retarget-handle");
    expect(handle).not.toBeNull();
    expect(shouldCaptureNodeForMcp(handle)).toBe(false);
  });

  it("chartConnectionChrome_showsRetargetHandleAtLiteralPixels", async () => {
    const path = "/tmp/chart-link-bubbles/handle-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await flushMicrotasks(60);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await flushMicrotasks(40);
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
    });
    expect(
      document.querySelectorAll(".sidebar-bubble-retarget-handle"),
    ).toHaveLength(0);
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(bubble.style.left)).toBe(199);
    expect(Number.parseFloat(bubble.style.top)).toBe(71);
    expect(
      bubble.querySelector(".sidebar-bubble-body")?.textContent,
    ).toBe("繋がり吹き出し");
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 1 });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-handle"),
      ).toHaveLength(1);
    });
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(Number.parseFloat(handle.style.left)).toBe(182);
    expect(Number.parseFloat(handle.style.top)).toBe(96);
    expect(Number.parseFloat(handle.style.width)).toBe(10);
    expect(Number.parseFloat(handle.style.height)).toBe(10);
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("繋がり吹き出し");
  }, 15000);

  it("chartConnectionChrome_retargetDrag_showsTwentyTwoCandidatesAtLiteralPixels", async () => {
    widenTimelineSlotForRetarget.current = true;
    const path = "/tmp/chart-link-bubbles/retarget-candidates-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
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
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 2 });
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
    fireEvent.pointerMove(handle, { pointerId: 3, clientX: 4, clientY: 4 });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-candidate"),
      ).toHaveLength(27);
    });
    const arcCandidate = document.querySelector(
      '.sidebar-bubble-retarget-candidate[data-retarget-link-kind="connection"][data-retarget-ratio="0.5"]',
    ) as HTMLElement;
    expect(Number.parseFloat(arcCandidate.style.left)).toBe(183);
    expect(Number.parseFloat(arcCandidate.style.top)).toBe(97);
    expect(Number.parseFloat(arcCandidate.style.width)).toBe(8);
    expect(Number.parseFloat(arcCandidate.style.height)).toBe(8);
    const box = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(box.style.left)).toBe(199);
    expect(Number.parseFloat(box.style.top)).toBe(71);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    widenTimelineSlotForRetarget.current = false;
  }, 15000);

  it("chartConnectionChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter", async () => {
    widenTimelineSlotForRetarget.current = true;
    const path = "/tmp/chart-link-bubbles/retarget-preview-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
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
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 2 });
    const hit = await waitFor(() => {
      const el = document.querySelector(
        ".chart-link-bubbles-overlay .sidebar-bubble-tail-hit",
      ) as SVGElement;
      expect(el).not.toBeNull();
      expect(el.getAttribute("stroke-width")).toBe("12");
      return el;
    });
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(Number.parseFloat(handle.style.width)).toBe(10);
    expect(Number.parseFloat(handle.style.height)).toBe(10);
    fireEvent.pointerDown(hit, {
      button: 0,
      pointerId: 3,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 3,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    const preview = document.querySelector(
      ".sidebar-bubble-tail-preview",
    ) as SVGLineElement;
    expect(preview.getAttribute("x1")).toBe("4");
    expect(preview.getAttribute("y1")).toBe("4");
    expect(
      document.querySelectorAll(".sidebar-bubble-retarget-candidate"),
    ).toHaveLength(27);
    const arcCandidate = document.querySelector(
      '.sidebar-bubble-retarget-candidate[data-retarget-link-kind="connection"][data-retarget-ratio="0.5"]',
    ) as HTMLElement;
    expect(Number.parseFloat(arcCandidate.style.left)).toBe(183);
    expect(Number.parseFloat(arcCandidate.style.top)).toBe(97);
    expect(Number.parseFloat(arcCandidate.style.width)).toBe(8);
    expect(Number.parseFloat(arcCandidate.style.height)).toBe(8);
    fireEvent.pointerMove(document, {
      pointerId: 3,
      clientX: 193,
      clientY: 101,
      buttons: 1,
    });
    expect(preview.getAttribute("x1")).toBe("187");
    expect(preview.getAttribute("y1")).toBe("101");
    const box = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(box.style.left)).toBe(199);
    expect(Number.parseFloat(box.style.top)).toBe(71);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles).toHaveLength(1);
    expect(before.bubbles?.[0]?.text).toBe("繋がり吹き出し");
    fireEvent.pointerUp(document, {
      pointerId: 3,
      clientX: 4,
      clientY: 4,
      buttons: 0,
    });
    expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles).toHaveLength(1);
    expect(after.bubbles?.[0]?.text).toBe("繋がり吹き出し");
    expect(Number.parseFloat(box.style.left)).toBe(199);
    expect(Number.parseFloat(box.style.top)).toBe(71);
    widenTimelineSlotForRetarget.current = false;
  }, 15000);

  it("chartConnectionChrome_retargetPreview_dropOutsideKeepsExplanation", async () => {
    widenTimelineSlotForRetarget.current = true;
    const path = "/tmp/chart-link-bubbles/retarget-preview-explain-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await expandSidebarUntilTask("検証");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await flushMicrotasks(60);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "プレビュー半径外",
    });
    await flushMicrotasks(40);
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
    });
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 20 });
    const hit = await waitFor(() => {
      const el = document.querySelector(
        ".chart-link-bubbles-overlay .sidebar-bubble-tail-hit",
      ) as SVGElement;
      expect(el).not.toBeNull();
      return el;
    });
    fireEvent.pointerDown(hit, {
      button: 0,
      pointerId: 21,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 21,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    fireEvent.pointerUp(document, {
      pointerId: 21,
      clientX: 4,
      clientY: 4,
      buttons: 0,
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("繋がり吹き出し");
    widenTimelineSlotForRetarget.current = false;
  }, 15000);

  it("chartConnectionChrome_retargetPreview_omittedFromMcpPng", async () => {
    widenTimelineSlotForRetarget.current = true;
    const path = "/tmp/chart-link-bubbles/retarget-preview-png-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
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
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 22 });
    const hit = await waitFor(() => {
      const el = document.querySelector(
        ".chart-link-bubbles-overlay .sidebar-bubble-tail-hit",
      ) as SVGElement;
      expect(el).not.toBeNull();
      return el;
    });
    fireEvent.pointerDown(hit, {
      button: 0,
      pointerId: 23,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 23,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-candidate"),
      ).toHaveLength(27);
    });
    const preview = document.querySelector(
      ".sidebar-bubble-tail-preview",
    ) as SVGLineElement;
    expect(preview).not.toBeNull();
    expect(shouldCaptureNodeForMcp(preview)).toBe(false);
    widenTimelineSlotForRetarget.current = false;
  }, 15000);

  it("chartConnectionChrome_retargetScalesHandleAtUiScale2", async () => {
    localStorage.setItem(DISPLAY_SCALE_LS_KEY, "2");
    const path = "/tmp/chart-link-bubbles/retarget-scale2-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await flushMicrotasks(60);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await flushMicrotasks(40);
    await waitFor(() => {
      expect(getComputedStyle(document.documentElement).getPropertyValue("--s")).toBe(
        "2",
      );
    });
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
    });
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(bubble.style.left)).toBe(211);
    expect(Number.parseFloat(bubble.style.top)).toBe(143);
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 4 });
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    expect(Number.parseFloat(handle.style.left)).toBe(177);
    expect(Number.parseFloat(handle.style.top)).toBe(193);
    expect(Number.parseFloat(handle.style.width)).toBe(20);
    expect(Number.parseFloat(handle.style.height)).toBe(20);
  }, 15000);

  it("chartConnectionChrome_deleteEndpointRemovesBubbleOneUndo", async () => {
    const path = "/tmp/chart-link-bubbles/delete-endpoint-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    const scrollX = await ensureAppChartLinkBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(40);
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
    });
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(bubble.style.left)).toBe(199);
    expect(Number.parseFloat(bubble.style.top)).toBe(71);
    expect(
      bubble.querySelector(".sidebar-bubble-body")?.textContent,
    ).toBe("繋がり吹き出し");
    fireEvent.click(screen.getByText("検証"));
    fireEvent.click(screen.getByRole("button", { name: "削除" }));
    const dialog = await screen.findByRole("dialog", { name: "タスク削除" });
    expect(screen.queryByRole("button", { name: "残す" })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "削除" }));
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(0);
    });
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    const scrollAfterUndo = await ensureAppChartLinkBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      scrollX: scrollAfterUndo,
      scrollY: 0,
    });
    await flushMicrotasks(40);
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
      const restored = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"]`,
      ) as HTMLElement;
      expect(
        restored.querySelector(".sidebar-bubble-body")?.textContent,
      ).toBe("繋がり吹き出し");
      expect(Number.parseFloat(restored.style.left)).toBe(199);
      expect(Number.parseFloat(restored.style.top)).toBe(71);
    });
  }, 20000);

  it("chartPredecessorChrome_editPlanClearPredecessorsRemovesBubbleUndoRestores", async () => {
    const path = "/tmp/chart-link-bubbles/clear-pred-via-mcp.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    await runMcpTool(mcpBridge, MCP_TOOL_EDIT_PLAN, {
      ops: [
        {
          type: "setPredecessors",
          taskId: CHART_LINK_TASK_B,
          predecessors: [],
        },
      ],
    });
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(0);
    });
    expect(screen.getByText("設計")).toBeInTheDocument();
    expect(screen.getByText("実装")).toBeInTheDocument();
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles == null || doc.bubbles.length === 0).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
      expect(
        document
          .querySelector(`[data-bubble-id="${PRED_BUBBLE}"]`)
          ?.querySelector(".sidebar-bubble-body")?.textContent,
      ).toBe("前後線吹き出し");
    });
  }, 20000);

  it("chartPredecessorRetarget_dropOnRowEastMidpointCommitsRow", async () => {
    const path = "/tmp/chart-link-bubbles/retarget-row-commit-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    const bubble = document.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 90 });
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".chart-link-bubbles-overlay .sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const handleRect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: 91,
      clientX: handleRect.left + handleRect.width / 2,
      clientY: handleRect.top + handleRect.height / 2,
    });
    fireEvent.pointerMove(document, {
      pointerId: 91,
      clientX: handleRect.left + 40,
      clientY: handleRect.top,
      buttons: 1,
    });
    await waitFor(() => {
      expect(document.querySelectorAll("[data-retarget-row-id]").length).toBeGreaterThan(0);
    });
    const row = document.querySelector(
      `[data-retarget-row-id="${CHART_LINK_TASK_A}"]`,
    ) as HTMLElement;
    const overlay = document.querySelector(
      ".chart-link-bubbles-overlay",
    ) as HTMLElement;
    const overlayRect = overlay.getBoundingClientRect();
    const left = Number.parseFloat(row.style.left);
    const top = Number.parseFloat(row.style.top);
    const aimX = overlayRect.left + left + 4;
    const aimY = overlayRect.top + top + 4;
    fireEvent.pointerMove(document, {
      pointerId: 91,
      clientX: aimX,
      clientY: aimY,
      buttons: 1,
    });
    fireEvent.pointerUp(document, {
      clientX: aimX,
      clientY: aimY,
      buttons: 0,
      pointerId: 91,
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const pred = doc.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(pred?.target.kind).toBe("row");
    expect(pred?.target.id).toBe(CHART_LINK_TASK_A);
    expect(pred?.attach.side).toBe("right");
    expect(pred?.attach.ratio).toBe(0.5);
  }, 15000);

  it("chartConnectionRetarget_dropOnRowEastMidpointCommitsRow", async () => {
    const path = "/tmp/chart-link-bubbles/retarget-row-commit-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 100 });
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".chart-link-bubbles-overlay .sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const handleRect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: 101,
      clientX: handleRect.left + handleRect.width / 2,
      clientY: handleRect.top + handleRect.height / 2,
    });
    fireEvent.pointerMove(document, {
      pointerId: 101,
      clientX: handleRect.left + 40,
      clientY: handleRect.top,
      buttons: 1,
    });
    await waitFor(() => {
      expect(document.querySelectorAll("[data-retarget-row-id]").length).toBeGreaterThan(0);
    });
    const row = document.querySelector(
      `[data-retarget-row-id="${CHART_LINK_TASK_A}"]`,
    ) as HTMLElement;
    const overlay = document.querySelector(
      ".chart-link-bubbles-overlay",
    ) as HTMLElement;
    const overlayRect = overlay.getBoundingClientRect();
    const left = Number.parseFloat(row.style.left);
    const top = Number.parseFloat(row.style.top);
    const aimX = overlayRect.left + left + 4;
    const aimY = overlayRect.top + top + 4;
    fireEvent.pointerMove(document, {
      pointerId: 101,
      clientX: aimX,
      clientY: aimY,
      buttons: 1,
    });
    fireEvent.pointerUp(document, {
      clientX: aimX,
      clientY: aimY,
      buttons: 0,
      pointerId: 101,
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const conn = doc.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(conn?.target.kind).toBe("row");
    expect(conn?.target.id).toBe(CHART_LINK_TASK_A);
    expect(conn?.attach.side).toBe("right");
    expect(conn?.attach.ratio).toBe(0.5);
  }, 15000);

  async function openPredecessorBubbleContextMenu() {
    const bubble = document.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"][data-chart-link-bubble]`,
    ) as HTMLElement;
    fireEvent.contextMenu(bubble, { clientX: 420, clientY: 80 });
    await screen.findByRole("menu");
    return bubble;
  }

  function predecessorBubbleBody(): HTMLElement {
    const body = document.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"] .sidebar-bubble-body`,
    ) as HTMLElement | null;
    if (body == null) throw new Error("predecessor bubble body missing");
    return body;
  }

  function predecessorBubbleBox(): HTMLElement {
    const bubble = document.querySelector(
      `[data-bubble-id="${PRED_BUBBLE}"][data-chart-link-bubble]`,
    ) as HTMLElement | null;
    if (bubble == null) throw new Error("predecessor bubble box missing");
    return bubble;
  }

  async function closeLinkBubbleTextarea(bubbleId: string) {
    const textarea = document.querySelector(
      `[data-bubble-id="${bubbleId}"] .sidebar-bubble-textarea`,
    ) as HTMLTextAreaElement | null;
    if (textarea != null) {
      fireEvent.keyDown(textarea, { key: "Escape" });
      await waitFor(() =>
        expect(
          document.querySelector(
            `[data-bubble-id="${bubbleId}"] .sidebar-bubble-textarea`,
          ),
        ).toBeNull(),
      );
    }
  }

  it("chartPredecessorChrome_menuCenterAndRightAlignBodyAndTextarea", async () => {
    const path = "/tmp/chart-link-bubbles/pred-menu-text-align.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    expect(getComputedStyle(predecessorBubbleBody()).textAlign).toBe("start");
    expect(predecessorBubbleBody().style.textAlign).toBe("");
    let doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(
      doc.bubbles?.find((item) => item.id === PRED_BUBBLE)?.textAlign,
    ).toBeUndefined();

    await openPredecessorBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "左" }));
    expect(screen.queryByRole("button", { name: "未保存" })).toBeNull();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(
      doc.bubbles?.find((item) => item.id === PRED_BUBBLE)?.textAlign,
    ).toBeUndefined();

    expect(Number.parseFloat(predecessorBubbleBox().style.left)).toBe(202);
    expect(Number.parseFloat(predecessorBubbleBox().style.top)).toBe(64);

    await openPredecessorBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
    await waitFor(() => {
      expect(predecessorBubbleBody().style.textAlign).toBe("center");
    });
    expect(Number.parseFloat(predecessorBubbleBox().style.left)).toBe(202);
    expect(Number.parseFloat(predecessorBubbleBox().style.top)).toBe(64);

    fireEvent.pointerDown(predecessorBubbleBox(), { button: 0, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Enter" });
    let textarea = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"] .sidebar-bubble-textarea`,
      ) as HTMLTextAreaElement | null;
      expect(el).not.toBeNull();
      return el as HTMLTextAreaElement;
    });
    expect(textarea.style.textAlign).toBe("center");
    expect(textarea.value).toBe("前後線吹き出し");
    await closeLinkBubbleTextarea(PRED_BUBBLE);

    await openPredecessorBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "右" }));
    await waitFor(() => {
      expect(predecessorBubbleBody().style.textAlign).toBe("right");
    });
    expect(Number.parseFloat(predecessorBubbleBox().style.left)).toBe(202);
    expect(Number.parseFloat(predecessorBubbleBox().style.top)).toBe(64);
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles?.find((item) => item.id === PRED_BUBBLE)?.textAlign).toBe(
      "right",
    );

    fireEvent.pointerDown(predecessorBubbleBox(), { button: 0, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Enter" });
    textarea = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"] .sidebar-bubble-textarea`,
      ) as HTMLTextAreaElement | null;
      expect(el).not.toBeNull();
      return el as HTMLTextAreaElement;
    });
    expect(textarea.style.textAlign).toBe("right");
    expect(textarea.value).toBe("前後線吹き出し");
    await closeLinkBubbleTextarea(PRED_BUBBLE);

    await openPredecessorBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "左" }));
    await waitFor(() => {
      expect(predecessorBubbleBody().style.textAlign).toBe("");
      expect(getComputedStyle(predecessorBubbleBody()).textAlign).toBe("start");
    });
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(
      doc.bubbles?.find((item) => item.id === PRED_BUBBLE)?.textAlign,
    ).toBeUndefined();
  }, 20000);

  it("chartPredecessorChrome_collapsedPlusStaysPlusWhenTextAlignRight", async () => {
    const parsed = parseScheduleText(scheduleJsonFilteredPredecessorBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = parsed.document;
    doc.bubbles = doc.bubbles?.map((item) =>
      item.id === PRED_BUBBLE ? { ...item, textAlign: "right" as const } : item,
    );
    const path = "/tmp/chart-link-bubbles/pred-collapsed-align-right.json";
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [PRED_BUBBLE],
    });
    const marker = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"].sidebar-bubble-collapsed-marker`,
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    expect(marker.textContent).toBe("+");
    expect(marker.style.textAlign).toBe("");
    expect(getComputedStyle(marker).textAlign).toBe("center");
    expect(marker.style.width).toBe("18px");
    expect(marker.style.height).toBe("18px");
    expect(marker.querySelector(".sidebar-bubble-body")).toBeNull();
  }, 15000);

  async function openConnectionBubbleContextMenu() {
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"][data-chart-link-bubble]`,
    ) as HTMLElement;
    fireEvent.contextMenu(bubble, { clientX: 420, clientY: 80 });
    await screen.findByRole("menu");
    return bubble;
  }

  function connectionBubbleBody(): HTMLElement {
    const body = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"] .sidebar-bubble-body`,
    ) as HTMLElement | null;
    if (body == null) throw new Error("connection bubble body missing");
    return body;
  }

  function connectionBubbleBox(): HTMLElement {
    const bubble = document.querySelector(
      `[data-bubble-id="${CONN_BUBBLE}"][data-chart-link-bubble]`,
    ) as HTMLElement | null;
    if (bubble == null) throw new Error("connection bubble box missing");
    return bubble;
  }

  it("chartConnectionTextAlign_menuCenterAndRightSetBodyAndTextarea", async () => {
    const path = "/tmp/chart-link-bubbles/conn-menu-text-align.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    expect(appChartLinkBubbleElements()).toHaveLength(1);
    expect(getComputedStyle(connectionBubbleBody()).textAlign).toBe("start");
    expect(connectionBubbleBody().style.textAlign).toBe("");
    let doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(
      doc.bubbles?.find((item) => item.id === CONN_BUBBLE)?.textAlign,
    ).toBeUndefined();

    await openConnectionBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "左" }));
    expect(screen.queryByRole("button", { name: "未保存" })).toBeNull();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(
      doc.bubbles?.find((item) => item.id === CONN_BUBBLE)?.textAlign,
    ).toBeUndefined();

    expect(Number.parseFloat(connectionBubbleBox().style.left)).toBe(199);
    expect(Number.parseFloat(connectionBubbleBox().style.top)).toBe(71);

    await openConnectionBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
    await waitFor(() => {
      expect(connectionBubbleBody().style.textAlign).toBe("center");
    });
    expect(Number.parseFloat(connectionBubbleBox().style.left)).toBe(199);
    expect(Number.parseFloat(connectionBubbleBox().style.top)).toBe(71);

    fireEvent.pointerDown(connectionBubbleBox(), { button: 0, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Enter" });
    let textarea = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"] .sidebar-bubble-textarea`,
      ) as HTMLTextAreaElement | null;
      expect(el).not.toBeNull();
      return el as HTMLTextAreaElement;
    });
    expect(textarea.style.textAlign).toBe("center");
    expect(textarea.value).toBe("繋がり吹き出し");
    await closeLinkBubbleTextarea(CONN_BUBBLE);

    await openConnectionBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "右" }));
    await waitFor(() => {
      expect(connectionBubbleBody().style.textAlign).toBe("right");
    });
    expect(Number.parseFloat(connectionBubbleBox().style.left)).toBe(199);
    expect(Number.parseFloat(connectionBubbleBox().style.top)).toBe(71);
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles?.find((item) => item.id === CONN_BUBBLE)?.textAlign).toBe(
      "right",
    );

    fireEvent.pointerDown(connectionBubbleBox(), { button: 0, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Enter" });
    textarea = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"] .sidebar-bubble-textarea`,
      ) as HTMLTextAreaElement | null;
      expect(el).not.toBeNull();
      return el as HTMLTextAreaElement;
    });
    expect(textarea.style.textAlign).toBe("right");
    expect(textarea.value).toBe("繋がり吹き出し");
    await closeLinkBubbleTextarea(CONN_BUBBLE);

    await openConnectionBubbleContextMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "左" }));
    await waitFor(() => {
      expect(connectionBubbleBody().style.textAlign).toBe("");
      expect(getComputedStyle(connectionBubbleBody()).textAlign).toBe("start");
    });
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(
      doc.bubbles?.find((item) => item.id === CONN_BUBBLE)?.textAlign,
    ).toBeUndefined();
  }, 20000);

  it("chartConnectionChrome_collapsedPlusStaysPlusWhenTextAlignRight", async () => {
    const parsed = parseScheduleText(scheduleJsonFilteredConnectionBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = parsed.document;
    doc.bubbles = doc.bubbles?.map((item) =>
      item.id === CONN_BUBBLE ? { ...item, textAlign: "right" as const } : item,
    );
    const path = "/tmp/chart-link-bubbles/conn-collapsed-align-right.json";
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [CONN_BUBBLE],
    });
    const marker = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"].sidebar-bubble-collapsed-marker`,
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    expect(marker.textContent).toBe("+");
    expect(marker.style.textAlign).toBe("");
    expect(getComputedStyle(marker).textAlign).toBe("center");
    expect(marker.style.width).toBe("18px");
    expect(marker.style.height).toBe("18px");
    expect(marker.querySelector(".sidebar-bubble-body")).toBeNull();
  }, 15000);
});