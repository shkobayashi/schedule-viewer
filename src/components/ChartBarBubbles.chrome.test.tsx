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
import { ChartBarBubbles } from "./ChartBarBubbles";
import { shouldCaptureNodeForMcp } from "../model/captureMainForMcp";
import { buildChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import { categoryCollapseKey, computeVisibleRows } from "../model/rows";
import { buildTimelineTaskAnchors } from "../model/timelineLiveAnchors";
import {
  MCP_TOOL_EXPLAIN_OVERLAY,
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SET_VIEW,
} from "../model/mcpToolNames";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";
import type {
  Category,
  ScheduleDocument,
  ScheduleFilters,
  ScheduleId,
  SpeechBubble,
  VisibleRow,
} from "../model/types";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  openCommandPalette,
  pressKey,
} from "../test/appDomMount";
import {
  clearTimelineTaskBarHoverPointCache,
  fireTimelineBodyMouseMoveOverTaskRow,
  prepareTimelineTaskBarHoverPoint,
} from "../test/timelineBodyPointerDom";
import { expectExpandedBubbleBorderWidths } from "../test/expectExpandedBubbleBorderWidths";
import {
  CHART_BAR_BUBBLE,
  CHART_BAR_CAT_COLLAPSED,
  CHART_BAR_CHILD,
  CHART_BAR_TASK_A,
  CHART_BAR_TASK_B,
  lastMcpReplyText,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonBarBubbleChain,
  scheduleJsonBarBubbleOnCollapsedCategoryTask,
  scheduleJsonFilteredBarBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";
import { seedRegressionCatalogs } from "../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";

const TASK_A = CHART_BAR_TASK_A;
const TASK_B = CHART_BAR_TASK_B;
const BUBBLE = CHART_BAR_BUBBLE;
const CHILD = CHART_BAR_CHILD;
const CAT_COLLAPSED = CHART_BAR_CAT_COLLAPSED;

const chromeScheduleFilters: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "ZYX_NO_TASK_MATCHES",
  noteSearch: "",
};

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

function installChartBarChromePrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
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
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined;
  }
}

function appChartBarBubbleElements(): NodeListOf<Element> {
  const app = document.querySelector(".app");
  if (app == null) return document.querySelectorAll("[data-chart-bar-bubble='__none__']");
  return app.querySelectorAll("[data-chart-bar-bubble]");
}

async function ensureAppChartBarBubblesVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(
    () => expect(appChartBarBubbleElements().length).toBeGreaterThan(0),
    { timeout: 8000 },
  );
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

