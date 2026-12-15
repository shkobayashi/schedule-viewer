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
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SET_VIEW,
} from "../model/mcpToolNames";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import type { ScheduleDocument, SpeechBubble } from "../model/types";
import type { TimelineLinkPolyline } from "../model/timelineLinkPolylines";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
  flushMicrotasks,
  mountApp,
  pressKey,
} from "../test/appDomMount";
import {
  clearTimelineTaskBarHoverPointCache,
  fireTimelineBodyMouseMoveOverTaskRow,
  prepareTimelineTaskBarHoverPoint,
} from "../test/timelineBodyPointerDom";
import { expectExpandedBubbleBorderWidths } from "../test/expectExpandedBubbleBorderWidths";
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
    widenTimelineSlotForRetarget.current = false;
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

  it("chartLinkCollapsedPlus_keepsSelectionAndShowsNoTail", async () => {
    const path = "/tmp/chart-link-bubbles/collapsed-plus-keeps-selection.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"]`,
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
        `[data-bubble-id="${CONN_BUBBLE}"]`,
      );
      if (!(el instanceof HTMLButtonElement)) throw new Error("plus missing");
      return el;
    });
    expect(plus.classList.contains("selected")).toBe(true);
    expect(plus.textContent).toBe("+");
    expect(document.querySelectorAll(".sidebar-bubble-body")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0);
    const PLUS_LEFT = 187;
    const PLUS_TOP = 92;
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
        `[data-bubble-id="${CONN_BUBBLE}"] .sidebar-bubble-body`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("body missing");
      return el;
    });
    expect(opened.textContent).toBe("繋がり吹き出し");
    expect(
      document
        .querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`)
        ?.classList.contains("selected"),
    ).toBe(true);
    expect(document.querySelectorAll("[data-chart-link-bubble]")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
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
    fireEvent.click(bubbleBeforeFilter);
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
    fireEvent.click(
      document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement,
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
    fireEvent.click(
      document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement,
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
    fireEvent.click(
      document.querySelector(`[data-bubble-id="${CONN_BUBBLE}"]`) as HTMLElement,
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
    fireEvent.click(bubble);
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
    fireEvent.click(bubble);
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
    fireEvent.click(bubble);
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
    fireEvent.click(bubble);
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
    fireEvent.click(bubble);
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
    fireEvent.click(bubble);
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
    fireEvent.click(bubble);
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

  it("chartConnectionBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput", async () => {
    const parsed = parseScheduleText(scheduleJsonFilteredConnectionBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = parsed.document;
    doc.bubbles![0]!.text = "寄せ本文";
    const path = "/tmp/chart-link-bubbles/align.json";
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();

    const bubble = document.querySelector(
      "[data-chart-link-bubble]",
    ) as HTMLElement;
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

it("TC-SET-11e: connection bubble thick border matches the tail and the default stays 1px and 1.5", async () => {
    const path = "/tmp/chart-link-bubbles/border-width-conn.json";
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
    const bubble = await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"]`,
      ) as HTMLElement;
      expect(el.querySelector(".sidebar-bubble-body")?.textContent).toBe(
        "繋がり吹き出し",
      );
      expect(Number.parseFloat(el.style.left)).toBe(199);
      expect(Number.parseFloat(el.style.top)).toBe(71);
      return el;
    });
    expectExpandedBubbleBorderWidths(bubble, "1px");
    const tail = document.querySelector(
      ".chart-link-bubbles-overlay .sidebar-bubble-tail",
    );
    if (!(tail instanceof SVGElement)) throw new Error("tail missing");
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
    expect(Number.parseFloat(bubble.style.left)).toBe(199);
    expect(Number.parseFloat(bubble.style.top)).toBe(71);
  }, 15000);

  it("TC-SET-11f: predecessor bubble thick border matches the tail and the default stays 1px and 1.5", async () => {
    const path = "/tmp/chart-link-bubbles/border-width-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    const bubble = await waitFor(() => {
      expect(appChartLinkBubbleElements()).toHaveLength(1);
      const el = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"]`,
      ) as HTMLElement;
      expect(el.querySelector(".sidebar-bubble-body")?.textContent).toBe(
        "前後線吹き出し",
      );
      expect(Number.parseFloat(el.style.left)).toBe(202);
      expect(Number.parseFloat(el.style.top)).toBe(64);
      return el;
    });
    expectExpandedBubbleBorderWidths(bubble, "1px");
    const tail = document.querySelector(
      ".chart-link-bubbles-overlay .sidebar-bubble-tail",
    );
    if (!(tail instanceof SVGElement)) throw new Error("tail missing");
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
    expect(Number.parseFloat(bubble.style.left)).toBe(202);
    expect(Number.parseFloat(bubble.style.top)).toBe(64);
  }, 15000);

  async function expectChartLinkSelectedBubbleIds(expected: string[]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_BUBBLES, {});
    const parsed = JSON.parse(lastMcpReplyText(invoke)) as {
      bubbles: Array<{ id: string }>;
    };
    expect(parsed.bubbles.map((item) => item.id)).toEqual(expected);
  }

  const CHART_BODY_XY = { clientX: 80, clientY: 80 };

  async function mountChartPredecessorBubbleUnselected() {
    const path = "/tmp/chart-link-bubbles/select-on-release-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      expect(el.style.left).toBe("202px");
      expect(el.style.top).toBe("64px");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartLinkSelectedBubbleIds([]);
    return bubble;
  }

  async function mountChartConnectionBubbleUnselected() {
    const path = "/tmp/chart-link-bubbles/select-on-release-conn.json";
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
    await ensureAppChartLinkBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      expect(el.style.left).toBe("199px");
      expect(el.style.top).toBe("71px");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartLinkSelectedBubbleIds([]);
    return bubble;
  }

  const PRED_CHART_TARGET = {
    kind: "predecessor" as const,
    id: TASK_B,
    peer: TASK_A,
  };

  const CONN_CHART_TARGET = {
    kind: "connection" as const,
    id: TASK_A,
    peer: TASK_C,
  };

  it("chartConnectionBubble_releaseOnBodySelectsUnselected", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(body.textContent).toBe("繋がり吹き出し");
  });

  it("chartPredecessorBubble_releaseOnBodySelectsUnselected", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    expect(body.textContent).toBe("前後線吹き出し");
  });

  it("chartConnectionBubble_pointerDownOnBodyDoesNotSelect", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 2 });
    await expectChartLinkSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("chartPredecessorBubble_pointerDownOnBodyDoesNotSelect", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 2 });
    await expectChartLinkSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("chartConnectionBubble_dragAt3pxSelectsOnMove", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(bubble.classList.contains("selected")).toBe(true);
  });

  it("chartPredecessorBubble_dragAt3pxSelectsOnMove", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
  });

  it("chartConnectionBubble_nonLeftPointerDoesNotSelect", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 2, pointerId: 2 });
    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("chartPredecessorBubble_nonLeftPointerDoesNotSelect", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 2, pointerId: 2 });
    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
  });

  it("chartConnectionBubble_unselectedTailHitStrokeIsDrawnWidth", async () => {
    await mountChartConnectionBubbleUnselected();
    const hit = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${CONN_BUBBLE}"]`,
    );
    const drawn = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail`,
    );
    if (
      hit == null ||
      drawn == null ||
      hit.tagName.toLowerCase() !== "line" ||
      drawn.tagName.toLowerCase() !== "line"
    ) {
      throw new Error("tail lines missing");
    }
    expect(hit.getAttribute("stroke-width")).toBe("1.5");
    expect(hit.getAttribute("x1")).toBe(drawn.getAttribute("x1"));
    expect(hit.getAttribute("y1")).toBe(drawn.getAttribute("y1"));
    expect(hit.getAttribute("x2")).toBe(drawn.getAttribute("x2"));
    expect(hit.getAttribute("y2")).toBe(drawn.getAttribute("y2"));
    const grabbed = hit;
    fireEvent.pointerDown(hit, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    fireEvent.pointerMove(hit, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(
      document.querySelector(
        `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${CONN_BUBBLE}"]`,
      ),
    ).toBe(grabbed);
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(hit.getAttribute("stroke-width")).toBe("12");
  });

  it("chartPredecessorBubble_unselectedTailHitStrokeIsDrawnWidth", async () => {
    await mountChartPredecessorBubbleUnselected();
    const hit = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${PRED_BUBBLE}"]`,
    );
    const drawn = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail`,
    );
    if (
      hit == null ||
      drawn == null ||
      hit.tagName.toLowerCase() !== "line" ||
      drawn.tagName.toLowerCase() !== "line"
    ) {
      throw new Error("tail lines missing");
    }
    expect(hit.getAttribute("stroke-width")).toBe("1.5");
    expect(hit.getAttribute("x1")).toBe(drawn.getAttribute("x1"));
    expect(hit.getAttribute("y1")).toBe(drawn.getAttribute("y1"));
    expect(hit.getAttribute("x2")).toBe(drawn.getAttribute("x2"));
    expect(hit.getAttribute("y2")).toBe(drawn.getAttribute("y2"));
    const grabbed = hit;
    fireEvent.pointerDown(hit, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    fireEvent.pointerMove(hit, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    expect(
      document.querySelector(
        `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${PRED_BUBBLE}"]`,
      ),
    ).toBe(grabbed);
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    expect(hit.getAttribute("stroke-width")).toBe("12");
  });

  it("chartConnectionBubble_unselectedTailReleaseSelects", async () => {
    await mountChartConnectionBubbleUnselected();
    const hit = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${CONN_BUBBLE}"]`,
    );
    if (hit == null || hit.tagName.toLowerCase() !== "line") {
      throw new Error("tail hit missing");
    }
    fireEvent.pointerDown(hit, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 7,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerUp(hit, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 7,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
  });

  it("chartPredecessorBubble_unselectedTailReleaseSelects", async () => {
    await mountChartPredecessorBubbleUnselected();
    const hit = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${PRED_BUBBLE}"]`,
    );
    if (hit == null || hit.tagName.toLowerCase() !== "line") {
      throw new Error("tail hit missing");
    }
    fireEvent.pointerDown(hit, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 7,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerUp(hit, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 7,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
  });

  it("chartPredecessorBubble_bodyDragAt2pxDoesNotMove", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles).toHaveLength(1);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");

    fireEvent.pointerUp(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartPredecessorBubble_bodyDragAt3pxMovesBox", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("205px");
      expect(bubble.style.top).toBe("64px");
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);

    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("205px");
      expect(bubble.style.top).toBe("64px");
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles).toHaveLength(1);
    expect(after.bubbles?.[0]?.dx).toBe(15);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  });

  it("chartPredecessorBubble_textDragPast3pxMovesBox", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(text, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(text, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("212px");
      expect(bubble.style.top).toBe("64px");
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);

    fireEvent.pointerUp(text, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("212px");
    expect(bubble.style.top).toBe("64px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles).toHaveLength(1);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  });

  it("chartPredecessorBubble_shellDragPast3pxDoesNotMoveBox", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(bubble, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(bubble, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");

    fireEvent.pointerUp(bubble, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartPredecessorBubble_nonLeftDragDoesNotMove", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartPredecessorBubble_bodyDragCommitClearsExplanationAndUndoRestores", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "前後の移動で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 6,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 6,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("212px");
      expect(bubble.style.top).toBe("64px");
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 6,
      bubbles: true,
    });
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(PRED_CHART_TARGET);

    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(bubble.style.left).toBe("202px");
      expect(bubble.style.top).toBe("64px");
    });
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(undone.bubbles?.[0]?.dx).toBe(12);
    expect(undone.bubbles?.[0]?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  });

  it("chartConnectionBubble_bodyDragAt2pxDoesNotMove", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles).toHaveLength(1);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");

    fireEvent.pointerUp(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartConnectionBubble_bodyDragAt3pxMovesBox", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("202px");
      expect(bubble.style.top).toBe("71px");
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);

    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("202px");
      expect(bubble.style.top).toBe("71px");
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles).toHaveLength(1);
    expect(after.bubbles?.[0]?.dx).toBe(15);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  });

  it("chartConnectionBubble_textDragPast3pxMovesBox", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(text, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(text, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("209px");
      expect(bubble.style.top).toBe("71px");
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);

    fireEvent.pointerUp(text, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("209px");
    expect(bubble.style.top).toBe("71px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles).toHaveLength(1);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  });

  it("chartConnectionBubble_shellDragPast3pxDoesNotMoveBox", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(bubble, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(bubble, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");

    fireEvent.pointerUp(bubble, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartConnectionBubble_nonLeftDragDoesNotMove", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartConnectionBubble_bodyDragCommitClearsExplanationAndUndoRestores", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "繋がりの移動で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 6,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 6,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("209px");
      expect(bubble.style.top).toBe("71px");
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 6,
      bubbles: true,
    });
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual(CONN_CHART_TARGET);

    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(bubble.style.left).toBe("199px");
      expect(bubble.style.top).toBe("71px");
    });
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(undone.bubbles?.[0]?.dx).toBe(12);
    expect(undone.bubbles?.[0]?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  });

  function chartLinkBubbleInOverlay(bubbleId: string): HTMLElement {
    const overlay = document.querySelector(".chart-link-bubbles-overlay");
    if (overlay == null) throw new Error("chart link overlay missing");
    const el = overlay.querySelector(`[data-bubble-id="${bubbleId}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("chart link bubble missing");
    return el;
  }

  async function selectChartLinkBubbleBody(bubble: HTMLElement, bubbleId: string) {
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([bubbleId]);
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

  it("chartPredecessorBubble_edgeAndCornerHitsAtScale1", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const inDoc = doc.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(inDoc?.width).toBe(140);
    expect(inDoc?.dx).toBe(12);
    expect(inDoc?.dy).toBe(-30);
    const box = chartLinkBubbleInOverlay(PRED_BUBBLE);
    const right = box.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const top = box.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="top"]',
    );
    const corner = box.querySelector(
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
  }, 15000);

  it("chartPredecessorBubble_selectedRightEdgeDragWidensWidth", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  }, 15000);

  it("chartPredecessorBubble_selectedLeftEdgeDragKeepsRightEdge", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("192px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartPredecessorBubble_selectedTopEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("212px");
    expect(bubble.style.top).toBe("74px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartPredecessorBubble_selectedBottomEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("212px");
    expect(bubble.style.top).toBe("74px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartPredecessorBubble_selectedTopRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const corner = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartPredecessorBubble_selectedBottomRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const corner = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartPredecessorBubble_selectedTopLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const corner = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("192px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartPredecessorBubble_selectedBottomLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const corner = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("192px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartPredecessorBubble_nonLeftEdgeDragDoesNotResize", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("chartPredecessorBubble_selectedLeftEdgeDragStopsAtWidth72", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
      clientX: 180,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 180,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("270px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("72px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(72);
    expect(moved?.dx).toBe(80);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartPredecessorBubble_unselectedRightEdgeDragAt3pxMovesNotWidth", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerMove(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([PRED_BUBBLE]);
    fireEvent.pointerUp(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("205px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartConnectionBubble_edgeAndCornerHitsAtScale1", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const inDoc = doc.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(inDoc?.width).toBe(140);
    expect(inDoc?.dx).toBe(12);
    expect(inDoc?.dy).toBe(-30);
    const box = chartLinkBubbleInOverlay(CONN_BUBBLE);
    const right = box.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const top = box.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="top"]',
    );
    const corner = box.querySelector(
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
  }, 15000);

  it("chartConnectionBubble_selectedRightEdgeDragWidensWidth", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  }, 15000);

  it("chartConnectionBubble_selectedLeftEdgeDragKeepsRightEdge", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("189px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartConnectionBubble_selectedTopEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("209px");
    expect(bubble.style.top).toBe("81px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartConnectionBubble_selectedBottomEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("209px");
    expect(bubble.style.top).toBe("81px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartConnectionBubble_selectedTopRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const corner = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartConnectionBubble_selectedBottomRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const corner = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartConnectionBubble_selectedTopLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const corner = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("189px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartConnectionBubble_selectedBottomLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const corner = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("189px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartConnectionBubble_nonLeftEdgeDragDoesNotResize", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("chartConnectionBubble_selectedLeftEdgeDragStopsAtWidth72", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
      clientX: 180,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(edge, {
      clientX: 180,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("267px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("72px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(72);
    expect(moved?.dx).toBe(80);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartConnectionBubble_unselectedRightEdgeDragAt3pxMovesNotWidth", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    await expectChartLinkSelectedBubbleIds([]);
    fireEvent.pointerMove(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartLinkSelectedBubbleIds([CONN_BUBBLE]);
    fireEvent.pointerUp(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartPredecessorBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "前後の右辺で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(bubble.style.left).toBe("202px");
      expect(bubble.style.top).toBe("64px");
      expect(bubble.style.width).toBe("140px");
    });
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    const restored = undone.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(restored?.width).toBe(140);
    expect(restored?.dx).toBe(12);
    expect(restored?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  it("chartConnectionBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "繋がりの右辺で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(bubble.style.left).toBe("199px");
      expect(bubble.style.top).toBe("71px");
      expect(bubble.style.width).toBe("140px");
    });
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    const restored = undone.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(restored?.width).toBe(140);
    expect(restored?.dx).toBe(12);
    expect(restored?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  it("chartPredecessorBubble_textPointerDoesNotSelect", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "前後の移動で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    expect(getComputedStyle(text).userSelect).toBe("none");
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(selectElementText(text)).toBe("前後線吹き出し");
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("前後線吹き出し");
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
    expect(bubble.style.left).toBe("205px");
    expect(bubble.style.top).toBe("64px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(15);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  });

  it("chartPredecessorBubble_edgePointerDoesNotSelect", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, PRED_BUBBLE);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("前後線吹き出し");
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("140px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("前後線吹き出し");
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("150px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.width).toBe(150);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
  });

  it("chartPredecessorBubble_tailPointerDoesNotSelect", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const tail = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${PRED_BUBBLE}"]`,
    );
    if (tail == null || tail.tagName.toLowerCase() !== "line") {
      throw new Error("tail hit missing");
    }
    expect(getComputedStyle(tail).userSelect).toBe("none");
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    tail.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(true);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("前後線吹き出し");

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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.text).toBe("前後線吹き出し");
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);

    expect(selectElementText(text)).toBe("前後線吹き出し");
    fireEvent.pointerDown(tail, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.text).toBe("前後線吹き出し");
  });

  it("chartConnectionBubble_textPointerDoesNotSelect", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "繋がりの移動で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    expect(getComputedStyle(text).userSelect).toBe("none");
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(selectElementText(text)).toBe("繋がり吹き出し");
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
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("繋がり吹き出し");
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("71px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(15);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  });

  it("chartConnectionBubble_edgePointerDoesNotSelect", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    await selectChartLinkBubbleBody(bubble, CONN_BUBBLE);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("繋がり吹き出し");
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("140px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("繋がり吹き出し");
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
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("150px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.width).toBe(150);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
  });

  it("chartConnectionBubble_tailPointerDoesNotSelect", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const tail = document.querySelector(
      `.chart-link-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${CONN_BUBBLE}"]`,
    );
    if (tail == null || tail.tagName.toLowerCase() !== "line") {
      throw new Error("tail hit missing");
    }
    expect(getComputedStyle(tail).userSelect).toBe("none");
    const selectStart = new Event("selectstart", { bubbles: true, cancelable: true });
    tail.dispatchEvent(selectStart);
    expect(selectStart.defaultPrevented).toBe(true);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("繋がり吹き出し");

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
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.text).toBe("繋がり吹き出し");
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);

    expect(selectElementText(text)).toBe("繋がり吹き出し");
    fireEvent.pointerDown(tail, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(window.getSelection()?.toString()).toBe("");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.text).toBe("繋がり吹き出し");
  });

  it("chartPredecessorBubbleEdge_absentWhenEndpointFiltered", async () => {
    const path = "/tmp/chart-link-bubbles/edge-filtered-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-link-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("前後線吹き出し");
  }, 15000);

  it("chartPredecessorBubbleEdge_absentWhileCollapsed", async () => {
    const path = "/tmp/chart-link-bubbles/edge-collapsed-pred.json";
    await mountApp(
      { path, contents: scheduleJsonPredecessorBubbleChain() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [PRED_BUBBLE],
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-link-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
      const marker = document.querySelector(
        `[data-bubble-id="${PRED_BUBBLE}"].sidebar-bubble-collapsed-marker`,
      );
      expect(marker?.textContent).toBe("+");
    });
  }, 15000);

  it("chartPredecessorBubbleEdge_excludedFromMcpPng", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(shouldCaptureNodeForMcp(edge)).toBe(false);
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
  }, 15000);

  it("chartPredecessorBubble_edgeHitIs12pxAtScale2", async () => {
    localStorage.setItem(DISPLAY_SCALE_LS_KEY, "2");
    const path = "/tmp/chart-link-bubbles/edge-scale2-pred.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await flushMicrotasks(60);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await flushMicrotasks(40);
    await ensureAppChartLinkBubblesVisible();
    await waitFor(() =>
      expect(getComputedStyle(document.documentElement).getPropertyValue("--s")).toBe(
        "2",
      ),
    );
    await waitFor(() => {
      expect(
        document.querySelector(
          `.chart-link-bubbles-overlay [data-bubble-id="${PRED_BUBBLE}"]`,
        ),
      ).not.toBeNull();
    });
    const right = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const corner = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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

  it("chartConnectionBubbleEdge_absentWhenEndpointFiltered", async () => {
    const path = "/tmp/chart-link-bubbles/edge-filtered-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-link-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("繋がり吹き出し");
  }, 15000);

  it("chartConnectionBubbleEdge_absentWhileCollapsed", async () => {
    const path = "/tmp/chart-link-bubbles/edge-collapsed-conn.json";
    await mountApp(
      { path, contents: scheduleJsonConnectionBubbleChain() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [CONN_BUBBLE],
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-link-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
      const marker = document.querySelector(
        `[data-bubble-id="${CONN_BUBBLE}"].sidebar-bubble-collapsed-marker`,
      );
      expect(marker?.textContent).toBe("+");
    });
  }, 15000);

  it("chartConnectionBubbleEdge_excludedFromMcpPng", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const edge = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(shouldCaptureNodeForMcp(edge)).toBe(false);
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
  }, 15000);

  it("chartConnectionBubble_edgeHitIs12pxAtScale2", async () => {
    localStorage.setItem(DISPLAY_SCALE_LS_KEY, "2");
    const path = "/tmp/chart-link-bubbles/edge-scale2-conn.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartLinkBubblesVisible();
    await waitFor(() =>
      expect(getComputedStyle(document.documentElement).getPropertyValue("--s")).toBe(
        "2",
      ),
    );
    const right = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const corner = chartLinkBubbleInOverlay(CONN_BUBBLE).querySelector(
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

  it("chartPredecessorBubble_escapeDuringMoveRestoresDxDyAndSelection", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("140px");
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
    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("212px");
      expect(bubble.style.top).toBe("64px");
    });
    expect(bubble.classList.contains("selected")).toBe(true);

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    body.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);

    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("140px");
    expect(bubble.classList.contains("selected")).toBe(false);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(moved?.width).toBe(140);
    expect(moved?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("chartPredecessorBubble_escapeDuringRetargetRestoresTarget", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");

    const handle = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble-retarget-handle");
      if (!(el instanceof HTMLElement)) throw new Error("handle missing");
      return el;
    });
    fireEvent.pointerDown(handle, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(handle, {
      clientX: 50,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(".sidebar-bubble-retarget-candidate").length,
      ).toBeGreaterThan(0);
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    handle.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
    expect(bubble.classList.contains("selected")).toBe(true);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");

    fireEvent.pointerUp(handle, {
      clientX: 50,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.target).toEqual(PRED_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("chartPredecessorBubble_escapeDuringWidthResizeRestoresWidth", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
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
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.style.width).toBe("140px");

    const edge = chartLinkBubbleInOverlay(PRED_BUBBLE).querySelector(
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
      expect(bubble.style.width).toBe("150px");
      expect(bubble.style.left).toBe("202px");
      expect(bubble.style.top).toBe("64px");
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    edge.dispatchEvent(escape);
    expect(bubble.style.width).toBe("140px");
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.top).toBe("64px");
    expect(bubble.classList.contains("selected")).toBe(true);

    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === PRED_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("chartConnectionBubble_escapeDuringMoveRestoresDxDyAndSelection", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("140px");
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
    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("209px");
      expect(bubble.style.top).toBe("71px");
    });
    expect(bubble.classList.contains("selected")).toBe(true);

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    body.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);

    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.top).toBe("71px");
    expect(bubble.style.width).toBe("140px");
    expect(bubble.classList.contains("selected")).toBe(false);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CONN_BUBBLE);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(moved?.width).toBe(140);
    expect(moved?.target).toEqual(CONN_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  const CHART_LINK_PRED_EDIT_TYPED = "前後線吹き出し追記";
  const CHART_LINK_PRED_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b4";

  function assertChartPredecessorBubbleLayoutAtMount(bubble: HTMLElement) {
    const { left, top, width } = bubble.style;
    if (left !== "202px" || top !== "64px" || width !== "140px") {
      throw new Error(
        `predecessor bubble layout mismatch: left=${left} top=${top} width=${width}`,
      );
    }
  }

  async function mountChartPredecessorTwoBubblesForEditOther() {
    const path = "/tmp/chart-link-bubbles/edit-other-pred.json";
    const parsed = parseScheduleText(scheduleJsonFilteredPredecessorBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    const first = doc.bubbles?.[0];
    if (first == null) throw new Error("first bubble missing");
    doc.bubbles = [
      ...(doc.bubbles ?? []),
      {
        id: CHART_LINK_PRED_EDIT_OTHER_ID,
        target: first.target,
        attach: first.attach,
        dx: 80,
        dy: first.dy,
        width: first.width,
        text: "別の吹き出し",
      },
    ];
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureAppChartLinkBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    assertChartPredecessorBubbleLayoutAtMount(bubble);
    const otherBubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${CHART_LINK_PRED_EDIT_OTHER_ID}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("other bubble missing");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartLinkSelectedBubbleIds([]);
    return { bubble, otherBubble };
  }

  function chartLinkDesignTaskRow(): HTMLElement {
    const row = [...document.querySelectorAll(".sidebar-row.task")].find((el) =>
      el.textContent?.includes("設計"),
    );
    if (!(row instanceof HTMLElement)) throw new Error("design row missing");
    return row;
  }

  async function assertChartPredecessorEditUndoRestoresOriginal() {
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "前後線吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }

  it("chartPredecessorBubble_editEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
      fireEvent.click(edge, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(edge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editTailPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
      const tail = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble-tail-hit[data-bubble-id="${PRED_BUBBLE}"]`,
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
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editOutsidePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(today.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editOtherBubblePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartPredecessorTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_LINK_PRED_EDIT_OTHER_ID}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("other shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== "別の吹き出し") {
          throw new Error("other text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(otherAfter.classList.contains("selected")).toBe(false);
      expect(otherAfter.querySelector(".sidebar-bubble-text")?.textContent).toBe("別の吹き出し");
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editOtherRowPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const designRow = chartLinkDesignTaskRow();
      expect(designRow.classList.contains("selected")).toBe(false);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editOtherBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const designRow = chartLinkDesignTaskRow();
      expect(designRow.classList.contains("selected")).toBe(false);
      const canvas = document.querySelector(".konvajs-content canvas");
      if (canvas == null) throw new Error("canvas missing");
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(canvas, {
        clientX: 400,
        clientY: 120,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(canvas, {
        clientX: 400,
        clientY: 120,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(canvas, { button, bubbles: true, clientX: 400, clientY: 120 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editEdgeDragDoesNotMove", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editEdgeContextMenuDoesNotOpen", async () => {
    cleanup();
    localStorage.clear();
    const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
        `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("202px");
    expect(shell.style.top).toBe("64px");
    expect(shell.style.width).toBe("140px");
    expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
      true,
    );
    await assertChartPredecessorEditUndoRestoresOriginal();
  });

  it("chartPredecessorBubble_editOutsidePressUnchangedTextLeavesUndoDisabled", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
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
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("前後線吹き出し");
      expect(shell.classList.contains("selected")).toBe(true);
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
    }
  });

  it("chartPredecessorBubble_editTextareaPressKeepsEditing", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
      `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
    );
    if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
    expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect(textarea.value).toBe(CHART_LINK_PRED_EDIT_TYPED);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("202px");
    expect(shell.style.top).toBe("64px");
    expect(shell.style.width).toBe("140px");
  });

  it("chartPredecessorBubble_editTopEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
      fireEvent.click(topEdge, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(topEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editOutsidePressOnBlankTextRestoresOriginal", async () => {
    for (const button of [0, 2] as const) {
      for (const blankValue of ["   ", ""] as const) {
        cleanup();
        localStorage.clear();
        const bubble = await mountChartPredecessorBubbleUnselected();
        assertChartPredecessorBubbleLayoutAtMount(bubble);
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
            `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("shell missing");
          return el;
        });
        expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
        expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("前後線吹き出し");
        expect(shell.classList.contains("selected")).toBe(true);
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(shell.style.left).toBe("202px");
        expect(shell.style.top).toBe("64px");
        expect(shell.style.width).toBe("140px");
      }
    }
  });

  it("chartPredecessorBubble_editCornerPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
      fireEvent.click(corner, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(corner.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editBottomEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
      fireEvent.click(bottomEdge, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(bottomEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editShellPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartPredecessorBubbleUnselected();
      assertChartPredecessorBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
      const shellTarget = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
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
      fireEvent.click(shellTarget, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });

  it("chartPredecessorBubble_editOtherBubbleTextPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartPredecessorTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_LINK_PRED_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${PRED_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_PRED_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_LINK_PRED_EDIT_OTHER_ID}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("other shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== "別の吹き出し") {
          throw new Error("other text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(otherAfter.classList.contains("selected")).toBe(false);
      expect(otherAfter.querySelector(".sidebar-bubble-text")?.textContent).toBe("別の吹き出し");
      expect(shell.style.left).toBe("202px");
      expect(shell.style.top).toBe("64px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartPredecessorEditUndoRestoresOriginal();
    }
  });


  const CHART_LINK_CONN_EDIT_TYPED = "繋がり吹き出し追記";
  const CHART_LINK_CONN_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b5";

  function assertChartConnectionBubbleLayoutAtMount(bubble: HTMLElement) {
    const { left, top, width } = bubble.style;
    if (left !== "199px" || top !== "71px" || width !== "140px") {
      throw new Error(
        `connection bubble layout mismatch: left=${left} top=${top} width=${width}`,
      );
    }
  }

  async function mountChartConnectionTwoBubblesForEditOther() {
    const path = "/tmp/chart-link-bubbles/edit-other-conn.json";
    const parsed = parseScheduleText(scheduleJsonFilteredConnectionBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    const first = doc.bubbles?.[0];
    if (first == null) throw new Error("first bubble missing");
    doc.bubbles = [
      ...(doc.bubbles ?? []),
      {
        id: CHART_LINK_CONN_EDIT_OTHER_ID,
        target: first.target,
        attach: first.attach,
        dx: 80,
        dy: first.dy,
        width: first.width,
        text: "別の吹き出し",
      },
    ];
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    fireEvent.click(screen.getByRole("button", { name: "今日" }));
    await flushMicrotasks(60);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
    await flushMicrotasks(40);
    await ensureAppChartLinkBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    assertChartConnectionBubbleLayoutAtMount(bubble);
    const otherBubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${CHART_LINK_CONN_EDIT_OTHER_ID}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("other bubble missing");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartLinkSelectedBubbleIds([]);
    return { bubble, otherBubble };
  }

  async function assertChartConnectionEditUndoRestoresOriginal() {
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "繋がり吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }

  it("chartConnectionBubble_editEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
      fireEvent.click(edge, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(edge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editTailPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
      const tail = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble-tail-hit[data-bubble-id="${CONN_BUBBLE}"]`,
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
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editOutsidePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(today.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editOtherBubblePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartConnectionTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_LINK_CONN_EDIT_OTHER_ID}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("other shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== "別の吹き出し") {
          throw new Error("other text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(otherAfter.classList.contains("selected")).toBe(false);
      expect(otherAfter.querySelector(".sidebar-bubble-text")?.textContent).toBe("別の吹き出し");
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editOtherRowPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const designRow = chartLinkDesignTaskRow();
      expect(designRow.classList.contains("selected")).toBe(false);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editOtherBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const designRow = chartLinkDesignTaskRow();
      expect(designRow.classList.contains("selected")).toBe(false);
      const canvas = document.querySelector(".konvajs-content canvas");
      if (canvas == null) throw new Error("canvas missing");
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
      const buttons = button === 0 ? 1 : 2;
      fireEvent.pointerDown(canvas, {
        clientX: 400,
        clientY: 120,
        button,
        buttons,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerUp(canvas, {
        clientX: 400,
        clientY: 120,
        button,
        buttons: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.click(canvas, { button, bubbles: true, clientX: 400, clientY: 120 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editEdgeDragDoesNotMove", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editEdgeContextMenuDoesNotOpen", async () => {
    cleanup();
    localStorage.clear();
    const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
        `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("199px");
    expect(shell.style.top).toBe("71px");
    expect(shell.style.width).toBe("140px");
    expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
      true,
    );
    await assertChartConnectionEditUndoRestoresOriginal();
  });

  it("chartConnectionBubble_editOutsidePressUnchangedTextLeavesUndoDisabled", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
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
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("繋がり吹き出し");
      expect(shell.classList.contains("selected")).toBe(true);
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
    }
  });

  it("chartConnectionBubble_editTextareaPressKeepsEditing", async () => {
    const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
      `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
    );
    if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
    expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect(textarea.value).toBe(CHART_LINK_CONN_EDIT_TYPED);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("199px");
    expect(shell.style.top).toBe("71px");
    expect(shell.style.width).toBe("140px");
  });

  it("chartConnectionBubble_editTopEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
      fireEvent.click(topEdge, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(topEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editOutsidePressOnBlankTextRestoresOriginal", async () => {
    for (const button of [0, 2] as const) {
      for (const blankValue of ["   ", ""] as const) {
        cleanup();
        localStorage.clear();
        const bubble = await mountChartConnectionBubbleUnselected();
        assertChartConnectionBubbleLayoutAtMount(bubble);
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
            `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("shell missing");
          return el;
        });
        expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
        expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("繋がり吹き出し");
        expect(shell.classList.contains("selected")).toBe(true);
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(shell.style.left).toBe("199px");
        expect(shell.style.top).toBe("71px");
        expect(shell.style.width).toBe("140px");
      }
    }
  });

  it("chartConnectionBubble_editCornerPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
      fireEvent.click(corner, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(corner.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editBottomEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
      fireEvent.click(bottomEdge, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(bottomEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editShellPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartConnectionBubbleUnselected();
      assertChartConnectionBubbleLayoutAtMount(bubble);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
      const shellTarget = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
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
      fireEvent.click(shellTarget, { button, bubbles: true, clientX: 80, clientY: 80 });
      const shell = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });

  it("chartConnectionBubble_editOtherBubbleTextPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartConnectionTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_LINK_CONN_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${CONN_BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_LINK_CONN_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_LINK_CONN_EDIT_OTHER_ID}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("other shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== "別の吹き出し") {
          throw new Error("other text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(otherAfter.classList.contains("selected")).toBe(false);
      expect(otherAfter.querySelector(".sidebar-bubble-text")?.textContent).toBe("別の吹き出し");
      expect(shell.style.left).toBe("199px");
      expect(shell.style.top).toBe("71px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartConnectionEditUndoRestoresOriginal();
    }
  });


  function unselectedSidebarTaskRow(): HTMLElement {
    for (const row of document.querySelectorAll(".sidebar-row.task")) {
      if (!(row instanceof HTMLElement)) continue;
      if (!row.classList.contains("selected")) return row;
    }
    throw new Error("unselected sidebar task row missing");
  }

  it("chartPredecessorBubble_dragBlocksRowHoverAndPress", async () => {
    const bubble = await mountChartPredecessorBubbleUnselected();
    const row = unselectedSidebarTaskRow();
    const rowTaskId = row.getAttribute("data-task-id");
    if (rowTaskId == null) throw new Error("task row id missing");
    const scheduleDocument = await readCurrentScheduleDocument(mcpBridge, invoke);
    await prepareTimelineTaskBarHoverPoint(row, scheduleDocument);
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
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("212px");
      expect(bubble.style.top).toBe("64px");
    });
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
    expect(bubble.style.left).toBe("212px");
    expect(bubble.style.top).toBe("64px");
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

});