function makeTaskRow(id: string, y: number): VisibleRow {
  return {
    type: "task",
    y,
    task: {
      id,
      name: id === TASK_A ? "設計" : "実装",
      start: "2026-04-01",
      end: "2026-04-10",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  };
}

function barBubble(overrides: Partial<SpeechBubble> = {}): SpeechBubble {
  return {
    id: BUBBLE,
    target: { kind: "bar", id: TASK_A },
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -30,
    width: 140,
    text: "バー吹き出し",
    ...overrides,
  };
}

function liveAnchors(rows: VisibleRow[], scrollX = 0, pxPerDay = 22) {
  const dateToX = (d: Date) => {
    const day = Math.floor(
      (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
        Date.UTC(2026, 3, 1)) /
        86_400_000,
    );
    return day * pxPerDay - scrollX;
  };
  return buildTimelineTaskAnchors({
    visibleRows: rows,
    scrollY: 0,
    rowHeight: 32,
    barHeight: 14,
    pxPerDay,
    dateToX,
  });
}

function renderChart(
  bubbles: SpeechBubble[],
  options: {
    rows?: VisibleRow[];
    scrollX?: number;
    uiScale?: number;
    bubblesHidden?: boolean;
    collapsedBubbleIds?: Set<string>;
    selected?: boolean;
    linkMode?: boolean;
    onSelectedBubbleIdChange?: (bubbleId: ScheduleId | null) => void;
  } = {},
) {
  const rows = options.rows ?? [makeTaskRow(TASK_A, 0)];
  const scrollX = options.scrollX ?? 0;
  const anchors = liveAnchors(rows, scrollX);
  const chartRetargetContext = buildChartBubbleRetargetContext({
    bubbles,
    rows,
      scrollX,
    scrollY: 0,
    viewportWidth: 800,
    viewportHeight: 400,
    rowHeight: 32,
    barHeight: 14,
    hiddenIndexes: [],
    stickyDraws: [],
    scale: options.uiScale ?? 1,
    liveAnchors: anchors,
    linkPolylines: [],
    milestones: [],
    bandLayout: {
      blocks: [],
      totalHeight: 0,
      centerYById: new Map(),
      displayLabels: new Map(),
    },
    bandVisible: false,
    pxPerDay: 22,
    dateToX: () => 0,
    diamondSize: 12,
    collapsedBubbleIds: options.collapsedBubbleIds ?? new Set(),
    bubblesHidden: options.bubblesHidden ?? false,
  });
  return render(
    <ChartBarBubbles
      bubbles={bubbles}
      rows={rows}
      scrollX={options.scrollX ?? 0}
      scrollY={0}
      viewportWidth={800}
      viewportHeight={400}
      rowHeight={32}
      barHeight={14}
      sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
      uiScale={options.uiScale ?? 1}
      liveAnchors={anchors}
      selectedBubbleId={options.selected ? bubbles[0]?.id ?? null : null}
      onSelectedBubbleIdChange={options.onSelectedBubbleIdChange ?? (() => {})}
      linkMode={options.linkMode}
      onBubbleContextMenu={() => {}}
      collapsedBubbleIds={options.collapsedBubbleIds}
      bubblesHidden={options.bubblesHidden}
      chartRetargetContext={chartRetargetContext}
      canEditDocument={options.selected === true}
      speechBubbleEditingId={null}
      onCommitSpeechBubbleRetarget={() => undefined}
    />,
  ).container;
}

function docWithBarBubble(): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "cat",
        name: "C",
        groups: [
          {
            id: "grp",
            name: "G",
            tasks: [
              {
                id: TASK_A,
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
    bubbles: [barBubble()],
  };
}

function visibleRowsCollapsedMiddle(): VisibleRow[] {
  const categories: Category[] = [
    {
      id: "cat-top",
      name: "上",
      groups: [
        {
          id: "grp-top",
          name: "G",
          tasks: [
            {
              id: TASK_A,
              name: "A",
              start: "2026-04-01",
              end: "2026-04-02",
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
    {
      id: CAT_COLLAPSED,
      name: "畳む",
      groups: [
        {
          id: "grp-mid",
          name: "G",
          tasks: [
            {
              id: TASK_B,
              name: "B",
              start: "2026-04-01",
              end: "2026-04-02",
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
  ];
  return computeVisibleRows(
    categories,
    {
      assignee: "all",
      status: "all",
      confidence: "all",
      overdue: "all",
      relation: "all",
      milestone: "all",
      tags: [],
      search: "",
      noteSearch: "",
    },
    new Set([categoryCollapseKey(CAT_COLLAPSED)]),
    "2026-04-01",
    null,
  );
}

describe("ChartBarBubbles chrome", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    installChartBarChromePrereqs();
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

  it("chartBarChrome_hiddenWhenTaskFilteredOut", async () => {
    const categories = docWithBarBubble().categories;
    const visible = computeVisibleRows(
      categories,
      chromeScheduleFilters,
      new Set(),
      "2026-04-01",
      null,
    );
    expect(visible.some((row) => row.type === "task" && row.task.id === TASK_A)).toBe(
      false,
    );
    const container = renderChart([barBubble()], { rows: visible });
    expect(container.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(0);

    const path = "/tmp/chart-bar-bubbles/filtered.json";
    await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    expect(document.querySelector(`[data-task-id="${TASK_A}"]`)).toBeTruthy();
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() => {
      expect(document.querySelector(`[data-task-id="${TASK_A}"]`)).toBeNull();
      expect(appChartBarBubbleElements()).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("バー吹き出し");
  });

  it("chartBarChrome_hiddenWhenTaskRowCollapsed", async () => {
    const bubbleOnB = barBubble({
      target: { kind: "bar", id: TASK_B },
      text: "畳み行",
    });
    const visible = visibleRowsCollapsedMiddle();
    expect(
      visible.some((row) => row.type === "task" && row.task.id === TASK_B),
    ).toBe(false);
    const container = renderChart([bubbleOnB], { rows: visible });
    expect(container.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(0);

    const path = "/tmp/chart-bar-bubbles/collapsed-row.json";
    await mountApp(
      { path, contents: scheduleJsonBarBubbleOnCollapsedCategoryTask() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await waitFor(() => {
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      expect(taskRows.some((row) => row.textContent?.includes("B"))).toBe(true);
    });
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedCategoryIds: [CAT_COLLAPSED],
    });
    await waitFor(() => {
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      expect(taskRows.some((row) => row.textContent?.includes("B"))).toBe(false);
      expect(appChartBarBubbleElements()).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("畳み行");
  });

  it("chartBarChrome_childHiddenWhenParentCollapsed", async () => {
    const child: SpeechBubble = {
      id: CHILD,
      target: { kind: "bubble", id: BUBBLE },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -10,
      width: 100,
      text: "子チャート",
    };
    const isolated = renderChart([barBubble(), child], {
      collapsedBubbleIds: new Set([BUBBLE]),
    });
    expect(isolated.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(1);
    expect(isolated.textContent).not.toContain("子チャート");
    cleanup();

    const path = "/tmp/chart-bar-bubbles/parent-collapsed.json";
    await mountApp({ path, contents: scheduleJsonBarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    expect(document.body.textContent).toContain("子チャート");
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [BUBBLE],
    });
    expect(lastMcpReplyText(invoke)).toContain("見方を変えました");
    await waitFor(() => {
      expect(document.body.textContent).not.toContain("子チャート");
      expect(appChartBarBubbleElements()).toHaveLength(1);
    });
    const collapsedBarBubble = document.querySelector(
      `[data-bubble-id="${BUBBLE}"].sidebar-bubble-collapsed-marker`,
    ) as HTMLElement | null;
    expect(collapsedBarBubble).toBeDefined();
    expect(collapsedBarBubble!.textContent).toBe("+");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(2);
    expect(doc.bubbles?.map((item) => item.text).sort()).toEqual(
      ["バー吹き出し", "子チャート"].sort(),
    );
  });

  function dragChartBarBubbleBodyBy(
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

  it("chartBarChrome_childExpandKeepsDraggedOffset", async () => {
    const path = "/tmp/chart-bar-bubbles/child-expand-dragged-offset.json";
    await mountApp({ path, contents: scheduleJsonBarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    const childBefore = [...appChartBarBubbleElements()].find((el) =>
      el.textContent?.includes("子チャート"),
    ) as HTMLElement;
    const beforeDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const beforeChild = beforeDoc.bubbles?.find((item) => item.text === "子チャート");
    expect(beforeChild?.dx).toBe(4);
    expect(beforeChild?.dy).toBe(-10);
    dragChartBarBubbleBodyBy(childBefore, 40, 30, 41);
    await waitFor(async () => {
      const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const moved = doc.bubbles?.find((item) => item.text === "子チャート");
      expect(moved?.dx).toBe(44);
      expect(moved?.dy).toBe(20);
    });
    const draggedChild = await waitFor(() => {
      const el = [...appChartBarBubbleElements()].find((node) =>
        node.textContent?.includes("子チャート"),
      ) as HTMLElement | undefined;
      expect(el).toBeTruthy();
      const left = Number.parseInt(el!.style.left, 10);
      const top = Number.parseInt(el!.style.top, 10);
      expect(left).toBe(478);
      expect(top).toBe(70);
      return el as HTMLElement;
    });
    expect(Number.parseInt(draggedChild.style.left, 10)).toBe(478);
    expect(Number.parseInt(draggedChild.style.top, 10)).toBe(70);
    const parent = document.querySelector(
      `[data-bubble-id="${BUBBLE}"][data-chart-bar-bubble]`,
    ) as HTMLElement;
    fireEvent.click(parent);
    await waitFor(() =>
      expect(parent.classList.contains("selected")).toBe(true),
    );
    pressKey(document.body, {
      key: "ArrowLeft",
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() => {
      expect(document.body.textContent).not.toContain("子チャート");
      expect(appChartBarBubbleElements()).toHaveLength(1);
    });
    fireEvent.click(
      screen.getByRole("button", { name: "吹き出しを展開" }),
    );
    const childRestored = await waitFor(() => {
      const el = [...appChartBarBubbleElements()].find((node) =>
        node.textContent?.includes("子チャート"),
      ) as HTMLElement | undefined;
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    expect(Number.parseInt(childRestored.style.left, 10)).toBe(478);
    expect(Number.parseInt(childRestored.style.top, 10)).toBe(70);
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const afterChild = after.bubbles?.find((item) => item.text === "子チャート");
    expect(afterChild?.dx).toBe(44);
    expect(afterChild?.dy).toBe(20);
  }, 15000);

  it("chartBarChrome_childExpandRestoresOffset", async () => {
    const path = "/tmp/chart-bar-bubbles/child-expand-offset.json";
    await mountApp({ path, contents: scheduleJsonBarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    expect(document.body.textContent).toContain("子チャート");
    const childBefore = [...appChartBarBubbleElements()].find((el) =>
      el.textContent?.includes("子チャート"),
    ) as HTMLElement;
    expect(Number.parseFloat(childBefore.style.left)).toBe(438);
    expect(Number.parseFloat(childBefore.style.top)).toBe(40);
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    const beforeChild = before.bubbles?.find((item) => item.text === "子チャート");
    expect(beforeChild?.dx).toBe(4);
    expect(beforeChild?.dy).toBe(-10);
    const parent = document.querySelector(
      `[data-bubble-id="${BUBBLE}"][data-chart-bar-bubble]`,
    ) as HTMLElement;
    fireEvent.click(parent);
    await waitFor(() =>
      expect(parent.classList.contains("selected")).toBe(true),
    );
    pressKey(document.body, {
      key: "ArrowLeft",
      ctrlKey: true,
      altKey: true,
    });
    await waitFor(() => {
      expect(document.body.textContent).not.toContain("子チャート");
      expect(appChartBarBubbleElements()).toHaveLength(1);
    });
    fireEvent.click(
      screen.getByRole("button", { name: "吹き出しを展開" }),
    );
    const childRestored = await waitFor(() => {
      const el = [...appChartBarBubbleElements()].find((node) =>
        node.textContent?.includes("子チャート"),
      ) as HTMLElement | undefined;
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    expect(Number.parseFloat(childRestored.style.left)).toBe(438);
    expect(Number.parseFloat(childRestored.style.top)).toBe(40);
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const afterChild = after.bubbles?.find((item) => item.text === "子チャート");
    expect(afterChild?.dx).toBe(4);
    expect(afterChild?.dy).toBe(-10);
  }, 15000);

  it("chartBarChrome_hiddenWhenBubblesHidden", async () => {
    const container = renderChart([barBubble()], { bubblesHidden: true });
    expect(container.querySelector("[data-chart-bar-bubble]")).toBeNull();

    const path = "/tmp/chart-bar-bubbles/hidden-all.json";
    await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() =>
      expect(document.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(0),
    );
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("バー吹き出し");
  });

  it("chartBarChrome_boxAtLiteralPixelsWhenUiScale2", () => {
    const bubble = barBubble({
      dx: 12,
      dy: -30,
      attach: { side: "right", ratio: 0.5 },
    });
    const container = renderChart([bubble], { uiScale: 2 });
    const el = container.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(el).not.toBeNull();
    expect(Number.parseFloat(el.style.left)).toBe(244);
    expect(Number.parseFloat(el.style.top)).toBe(-44);
  });

  it("chartBarChrome_scrollXShiftsBoxLeftWithBar", () => {
    const bubble = barBubble({
      dx: 12,
      dy: -30,
      attach: { side: "right", ratio: 0.5 },
    });
    const atZero = renderChart([bubble], { scrollX: 0 });
    const el0 = atZero.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(el0.style.left)).toBe(232);

    const at80 = renderChart([bubble], { scrollX: 80 });
    const el80 = at80.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(el80.style.left)).toBe(152);
    expect(Number.parseFloat(el80.style.left)).toBe(
      Number.parseFloat(el0.style.left) - 80,
    );
  });

  it("chartBarChrome_pngIncludesBoxExcludesHandle", () => {
    const container = renderChart([barBubble()], { selected: true });
    const body = container.querySelector(".sidebar-bubble-body");
    expect(body).not.toBeNull();
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
    const handle = container.querySelector(".sidebar-bubble-retarget-handle");
    expect(handle).not.toBeNull();
    expect(shouldCaptureNodeForMcp(handle)).toBe(false);
  });

  it("chartBarChrome_pointerDownDoesNotSelectInLinkMode", () => {
    const onSelectedBubbleIdChange = vi.fn();
    const container = renderChart([barBubble()], {
      linkMode: true,
      onSelectedBubbleIdChange,
    });
    const body = container.querySelector(
      `[data-bubble-id="${BUBBLE}"] .sidebar-bubble-body`,
    ) as HTMLElement;
    expect(body).not.toBeNull();
    fireEvent.pointerDown(body, { button: 0, pointerId: 1 });
    expect(onSelectedBubbleIdChange).toHaveBeenCalledTimes(0);
  });

  it("chartBarChrome_showsRetargetHandleWhenSelected", () => {
    const unselected = renderChart([barBubble()]);
    expect(
      unselected.querySelectorAll(".sidebar-bubble-retarget-handle"),
    ).toHaveLength(0);
    cleanup();
    const container = renderChart([barBubble()], { selected: true });
    expect(
      container.querySelectorAll(".sidebar-bubble-retarget-handle"),
    ).toHaveLength(1);
    const handle = container.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(Number.parseFloat(handle.style.width)).toBe(10);
    expect(Number.parseFloat(handle.style.height)).toBe(10);
  });

  it("chartBarChrome_retargetPreview_followsPointerAtClient4", async () => {
    const path = "/tmp/chart-bar-bubbles/retarget-preview-bar.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => {
      expect(appChartBarBubbleElements()).toHaveLength(1);
    });
    const bubble = document.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.click(bubble);
    const hit = await waitFor(() => {
      const el = document.querySelector(
        ".chart-bar-bubbles-overlay .sidebar-bubble-tail-hit",
      ) as SVGElement;
      expect(el).not.toBeNull();
      return el;
    });
    fireEvent.pointerDown(hit, {
      button: 0,
      pointerId: 31,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 31,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    const preview = document.querySelector(
      ".sidebar-bubble-tail-preview",
    ) as SVGLineElement;
    expect(preview.getAttribute("x1")).toBe("4");
    expect(preview.getAttribute("y1")).toBe("4");
    expect(Number.parseFloat(bubble.style.left)).toBe(364);
    expect(Number.parseFloat(bubble.style.top)).toBe(50);
    expect(document.body.textContent).toContain("バー吹き出し");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("バー吹き出し");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("chartBarCollapsedPlus_keepsSelectionAndShowsNoTail", async () => {
    const path = "/tmp/chart-bar-bubbles/collapsed-plus-keeps-selection.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CHART_BAR_BUBBLE}"]`,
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
        `[data-bubble-id="${CHART_BAR_BUBBLE}"]`,
      );
      if (!(el instanceof HTMLButtonElement)) throw new Error("plus missing");
      return el;
    });
    expect(plus.classList.contains("selected")).toBe(true);
    expect(plus.textContent).toBe("+");
    expect(document.querySelectorAll(".sidebar-bubble-body")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0);
    const PLUS_LEFT = 352;
    const PLUS_TOP = 71;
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
        `[data-bubble-id="${CHART_BAR_BUBBLE}"] .sidebar-bubble-body`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("body missing");
      return el;
    });
    expect(opened.textContent).toBe("バー吹き出し");
    expect(
      document
        .querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`)
        ?.classList.contains("selected"),
    ).toBe(true);
    expect(document.querySelectorAll("[data-chart-bar-bubble]")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("chartBarChrome_minusCollapsesClearsExplanation", async () => {
    const path = "/tmp/chart-bar-bubbles/minus-collapse-bar.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => {
      expect(appChartBarBubbleElements()).toHaveLength(1);
    });
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "棒吹き出し畳み",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const overlay = document.querySelector(
      ".chart-bar-bubbles-overlay",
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
    expect(doc.bubbles?.[0]?.text).toBe("バー吹き出し");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  it("chartBarChrome_deleteTaskRemovesBubbleUndoRestores", async () => {
    const path = "/tmp/chart-bar-bubbles/delete-task-bar.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    expect(appChartBarBubbleElements()).toHaveLength(1);
    expect(document.body.textContent).toContain("バー吹き出し");
    fireEvent.click(screen.getByText("設計"));
    fireEvent.click(screen.getByRole("button", { name: "削除" }));
    const dialog = await screen.findByRole("dialog", { name: "タスク削除" });
    fireEvent.click(within(dialog).getByRole("button", { name: "削除" }));
    await waitFor(() => {
      expect(
        document.querySelectorAll("[data-chart-bar-bubble]"),
      ).toHaveLength(0);
    });
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(
        document.querySelectorAll("[data-chart-bar-bubble]"),
      ).toHaveLength(1);
      expect(document.body.textContent).toContain("バー吹き出し");
    });
  }, 20000);

  it("chartBarChrome_childRetargetDrag_showsFourBarCandidates", async () => {
    const path = "/tmp/chart-bar-bubbles/child-retarget-bar-candidates.json";
    await mountApp({ path, contents: scheduleJsonBarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    expect(document.body.textContent).toContain("子チャート");
    const child = document.querySelector(
      `[data-bubble-id="${CHILD}"]`,
    ) as HTMLElement;
    fireEvent.click(child);
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".chart-bar-bubbles-overlay .sidebar-bubble-retarget-handle",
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
      expect(
        document.querySelectorAll(
          ".chart-bar-bubbles-overlay [data-retarget-side]",
        ),
      ).toHaveLength(4);
    });
    const sides = document.querySelectorAll(
      ".chart-bar-bubbles-overlay [data-retarget-side]",
    );
    for (const candidate of sides) {
      if (!(candidate instanceof HTMLElement)) continue;
      expect(Number.parseFloat(candidate.style.width)).toBe(8);
      expect(Number.parseFloat(candidate.style.height)).toBe(8);
    }
    expect(document.body.textContent).toContain("子チャート");
    const during = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(during.bubbles?.find((item) => item.text === "子チャート")?.target.kind).toBe(
      "bubble",
    );
    const right = document.querySelector(
      '.chart-bar-bubbles-overlay [data-retarget-bar-id][data-retarget-side="right"]',
    ) as HTMLElement;
    expect(Number.parseFloat(right.style.left)).toBe(348);
    expect(Number.parseFloat(right.style.top)).toBe(76);
  }, 15000);

  it("chartBarChrome_retargetDragClearsWindowSelection", async () => {
    const path = "/tmp/chart-bar-bubbles/retarget-clears-selection.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => {
      expect(appChartBarBubbleElements()).toHaveLength(1);
    });
    const bubble = document.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.click(bubble);
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".chart-bar-bubbles-overlay .sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const rect = handle.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: 42,
      clientX: cx,
      clientY: cy,
    });
    await waitFor(() => {
      expect(
        document.querySelector(".chart-bar-bubbles-overlay .sidebar-bubble-retarget-candidate"),
      ).not.toBeNull();
    });
    fireEvent.pointerMove(document, {
      pointerId: 42,
      clientX: cx + 30,
      clientY: cy + 10,
      buttons: 1,
    });
    fireEvent.pointerUp(document, {
      pointerId: 42,
      clientX: cx + 30,
      clientY: cy + 10,
      button: 0,
    });
    expect(window.getSelection()?.toString()).toBe("");
    expect(window.getSelection()?.rangeCount).toBe(0);
  }, 15000);

  async function beginChartBarRetargetDrag(pointerId = 51) {
    const bubble = document.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.click(bubble);
    const handle = await waitFor(() => {
      const el = document.querySelector(
        ".chart-bar-bubbles-overlay .sidebar-bubble-retarget-handle",
      ) as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const rect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: pointerId + 1,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    });
    fireEvent.pointerMove(document, {
      pointerId: pointerId + 1,
      clientX: rect.left + 40,
      clientY: rect.top,
      buttons: 1,
    });
    return { pointerId: pointerId + 1 };
  }

  it("chartBarRetarget_showsRowCandidateAndMissKeepsExplanation", async () => {
    const path = "/tmp/chart-bar-bubbles/retarget-row-explain-bar.json";
    await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "行候補中も残る",
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-retarget-row-id]")).toHaveLength(0);
    const { pointerId } = await beginChartBarRetargetDrag(60);
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-retarget-row-id]")).toHaveLength(3);
    const row = document.querySelector(
      `[data-retarget-row-id="${TASK_A}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(row.style.left)).toBe(-4);
    expect(Number.parseFloat(row.style.top)).toBe(76);
    expect(Number.parseFloat(row.style.width)).toBe(8);
    expect(Number.parseFloat(row.style.height)).toBe(8);
    fireEvent.pointerUp(document, {
      clientX: 900,
      clientY: 4,
      buttons: 0,
      pointerId,
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.target.kind).toBe("bar");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("chartBarRetarget_dropOnRowEastMidpointCommitsRow", async () => {
    const path = "/tmp/chart-bar-bubbles/retarget-row-commit-bar.json";
    await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "付け替えで消える",
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    const beforeText = "バー吹き出し";
    const { pointerId } = await beginChartBarRetargetDrag(70);
    const row = document.querySelector(
      `[data-retarget-row-id="${TASK_A}"]`,
    ) as HTMLElement;
    const overlay = document.querySelector(
      ".chart-bar-bubbles-overlay",
    ) as HTMLElement;
    const overlayRect = overlay.getBoundingClientRect();
    const left = Number.parseFloat(row.style.left);
    const top = Number.parseFloat(row.style.top);
    const aimX = overlayRect.left + left + 4;
    const aimY = overlayRect.top + top + 4;
    fireEvent.pointerMove(document, {
      pointerId,
      clientX: aimX,
      clientY: aimY,
      buttons: 1,
    });
    fireEvent.pointerUp(document, {
      clientX: aimX,
      clientY: aimY,
      buttons: 0,
      pointerId,
    });
    await waitFor(() => {
      expect(screen.queryByText("説明を表示しています")).toBeNull();
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe(beforeText);
    expect(doc.bubbles?.[0]?.target.kind).toBe("row");
    expect(doc.bubbles?.[0]?.target.id).toBe(TASK_A);
    expect(doc.bubbles?.[0]?.attach.side).toBe("right");
    expect(doc.bubbles?.[0]?.attach.ratio).toBe(0.5);
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(undone.bubbles?.[0]?.target.kind).toBe("bar");
  }, 15000);

  it("chartBarBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput", async () => {
    const parsed = parseScheduleText(scheduleJsonFilteredBarBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = parsed.document;
    doc.bubbles![0]!.text = "寄せ本文";
    const path = "/tmp/chart-bar-bubbles/align.json";
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();

    const bubble = document.querySelector(
      "[data-chart-bar-bubble]",
    ) as HTMLElement;
    const body = bubble.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(body.textContent).toBe("寄せ本文");
    expect(getComputedStyle(body).textAlign).toBe("start");

    fireEvent.contextMenu(bubble);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "中央" }));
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

  it("TC-SET-11c: bar bubble thick border matches the tail and the default stays 1px and 1.5", async () => {
    const path = "/tmp/chart-bar-bubbles/border-width.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector("[data-chart-bar-bubble]") as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    expect(appChartBarBubbleElements()).toHaveLength(1);
    expect(bubble.textContent).toContain("バー吹き出し");
    expect(Number.parseFloat(bubble.style.left)).toBe(364);
    expect(Number.parseFloat(bubble.style.top)).toBe(50);
    expectExpandedBubbleBorderWidths(bubble, "1px");
    const tail = document.querySelector(
      ".chart-bar-bubbles-overlay .sidebar-bubble-tail",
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
    expect(appChartBarBubbleElements()).toHaveLength(1);
    expect(bubble.textContent).toContain("バー吹き出し");
    expect(Number.parseFloat(bubble.style.left)).toBe(364);
    expect(Number.parseFloat(bubble.style.top)).toBe(50);
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(
      Object.prototype.hasOwnProperty.call(doc as object, "bubbleBorderWidth"),
    ).toBe(false);
  }, 15000);

  async function expectChartBarSelectedBubbleIds(expected: string[]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_BUBBLES, {});
    const parsed = JSON.parse(lastMcpReplyText(invoke)) as {
      bubbles: Array<{ id: string }>;
    };
    expect(parsed.bubbles.map((item) => item.id)).toEqual(expected);
  }

  const CHART_BODY_XY = { clientX: 80, clientY: 80 };

  async function mountChartBarBubbleUnselected() {
    const path = "/tmp/chart-bar-bubbles/select-on-release.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartBarSelectedBubbleIds([]);
    return bubble;
  }

  it("chartBarBubble_releaseOnBodySelectsUnselected", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartBarSelectedBubbleIds([]);
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    expect(body.textContent).toBe("バー吹き出し");
  });

  it("chartBarBubble_pointerDownOnBodyDoesNotSelect", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 2 });
    await expectChartBarSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("chartBarBubble_dragAt3pxSelectsOnMove", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartBarSelectedBubbleIds([]);
    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    expect(bubble.classList.contains("selected")).toBe(true);
  });

  it("chartBarBubble_nonLeftPointerDoesNotSelect", async () => {
    const bubble = await mountChartBarBubbleUnselected();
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
    await expectChartBarSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("chartBarBubble_unselectedTailHitStrokeIsDrawnWidth", async () => {
    await mountChartBarBubbleUnselected();
    const hit = document.querySelector(
      `.chart-bar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
    );
    const drawn = document.querySelector(
      `.chart-bar-bubbles-overlay .sidebar-bubble-tail`,
    );
    if (
      hit == null ||
      drawn == null ||
      hit.tagName.toLowerCase() !== "line" ||
      drawn.tagName.toLowerCase() !== "line"
    ) {
      throw new Error("tail lines missing");
    }
    expect(hit.getAttribute("x1")).toBe(drawn.getAttribute("x1"));
    expect(hit.getAttribute("y1")).toBe(drawn.getAttribute("y1"));
    expect(hit.getAttribute("x2")).toBe(drawn.getAttribute("x2"));
    expect(hit.getAttribute("y2")).toBe(drawn.getAttribute("y2"));
    expect(hit.getAttribute("stroke-width")).toBe("1.5");
    expect(drawn.classList.contains("sidebar-bubble-tail")).toBe(true);
    expect(hit.classList.contains("sidebar-bubble-tail-hit")).toBe(true);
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
        `.chart-bar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
      ),
    ).toBe(grabbed);
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    expect(hit.getAttribute("stroke-width")).toBe("12");
  });

  it("chartBarBubble_unselectedTailReleaseSelects", async () => {
    await mountChartBarBubbleUnselected();
    const hit = document.querySelector(
      `.chart-bar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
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
    await expectChartBarSelectedBubbleIds([]);
    fireEvent.pointerUp(hit, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 7,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([BUBBLE]);
  });

  it("chartBarBubble_linkModePointerUpDoesNotSelect", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    fireEvent.click(screen.getByText("設計"));
    await openCommandPalette();
    fireEvent.change(screen.getByPlaceholderText("コマンドを検索"), {
      target: { value: "線を引く" },
    });
    fireEvent.click(screen.getByRole("option", { name: /^線を引く/ }));
    await waitFor(() =>
      expect(
        screen.getByText(/次にクリックしたタスク/),
      ).toBeInTheDocument(),
    );
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("chartBarAndSidebar_movePast3pxUnchanged", async () => {
    const path = "/tmp/chart-bar-bubbles/move-unchanged.json";
    await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();

    const barBubbleEl = await waitFor(() => {
      const el = document.querySelector(
        `.chart-bar-bubbles-overlay [data-bubble-id="${BUBBLE}"]`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("bar bubble missing");
      return el;
    });
    expect(barBubbleEl.style.left).toBe("364px");
    expect(barBubbleEl.style.top).toBe("50px");
    let doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const barInDoc = doc.bubbles?.find((item) => item.id === BUBBLE);
    expect(barInDoc?.dx).toBe(12);
    expect(barInDoc?.dy).toBe(-30);
    expect(barInDoc?.target.kind).toBe("bar");

    fireEvent.pointerDown(barBubbleEl, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 11,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([]);
    fireEvent.pointerMove(barBubbleEl, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 11,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    expect(barBubbleEl.style.left).toBe("364px");
    expect(barBubbleEl.style.top).toBe("50px");
    fireEvent.pointerUp(barBubbleEl, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 11,
      bubbles: true,
    });
    expect(barBubbleEl.style.left).toBe("364px");
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const barAfterShell = doc.bubbles?.find((item) => item.id === BUBBLE);
    expect(barAfterShell?.dx).toBe(12);
    expect(barAfterShell?.dy).toBe(-30);
    expect(barAfterShell?.target.kind).toBe("bar");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    const barBody = barBubbleEl.querySelector(".sidebar-bubble-body");
    if (!(barBody instanceof HTMLElement)) throw new Error("bar body missing");
    fireEvent.pointerDown(barBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 12,
      bubbles: true,
    });
    fireEvent.pointerMove(barBody, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 12,
      bubbles: true,
    });
    await waitFor(() => {
      expect(barBubbleEl.style.left).toBe("374px");
      expect(barBubbleEl.style.top).toBe("50px");
    });
    fireEvent.pointerUp(barBody, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 12,
      bubbles: true,
    });
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const barAfterBody = doc.bubbles?.find((item) => item.id === BUBBLE);
    expect(barAfterBody?.dx).toBe(22);
    expect(barAfterBody?.dy).toBe(-30);
    expect(barAfterBody?.target.kind).toBe("bar");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();

    const taskRow = [...document.querySelectorAll(".sidebar-row.task")].find((row) =>
      row.textContent?.includes("設計"),
    );
    if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
    fireEvent.contextMenu(taskRow);
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
    const sidebarBubbleEl = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubbles-overlay .sidebar-bubble");
      if (!(el instanceof HTMLElement)) throw new Error("sidebar bubble missing");
      return el;
    });
    const editField = within(sidebarBubbleEl).getByRole("textbox", { hidden: true });
    pressKey(editField, { key: "Enter" });
    await waitFor(() =>
      expect(sidebarBubbleEl.querySelector(".sidebar-bubble-textarea")).toBeNull(),
    );
    expect(sidebarBubbleEl.style.left).toBe("12px");
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const sidebarInDoc = doc.bubbles?.find((item) => item.text === "吹き出し");
    expect(sidebarInDoc?.dx).toBe(12);
    expect(sidebarInDoc?.dy).toBe(-40);
    expect(sidebarInDoc?.text).toBe("吹き出し");

    fireEvent.pointerDown(sidebarBubbleEl, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 13,
      bubbles: true,
    });
    fireEvent.pointerMove(sidebarBubbleEl, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 13,
      bubbles: true,
    });
    fireEvent.pointerUp(sidebarBubbleEl, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 13,
      bubbles: true,
    });
    expect(sidebarBubbleEl.style.left).toBe("12px");
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const sidebarAfterShell = doc.bubbles?.find((item) => item.text === "吹き出し");
    expect(sidebarAfterShell?.dx).toBe(12);
    expect(sidebarAfterShell?.dy).toBe(-40);

    const sidebarBody = sidebarBubbleEl.querySelector(".sidebar-bubble-body");
    if (!(sidebarBody instanceof HTMLElement)) throw new Error("sidebar body missing");
    fireEvent.pointerDown(sidebarBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 14,
      bubbles: true,
    });
    fireEvent.pointerMove(sidebarBody, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 14,
      bubbles: true,
    });
    fireEvent.pointerUp(sidebarBody, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 14,
      bubbles: true,
    });
    expect(sidebarBubbleEl.style.left).toBe("22px");
    doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const sidebarAfterBody = doc.bubbles?.find((item) => item.text === "吹き出し");
    expect(sidebarAfterBody?.dx).toBe(22);
    expect(sidebarAfterBody?.dy).toBe(-40);
    const barFinal = doc.bubbles?.find((item) => item.id === BUBBLE);
    expect(barFinal?.dx).toBe(22);
    expect(barFinal?.dy).toBe(-30);
    expect(barFinal?.target.kind).toBe("bar");
  }, 15000);

  function chartBarBubbleInOverlay(): HTMLElement {
    const overlay = document.querySelector(".chart-bar-bubbles-overlay");
    if (overlay == null) throw new Error("chart overlay missing");
    const el = overlay.querySelector(`[data-bubble-id="${BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("chart bubble missing");
    return el;
  }

  async function selectChartBarBubbleBody(bubble: HTMLElement) {
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([BUBBLE]);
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

  it("chartBarBubble_edgeAndCornerHitsAtScale1", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const inDoc = doc.bubbles?.find((item) => item.id === BUBBLE);
    expect(inDoc?.width).toBe(140);
    expect(inDoc?.dx).toBe(12);
    expect(inDoc?.dy).toBe(-30);
    const box = chartBarBubbleInOverlay();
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

  it("chartBarBubble_selectedRightEdgeDragWidensWidth", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const edge = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  }, 15000);

  it("chartBarBubble_selectedLeftEdgeDragKeepsRightEdge", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const edge = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("354px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartBarBubble_selectedTopEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const edge = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("374px");
    expect(bubble.style.top).toBe("60px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartBarBubble_selectedBottomEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const edge = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("374px");
    expect(bubble.style.top).toBe("60px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartBarBubble_selectedTopRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const corner = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartBarBubble_selectedBottomRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const corner = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartBarBubble_selectedTopLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const corner = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("354px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartBarBubble_selectedBottomLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const corner = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("354px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartBarBubble_nonLeftEdgeDragDoesNotResize", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const edge = chartBarBubbleInOverlay().querySelector(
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
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("chartBarBubble_selectedLeftEdgeDragStopsAtWidth72", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const edge = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("432px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("72px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(72);
    expect(moved?.dx).toBe(80);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartBarBubble_unselectedRightEdgeDragAt3pxMovesNotWidth", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const edge = chartBarBubbleInOverlay().querySelector(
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
    await expectChartBarSelectedBubbleIds([]);
    fireEvent.pointerMove(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartBarSelectedBubbleIds([BUBBLE]);
    fireEvent.pointerUp(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("367px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartBarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "棒の右辺で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const edge = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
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
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(bubble.style.left).toBe("364px");
      expect(bubble.style.top).toBe("50px");
      expect(bubble.style.width).toBe("140px");
    });
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    const restored = undone.bubbles?.find((item) => item.id === BUBBLE);
    expect(restored?.width).toBe(140);
    expect(restored?.dx).toBe(12);
    expect(restored?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  it("chartBarBubble_textPointerDoesNotSelect", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "移動で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    expect(getComputedStyle(text).userSelect).toBe("none");
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(selectElementText(text)).toBe("バー吹き出し");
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("バー吹き出し");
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
    expect(bubble.style.left).toBe("367px");
    expect(bubble.style.top).toBe("50px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(15);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  });

  it("chartBarBubble_edgePointerDoesNotSelect", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    await selectChartBarBubbleBody(bubble);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("バー吹き出し");
    const edge = chartBarBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("140px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("バー吹き出し");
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("150px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.width).toBe(150);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
  });

  it("chartBarBubble_tailPointerDoesNotSelect", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const tail = document.querySelector(
      `.chart-bar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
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
    expect(selectElementText(text)).toBe("バー吹き出し");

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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.text).toBe("バー吹き出し");
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);

    expect(selectElementText(text)).toBe("バー吹き出し");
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
    expect(afterLeft.bubbles?.[0]?.text).toBe("バー吹き出し");
  });

  it("chartBarBubbleEdge_absentWhenTaskFiltered", async () => {
    const path = "/tmp/chart-bar-bubbles/edge-filtered.json";
    await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    expect(
      document.querySelectorAll(
        ".chart-bar-bubbles-overlay .sidebar-bubble-edge-hit",
      ),
    ).toHaveLength(4);
    const search = screen.getByLabelText("タスク名で検索");
    fireEvent.change(search, { target: { value: "ZYX_NO_TASK_MATCHES" } });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-bar-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("バー吹き出し");
  }, 15000);

  it("chartBarBubbleEdge_absentWhenTaskRowCollapsed", async () => {
    const path = "/tmp/chart-bar-bubbles/edge-collapsed-row.json";
    await mountApp(
      { path, contents: scheduleJsonBarBubbleOnCollapsedCategoryTask() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedCategoryIds: [CAT_COLLAPSED],
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-bar-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("畳み行");
  }, 15000);

  it("chartBarBubbleEdge_absentWhileCollapsed", async () => {
    const path = "/tmp/chart-bar-bubbles/edge-parent-collapsed.json";
    await mountApp({ path, contents: scheduleJsonBarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    const parent = document.querySelector(
      `[data-bubble-id="${BUBBLE}"][data-chart-bar-bubble]`,
    ) as HTMLElement;
    const right = parent.querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    if (!(right instanceof HTMLElement)) throw new Error("right edge missing");
    expect(right.style.width).toBe("6px");
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [BUBBLE],
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-bar-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
      const marker = document.querySelector(
        `[data-bubble-id="${BUBBLE}"].sidebar-bubble-collapsed-marker`,
      );
      expect(marker?.textContent).toBe("+");
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(2);
  }, 15000);

  it("chartBarBubbleEdge_absentWhenBubblesHidden", async () => {
    const path = "/tmp/chart-bar-bubbles/edge-hidden-all.json";
    await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() =>
      expect(
        document.querySelectorAll(
          ".chart-bar-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0),
    );
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("バー吹き出し");
  }, 15000);

  it("chartBarBubbleEdge_excludedFromMcpPng", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const edge = chartBarBubbleInOverlay().querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(shouldCaptureNodeForMcp(edge)).toBe(false);
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
  }, 15000);

  async function mountChartBarBubbleUnselectedAtScale2() {
    localStorage.setItem(DISPLAY_SCALE_LS_KEY, "2");
    const path = "/tmp/chart-bar-bubbles/edge-scale2.json";
    await mountApp(
      { path, contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() =>
      expect(getComputedStyle(document.documentElement).getPropertyValue("--s")).toBe(
        "2",
      ),
    );
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    return bubble;
  }

  const BAR_CHART_TARGET = { kind: "bar" as const, id: TASK_A };

  it("chartBarBubble_escapeDuringMoveRestoresDxDyAndSelection", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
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
      expect(bubble.style.left).toBe("374px");
      expect(bubble.style.top).toBe("50px");
    });
    expect(bubble.classList.contains("selected")).toBe(true);

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    body.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);

    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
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
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(moved?.width).toBe(140);
    expect(moved?.target).toEqual(BAR_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("chartBarBubble_escapeDuringRetargetRestoresTarget", async () => {
    const bubble = await mountChartBarBubbleUnselected();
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");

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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");

    fireEvent.pointerUp(handle, {
      clientX: 50,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.target).toEqual(BAR_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("chartBarBubble_escapeDuringWidthResizeRestoresWidth", async () => {
    const bubble = await mountChartBarBubbleUnselected();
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
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.style.width).toBe("140px");

    const edge = chartBarBubbleInOverlay().querySelector(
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
      expect(bubble.style.left).toBe("364px");
      expect(bubble.style.top).toBe("50px");
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    edge.dispatchEvent(escape);
    expect(bubble.style.width).toBe("140px");
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.top).toBe("50px");
    expect(bubble.classList.contains("selected")).toBe(true);

    fireEvent.pointerUp(edge, {
      clientX: 110,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  function unselectedSidebarTaskRow(): HTMLElement {
    for (const row of document.querySelectorAll(".sidebar-row.task")) {
      if (!(row instanceof HTMLElement)) continue;
      if (!row.classList.contains("selected")) return row;
    }
    throw new Error("unselected sidebar task row missing");
  }

  function chartBarBubbleByText(text: string): HTMLElement {
    for (const node of appChartBarBubbleElements()) {
      if (node.textContent?.includes(text)) return node as HTMLElement;
    }
    throw new Error(`chart bar bubble missing: ${text}`);
  }

  it("chartBarBubble_dragBlocksOtherBubbleHoverAndPress", async () => {
    const path = "/tmp/chart-bar-bubbles/drag-blocks-other.json";
    await mountApp({ path, contents: scheduleJsonBarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartBarBubblesVisible();
    await waitFor(() => expect(appChartBarBubbleElements()).toHaveLength(2));
    const child = chartBarBubbleByText("子チャート");
    const row = unselectedSidebarTaskRow();
    const rowTaskId = row.getAttribute("data-task-id");
    if (rowTaskId == null) throw new Error("task row id missing");
    const scheduleDocument = await readCurrentScheduleDocument(mcpBridge, invoke);
    await prepareTimelineTaskBarHoverPoint(row, scheduleDocument);
    if (child.style.left !== "438px" || child.style.top !== "40px") {
      throw new Error(
        `unexpected child position left=${child.style.left} top=${child.style.top}`,
      );
    }
    const parent = chartBarBubbleByText("バー吹き出し");
    const parentBody = parent.querySelector(".sidebar-bubble-body");
    if (!(parentBody instanceof HTMLElement)) throw new Error("parent body missing");
    fireEvent.pointerDown(parentBody, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    fireEvent.pointerMove(window, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(parent.style.left).toBe("374px");
    });
    expect(child.style.left).toBe("448px");
    expect(child.style.top).toBe("40px");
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
    expect(child.style.left).toBe("448px");
    expect(child.style.top).toBe("40px");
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
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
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
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  const CHART_BAR_EDIT_TYPED = "バー吹き出し追記";
  const CHART_BAR_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b2";

  async function mountChartBarTwoBubblesForEditOther() {
    const path = "/tmp/chart-bar-bubbles/edit-other-bubble.json";
    const parsed = parseScheduleText(scheduleJsonFilteredBarBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    const first = doc.bubbles?.[0];
    if (first == null) throw new Error("first bubble missing");
    doc.bubbles = [
      ...(doc.bubbles ?? []),
      {
        id: CHART_BAR_EDIT_OTHER_ID,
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
    await ensureAppChartBarBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    if (bubble.style.left !== "364px" || bubble.style.top !== "50px" || bubble.style.width !== "140px") {
      throw new Error("first bubble layout changed when second was added");
    }
    const otherBubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${CHART_BAR_EDIT_OTHER_ID}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("other bubble missing");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartBarSelectedBubbleIds([]);
    return { bubble, otherBubble };
  }

  function chartBarDesignTaskRow(): HTMLElement {
    const row = [...document.querySelectorAll(".sidebar-row.task")].find((el) =>
      el.textContent?.includes("設計"),
    );
    if (!(row instanceof HTMLElement)) throw new Error("design row missing");
    return row;
  }

  async function assertChartBarEditUndoRestoresOriginal() {
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "バー吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }

  it("chartBarBubble_editEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(edge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editTailPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
      const tail = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editOutsidePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(today.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editHidesHandleAndDoesNotMoveFocus", async () => {
    cleanup();
    localStorage.clear();
    const bubble = await mountChartBarBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
    expect(document.querySelectorAll(".sidebar-bubble-retarget-handle")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
    expect(
      document.querySelector(`.sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`),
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
        `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("364px");
    expect(shell.style.top).toBe("50px");
    expect(shell.style.width).toBe("140px");
    const active = document.activeElement;
    expect(active?.classList.contains("search-input")).toBe(false);
    if (active instanceof Element) {
      expect(active.closest(".sidebar-row")).toBeNull();
      expect(active.closest(".sidebar-bubble")).toBeNull();
    }
    await assertChartBarEditUndoRestoresOriginal();
  });

  it("chartBarBubble_editOtherBubblePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartBarTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_BAR_EDIT_OTHER_ID}"]`,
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
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editOtherRowPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const designRow = chartBarDesignTaskRow();
      expect(designRow.classList.contains("selected")).toBe(false);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editOtherBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const designRow = chartBarDesignTaskRow();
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
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editEdgeDragDoesNotMove", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editEdgeContextMenuDoesNotOpen", async () => {
    cleanup();
    localStorage.clear();
    const bubble = await mountChartBarBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
        `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("shell missing");
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("364px");
    expect(shell.style.top).toBe("50px");
    expect(shell.style.width).toBe("140px");
    expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
      true,
    );
    await assertChartBarEditUndoRestoresOriginal();
  });

  it("chartBarBubble_editOutsidePressUnchangedTextLeavesUndoDisabled", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("バー吹き出し");
      expect(shell.classList.contains("selected")).toBe(true);
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
    }
  });

  it("chartBarBubble_editTextareaPressKeepsEditing", async () => {
    const bubble = await mountChartBarBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
      `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
    );
    if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
    expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
    expect(textarea.value).toBe(CHART_BAR_EDIT_TYPED);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("364px");
    expect(shell.style.top).toBe("50px");
    expect(shell.style.width).toBe("140px");
  });

  it("chartBarBubble_editTopEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(topEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editOutsidePressOnBlankTextRestoresOriginal", async () => {
    for (const button of [0, 2] as const) {
      for (const blankValue of ["   ", ""] as const) {
        cleanup();
        localStorage.clear();
        const bubble = await mountChartBarBubbleUnselected();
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
            `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("shell missing");
          return el;
        });
        expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
        expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("バー吹き出し");
        expect(shell.classList.contains("selected")).toBe(true);
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(shell.style.left).toBe("364px");
        expect(shell.style.top).toBe("50px");
        expect(shell.style.width).toBe("140px");
      }
    }
  });

  it("chartBarBubble_editCornerPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(corner.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editBottomEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(bottomEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editShellPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartBarBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
      const shellTarget = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_editOtherBubbleTextPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartBarTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_BAR_EDIT_TYPED } });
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
          `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
        );
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_BAR_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_BAR_EDIT_OTHER_ID}"]`,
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
      expect(shell.style.left).toBe("364px");
      expect(shell.style.top).toBe("50px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartBarEditUndoRestoresOriginal();
    }
  });

  it("chartBarBubble_edgeHitIs12pxAtScale2", async () => {
    await mountChartBarBubbleUnselectedAtScale2();
    const right = chartBarBubbleInOverlay().querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const corner = chartBarBubbleInOverlay().querySelector(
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
});