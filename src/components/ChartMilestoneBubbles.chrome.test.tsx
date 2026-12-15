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
import { ChartMilestoneBubbles } from "./ChartMilestoneBubbles";
import { visibleRowRetargetCandidates } from "../model/bubbleLayout";
import { shouldCaptureNodeForMcp } from "../model/captureMainForMcp";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import { buildChartBubbleRetargetContext } from "../model/chartBubbleRetarget";
import { categoryCollapseKey, computeVisibleRows } from "../model/rows";
import { layoutMilestoneBand } from "../model/milestones";
import {
  MCP_TOOL_EXPLAIN_OVERLAY,
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SET_VIEW,
} from "../model/mcpToolNames";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  ScheduleDocument,
  SpeechBubble,
} from "../model/types";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  installMatchMedia,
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
  CHART_MS_BUBBLE,
  CHART_MS_CAT,
  CHART_MS_CHILD,
  CHART_MS_GROUP,
  CHART_MS_ID,
  CHART_MS_TASK,
  lastMcpReplyText,
  msBubble,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonMilestoneBubble,
  scheduleJsonMilestoneBubbleChain,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartMilestoneBubblesAppHarness";
import { seedRegressionCatalogs } from "../test/scheduleFileFlowTestEnv";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";

const MS_GROUP = CHART_MS_GROUP;
const MS_ID = CHART_MS_ID;
const BUBBLE = CHART_MS_BUBBLE;
const CHILD = CHART_MS_CHILD;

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

const milestones: Milestone[] = [
  {
    id: MS_ID,
    name: "リリース",
    date: "2026-04-01",
    confidence: "committed",
    groupId: MS_GROUP,
  },
];

const milestoneGroups: MilestoneGroup[] = [{ id: MS_GROUP, name: "帯" }];

function bandLayoutFor(mstones: Milestone[] = milestones) {
  return layoutMilestoneBand(
    milestoneGroups,
    mstones,
    new Set([MS_GROUP]),
    22,
    11,
    11,
    26,
    "screen",
  );
}

function dateToX(d: Date) {
  const day = Math.floor(
    (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
      Date.UTC(2026, 3, 1)) /
      86_400_000,
  );
  return day * 22;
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
  await waitFor(
    () => expect(appMilestoneBubbleElements().length).toBeGreaterThan(0),
    { timeout: 8000 },
  );
}

function renderMilestoneChart(
  bubbles: SpeechBubble[],
  options: {
    milestones?: Milestone[];
    scrollX?: number;
    uiScale?: number;
    bubblesHidden?: boolean;
    collapsedBubbleIds?: Set<string>;
    bandHeight?: number;
    selected?: boolean;
    onCommitSpeechBubbleRetarget?: (
      bubbleId: string,
      target: SpeechBubble["target"],
      attach: SpeechBubble["attach"],
      dx: number,
      dy: number,
    ) => void;
  } = {},
) {
  const mstones = options.milestones ?? milestones;
  const bandLayout = bandLayoutFor(mstones);
  const scale = options.uiScale ?? 1;
  const parsed = parseScheduleText(scheduleJsonMilestoneBubble());
  const categories = parsed.ok ? parsed.document.categories ?? [] : [];
  const visibleRows = computeVisibleRows(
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
    new Set(),
    "2026-04-01",
    null,
  );
  const rowRetargetCandidates = visibleRowRetargetCandidates({
    rows: visibleRows,
    scrollY: 0,
    viewportHeight: 400,
    rowHeight: 24,
    hiddenIndexes: [],
    stickyDraws: [],
    sidebarWidth: 200,
    scale: scale,
  });
  const chartRetargetContext = buildChartBubbleRetargetContext({
    bubbles,
    rows: visibleRows,
    scrollX: options.scrollX ?? 0,
    scrollY: 0,
    viewportWidth: 800,
    viewportHeight: 400,
    rowHeight: 24,
    barHeight: 14,
    hiddenIndexes: [],
    stickyDraws: [],
    scale,
    liveAnchors: new Map(),
    linkPolylines: [],
    milestones: mstones,
    bandLayout,
    bandVisible: true,
    pxPerDay: 22,
    dateToX,
    diamondSize: 11 * scale,
    collapsedBubbleIds: options.collapsedBubbleIds ?? new Set(),
    bubblesHidden: options.bubblesHidden ?? false,
  });
  return render(
    <ChartMilestoneBubbles
      bubbles={bubbles}
      bandLayout={bandLayout}
      milestones={mstones}
      bandHeight={options.bandHeight ?? bandLayout.totalHeight}
      scrollX={options.scrollX ?? 0}
      viewportWidth={800}
      uiScale={scale}
      pxPerDay={22}
      dateToX={dateToX}
      diamondSize={11 * scale}
      selectedBubbleId={options.selected ? bubbles[0]?.id ?? null : null}
      onSelectedBubbleIdChange={() => {}}
      onBubbleContextMenu={() => {}}
      collapsedBubbleIds={options.collapsedBubbleIds}
      bubblesHidden={options.bubblesHidden}
      chartRetargetContext={chartRetargetContext}
      canEditDocument={options.selected === true}
      speechBubbleEditingId={null}
      onCommitSpeechBubbleRetarget={options.onCommitSpeechBubbleRetarget ?? (() => undefined)}
      rowRetargetCandidates={rowRetargetCandidates}
    />,
  ).container;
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

describe("ChartMilestoneBubbles chrome", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    seedRegressionCatalogs(readRegressionText);
    installChartMilestoneChromePrereqs();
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

  it("chartMilestoneChrome_hiddenWhenMilestoneDisplayOff", async () => {
    const hidden = renderMilestoneChart([msBubble()], { milestones: [] });
    expect(hidden.querySelectorAll("[data-chart-milestone-bubble]")).toHaveLength(0);

    const path = "/tmp/chart-ms-bubbles/hidden-ms.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await ensureAppChartMilestoneBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      hiddenMilestoneIds: [MS_ID],
    });
    await waitFor(() => expect(appMilestoneBubbleElements()).toHaveLength(0));
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
  });

  it("chartMilestoneChrome_staysWhenTaskRowCollapsed", async () => {
    const categories: Category[] = [
      {
        id: CHART_MS_CAT,
        name: "畳む",
        groups: [
          {
            id: "d2000001-0000-4000-8000-000000000001",
            name: "G",
            tasks: [
              {
                id: CHART_MS_TASK,
                name: "設計",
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
    const collapsed = computeVisibleRows(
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
      new Set([categoryCollapseKey(CHART_MS_CAT)]),
      "2026-04-01",
      null,
    );
    expect(
      collapsed.some((row) => row.type === "task" && row.task.id === CHART_MS_TASK),
    ).toBe(false);
    const container = renderMilestoneChart([msBubble()]);
    expect(container.querySelectorAll("[data-chart-milestone-bubble]")).toHaveLength(1);

    const path = "/tmp/chart-ms-bubbles/collapse-row.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    expect(appMilestoneBubbleElements()).toHaveLength(1);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedCategoryIds: [CHART_MS_CAT],
    });
    await waitFor(() => {
      expect(document.querySelector(`[data-task-id="${CHART_MS_TASK}"]`)).toBeNull();
      expect(appMilestoneBubbleElements()).toHaveLength(1);
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
  });

  it("chartMilestoneChrome_childHiddenWhenParentCollapsed", async () => {
    const child: SpeechBubble = {
      id: CHILD,
      target: { kind: "bubble", id: BUBBLE },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -10,
      width: 100,
      text: "子マイルストン",
    };
    const isolated = renderMilestoneChart([msBubble(), child], {
      collapsedBubbleIds: new Set([BUBBLE]),
    });
    expect(isolated.querySelectorAll("[data-chart-milestone-bubble]")).toHaveLength(1);
    expect(isolated.textContent).not.toContain("子マイルストン");
    cleanup();

    const path = "/tmp/chart-ms-bubbles/parent-collapsed.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    await waitFor(() => expect(appMilestoneBubbleElements().length).toBe(2));
    expect(document.body.textContent).toContain("子マイルストン");
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [BUBBLE],
    });
    expect(lastMcpReplyText(invoke)).toContain("見方を変えました");
    await waitFor(() => {
      expect(document.body.textContent).not.toContain("子マイルストン");
      expect(appMilestoneBubbleElements()).toHaveLength(1);
    });
    const collapsedMsBubble = document.querySelector(
      `[data-bubble-id="${BUBBLE}"].sidebar-bubble-collapsed-marker`,
    ) as HTMLElement | null;
    expect(collapsedMsBubble).toBeDefined();
    expect(collapsedMsBubble!.textContent).toBe("+");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(2);
    expect(doc.bubbles?.map((item) => item.text).sort()).toEqual(
      ["マイルストン吹き出し", "子マイルストン"].sort(),
    );
  });

  it("chartMilestoneChrome_hiddenWhenBubblesHidden", async () => {
    const container = renderMilestoneChart([msBubble()], { bubblesHidden: true });
    expect(container.querySelector("[data-chart-milestone-bubble]")).toBeNull();

    const path = "/tmp/chart-ms-bubbles/hidden-all.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await ensureAppChartMilestoneBubblesVisible();
    expect(appMilestoneBubbleElements()).toHaveLength(1);
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() =>
      expect(document.querySelectorAll("[data-chart-milestone-bubble]")).toHaveLength(0),
    );
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
  });

  it("chartMilestoneChrome_scrollXShiftsBoxLeftWithDiamond", async () => {
    const path = "/tmp/chart-ms-bubbles/scroll-x.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await ensureAppChartMilestoneBubblesVisible();
    await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement;
      expect(Number.parseFloat(el.style.left)).toBe(149.5);
    });
    const el0 = document.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    const left0 = Number.parseFloat(el0.style.left);

    const scrollDelta = 8;
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: scrollDelta });
    await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement;
      expect(Number.parseFloat(el.style.left)).toBe(133.5);
    });
    const elScrolled = document.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(elScrolled.style.left)).toBe(left0 - scrollDelta * 2);
  });

  it("chartMilestoneChrome_boxAtLiteralPixelsWhenUiScale2", () => {
    const bubble = msBubble({
      dx: 12,
      dy: -30,
      attach: { side: "right", ratio: 0.5 },
    });
    const container = renderMilestoneChart([bubble], { uiScale: 2 });
    const el = container.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    expect(el).not.toBeNull();
    expect(Number.parseFloat(el.style.left)).toBe(35);
    expect(Number.parseFloat(el.style.top)).toBe(-47);
  });

  it("chartMilestoneChrome_pngIncludesBoxExcludesHandle", () => {
    const container = renderMilestoneChart([msBubble()], { selected: true });
    const body = container.querySelector(".sidebar-bubble-body");
    expect(body).not.toBeNull();
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
    const handle = container.querySelector(".sidebar-bubble-retarget-handle");
    expect(handle).not.toBeNull();
    expect(shouldCaptureNodeForMcp(handle)).toBe(false);
  });

  it("chartMilestoneRetarget_rowCandidateAddsBodyOffset", () => {
    const bandOverlayRect = new DOMRect(0, 100, 800, 48);
    const bodyOverlayRect = new DOMRect(0, 180, 800, 400);
    const onCommit = vi.fn();
    const container = renderMilestoneChart([msBubble()], {
      selected: true,
      onCommitSpeechBubbleRetarget: onCommit,
    });
    const bandOverlay = container.querySelector(
      ".chart-milestone-bubbles-overlay",
    ) as HTMLElement;
    vi.spyOn(bandOverlay, "getBoundingClientRect").mockReturnValue(
      bandOverlayRect,
    );
    const bodyStub = document.createElement("div");
    bodyStub.className = "chart-bar-bubbles-overlay";
    document.body.appendChild(bodyStub);
    vi.spyOn(bodyStub, "getBoundingClientRect").mockReturnValue(bodyOverlayRect);
    const bubble = container.querySelector(
      `[data-bubble-id="${BUBBLE}"]`,
    ) as HTMLElement;
    fireEvent.click(bubble);
    const handle = container.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    const handleRect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      button: 0,
      pointerId: 12,
      clientX: handleRect.left + handleRect.width / 2,
      clientY: handleRect.top + handleRect.height / 2,
    });
    fireEvent.pointerMove(document, {
      pointerId: 12,
      clientX: handleRect.left + 20,
      clientY: handleRect.top,
      buttons: 1,
    });
    const row = container.querySelector(
      `[data-retarget-row-id="${CHART_MS_TASK}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(row.style.top)).toBe(152);
    expect(Number.parseFloat(row.style.width)).toBe(8);
    expect(Number.parseFloat(row.style.height)).toBe(8);
    const left = Number.parseFloat(row.style.left);
    const top = Number.parseFloat(row.style.top);
    const aimX = bandOverlayRect.left + left + 4;
    const aimY = bandOverlayRect.top + top + 4;
    fireEvent.pointerMove(document, {
      pointerId: 12,
      clientX: aimX,
      clientY: aimY,
      buttons: 1,
    });
    fireEvent.pointerUp(document, {
      clientX: aimX,
      clientY: aimY,
      buttons: 0,
      pointerId: 12,
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
    const [, target, attach] = onCommit.mock.calls[0] as [
      string,
      SpeechBubble["target"],
      SpeechBubble["attach"],
    ];
    expect(target.kind).toBe("row");
    expect(attach.side).toBe("right");
    expect(attach.ratio).toBe(0.5);
    bodyStub.remove();
  });
  it("chartMilestoneCollapsedPlus_keepsSelectionAndShowsNoTail", async () => {
    const path = "/tmp/chart-ms-bubbles/collapsed-plus-keeps-selection.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${CHART_MS_BUBBLE}"]`,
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
        `[data-bubble-id="${CHART_MS_BUBBLE}"]`,
      );
      if (!(el instanceof HTMLButtonElement)) throw new Error("plus missing");
      return el;
    });
    expect(plus.classList.contains("selected")).toBe(true);
    expect(plus.textContent).toBe("+");
    expect(document.querySelectorAll(".sidebar-bubble-body")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail")).toHaveLength(0);
    expect(document.querySelectorAll(".sidebar-bubble-tail-hit")).toHaveLength(0);
    const PLUS_LEFT = 137.5;
    const PLUS_TOP = 4;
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
        `[data-bubble-id="${CHART_MS_BUBBLE}"] .sidebar-bubble-body`,
      );
      if (!(el instanceof HTMLElement)) throw new Error("body missing");
      return el;
    });
    expect(opened.textContent).toBe("マイルストン吹き出し");
    expect(
      document
        .querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`)
        ?.classList.contains("selected"),
    ).toBe(true);
    expect(
      document.querySelectorAll("[data-chart-milestone-bubble]"),
    ).toHaveLength(1);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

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
    const overlay = document.querySelector(
      ".chart-milestone-bubbles-overlay",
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
    expect(doc.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  it("chartMilestoneChrome_showsRetargetHandleWhenSelected", () => {
    const unselected = renderMilestoneChart([msBubble()]);
    expect(
      unselected.querySelectorAll(".sidebar-bubble-retarget-handle"),
    ).toHaveLength(0);
    cleanup();
    const container = renderMilestoneChart([msBubble()], { selected: true });
    expect(
      container.querySelectorAll(".sidebar-bubble-retarget-handle"),
    ).toHaveLength(1);
    const handle = container.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(Number.parseFloat(handle.style.width)).toBe(10);
    expect(Number.parseFloat(handle.style.height)).toBe(10);
  });

  it("chartMilestoneBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput", async () => {
    const parsed = parseScheduleText(scheduleJsonMilestoneBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = parsed.document;
    doc.bubbles![0]!.text = "寄せ本文";
    const path = "/tmp/chart-milestone-bubbles/align.json";
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    await waitFor(() => expect(appMilestoneBubbleElements()).toHaveLength(1));

    const bubble = document.querySelector(
      "[data-chart-milestone-bubble]",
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

it("TC-SET-11d: milestone bubble thick border matches the tail and the default stays 1px and 1.5", async () => {
    const path = "/tmp/chart-ms-bubbles/border-width.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await ensureAppChartMilestoneBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement;
      expect(Number.parseFloat(el.style.left)).toBe(149.5);
      return el;
    });
    expect(appMilestoneBubbleElements()).toHaveLength(1);
    expect(bubble.textContent).toContain("マイルストン吹き出し");
    expect(Number.parseFloat(bubble.style.left)).toBe(149.5);
    expect(Number.parseFloat(bubble.style.top)).toBe(-17);
    expectExpandedBubbleBorderWidths(bubble, "1px");
    const tail = document.querySelector(
      ".chart-milestone-bubbles-overlay .sidebar-bubble-tail",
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
    expect(appMilestoneBubbleElements()).toHaveLength(1);
    expect(bubble.textContent).toContain("マイルストン吹き出し");
    expect(Number.parseFloat(bubble.style.left)).toBe(149.5);
    expect(Number.parseFloat(bubble.style.top)).toBe(-17);
  }, 15000);

  async function expectChartMilestoneSelectedBubbleIds(expected: string[]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_BUBBLES, {});
    const parsed = JSON.parse(lastMcpReplyText(invoke)) as {
      bubbles: Array<{ id: string }>;
    };
    expect(parsed.bubbles.map((item) => item.id)).toEqual(expected);
  }

  const CHART_BODY_XY = { clientX: 80, clientY: 80 };

  async function mountChartMilestoneBubbleUnselected() {
    const path = "/tmp/chart-milestone-bubbles/select-on-release.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartMilestoneSelectedBubbleIds([]);
    return bubble;
  }

  function chartMilestoneBubbleInOverlay(): HTMLElement {
    const overlay = document.querySelector(".chart-milestone-bubbles-overlay");
    if (overlay == null) throw new Error("milestone overlay missing");
    const el = overlay.querySelector(`[data-bubble-id="${BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("milestone bubble missing");
    return el;
  }

  async function selectChartMilestoneBubbleBody(bubble: HTMLElement) {
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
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

  it("chartMilestoneBubble_releaseOnBodySelectsUnselected", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartMilestoneSelectedBubbleIds([]);
    fireEvent.pointerUp(body, {
      ...CHART_BODY_XY,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    expect(body.textContent).toBe("マイルストン吹き出し");
  });

  it("chartMilestoneBubble_pointerDownOnBodyDoesNotSelect", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 2 });
    await expectChartMilestoneSelectedBubbleIds([]);
    expect(bubble.classList.contains("selected")).toBe(false);
  });

  it("chartMilestoneBubble_dragAt3pxSelectsOnMove", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 1 });
    await expectChartMilestoneSelectedBubbleIds([]);
    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
  });

  it("chartMilestoneBubble_bodyDragAt3pxMovesBox", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("152.5px");
      expect(bubble.style.top).toBe("-17px");
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);

    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("152.5px");
      expect(bubble.style.top).toBe("-17px");
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles).toHaveLength(1);
    expect(after.bubbles?.[0]?.dx).toBe(15);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  });

  it("chartMilestoneBubble_bodyDragAt2pxDoesNotMove", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");

    fireEvent.pointerUp(body, {
      clientX: 82,
      clientY: 80,
      button: 0,
      pointerId: 1,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartMilestoneBubble_textDragPast3pxMovesBox", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(text, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerMove(text, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("159.5px");
      expect(bubble.style.top).toBe("-17px");
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);

    fireEvent.pointerUp(text, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 3,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("159.5px");
    expect(bubble.style.top).toBe("-17px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles).toHaveLength(1);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  });

  it("chartMilestoneBubble_shellDragPast3pxDoesNotMoveBox", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);
    expect(before.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();

    fireEvent.pointerDown(bubble, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerMove(bubble, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");

    fireEvent.pointerUp(bubble, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 5,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartMilestoneBubble_nonLeftDragDoesNotMove", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 2,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  it("chartMilestoneBubble_bodyDragCommitClearsExplanationAndUndoRestores", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "移動で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const before = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(before.bubbles?.[0]?.dx).toBe(12);
    expect(before.bubbles?.[0]?.dy).toBe(-30);

    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([]);

    fireEvent.pointerMove(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    await waitFor(() => {
      expect(bubble.style.left).toBe("159.5px");
      expect(bubble.style.top).toBe("-17px");
    });
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);

    fireEvent.pointerUp(body, {
      clientX: 90,
      clientY: 80,
      button: 0,
      pointerId: 4,
      bubbles: true,
    });
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.dx).toBe(22);
    expect(after.bubbles?.[0]?.dy).toBe(-30);
    expect(after.bubbles?.[0]?.target).toEqual({
      kind: "milestone",
      id: CHART_MS_ID,
    });

    fireEvent.click(screen.getByRole("button", { name: "取り消し" }));
    await waitFor(() => {
      expect(bubble.style.left).toBe("149.5px");
      expect(bubble.style.top).toBe("-17px");
    });
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(undone.bubbles?.[0]?.dx).toBe(12);
    expect(undone.bubbles?.[0]?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  });

  it("chartMilestoneBubble_nonLeftPointerDoesNotSelect", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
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
    await expectChartMilestoneSelectedBubbleIds([]);
  });

  it("chartMilestoneBubble_unselectedTailHitStrokeIsDrawnWidth", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    expect(bubble.style.left).toBe("149.5px");
    const hit = document.querySelector(
      `.chart-milestone-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
    );
    const drawn = document.querySelector(
      `.chart-milestone-bubbles-overlay .sidebar-bubble-tail`,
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
        `.chart-milestone-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
      ),
    ).toBe(grabbed);
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    expect(hit.getAttribute("stroke-width")).toBe("12");
  });

  it("chartMilestoneBubble_unselectedTailReleaseSelects", async () => {
    await mountChartMilestoneBubbleUnselected();
    const hit = document.querySelector(
      `.chart-milestone-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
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
    await expectChartMilestoneSelectedBubbleIds([]);
    fireEvent.pointerUp(hit, {
      clientX: 40,
      clientY: 40,
      button: 0,
      pointerId: 7,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
  });

  it("chartMilestoneUnselectedTail_staysWhenTaskRowCollapsed", async () => {
    const path = "/tmp/chart-ms-bubbles/unselected-tail-collapsed-row.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedCategoryIds: [CHART_MS_CAT],
    });
    await waitFor(() => {
      expect(appMilestoneBubbleElements()).toHaveLength(1);
    });
    const hit = document.querySelector(
      `.chart-milestone-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
    );
    expect(hit).not.toBeNull();
    expect(hit?.getAttribute("stroke-width")).toBe("1.5");
  });

  it("chartMilestoneBubble_edgeAndCornerHitsAtScale1", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const inDoc = doc.bubbles?.find((item) => item.id === BUBBLE);
    expect(inDoc?.width).toBe(140);
    expect(inDoc?.dx).toBe(12);
    expect(inDoc?.dy).toBe(-30);
    const box = chartMilestoneBubbleInOverlay();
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
  }, 15000);

  it("chartMilestoneBubble_selectedRightEdgeDragWidensWidth", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeEnabled();
  }, 15000);

  it("chartMilestoneBubble_selectedLeftEdgeDragKeepsRightEdge", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("139.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartMilestoneBubble_selectedTopEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("159.5px");
    expect(bubble.style.top).toBe("-7px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartMilestoneBubble_selectedBottomEdgeDragMovesLikeBody", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("159.5px");
    expect(bubble.style.top).toBe("-7px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(22);
    expect(moved?.dy).toBe(-20);
  }, 15000);

  it("chartMilestoneBubble_selectedTopRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const corner = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartMilestoneBubble_selectedBottomRightCornerIgnoresVertical", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const corner = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartMilestoneBubble_selectedTopLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const corner = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("139.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartMilestoneBubble_selectedBottomLeftCornerIgnoresVertical", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const corner = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("139.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(2);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartMilestoneBubble_nonLeftEdgeDragDoesNotResize", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  it("chartMilestoneBubble_selectedLeftEdgeDragStopsAtWidth72", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("217.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("72px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(72);
    expect(moved?.dx).toBe(80);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartMilestoneBubble_unselectedRightEdgeDragAt3pxMovesNotWidth", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    await expectChartMilestoneSelectedBubbleIds([]);
    fireEvent.pointerMove(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    await expectChartMilestoneSelectedBubbleIds([BUBBLE]);
    fireEvent.pointerUp(edge, {
      clientX: 103,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("152.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("chartMilestoneBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "菱形の右辺で消える",
    });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    });
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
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
      expect(bubble.style.left).toBe("149.5px");
      expect(bubble.style.top).toBe("-17px");
      expect(bubble.style.width).toBe("140px");
    });
    const undone = await readCurrentScheduleDocument(mcpBridge, invoke);
    const restored = undone.bubbles?.find((item) => item.id === BUBBLE);
    expect(restored?.width).toBe(140);
    expect(restored?.dx).toBe(12);
    expect(restored?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 15000);

  it("chartMilestoneBubble_textPointerDoesNotSelect", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(selectElementText(text)).toBe("マイルストン吹き出し");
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("マイルストン吹き出し");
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
    expect(bubble.style.left).toBe("152.5px");
    expect(bubble.style.top).toBe("-17px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(15);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  });

  it("chartMilestoneBubble_edgePointerDoesNotSelect", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    await selectChartMilestoneBubbleBody(bubble);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("text missing");
    expect(selectElementText(text)).toBe("マイルストン吹き出し");
    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("140px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);

    expect(selectElementText(text)).toBe("マイルストン吹き出し");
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("150px");
    const afterLeft = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterLeft.bubbles?.[0]?.width).toBe(150);
    expect(afterLeft.bubbles?.[0]?.dx).toBe(12);
    expect(afterLeft.bubbles?.[0]?.dy).toBe(-30);
  });

  it("chartMilestoneBubble_tailPointerDoesNotSelect", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const tail = document.querySelector(
      `.chart-milestone-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${BUBBLE}"]`,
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
    expect(selectElementText(text)).toBe("マイルストン吹き出し");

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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    const afterRight = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(afterRight.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
    expect(afterRight.bubbles?.[0]?.dx).toBe(12);
    expect(afterRight.bubbles?.[0]?.dy).toBe(-30);
    expect(afterRight.bubbles?.[0]?.width).toBe(140);

    expect(selectElementText(text)).toBe("マイルストン吹き出し");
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
    expect(afterLeft.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
  });

  it("chartMilestoneBubbleEdge_staysWhenTaskRowCollapsed", async () => {
    const path = "/tmp/chart-ms-bubbles/edge-collapse-row.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedCategoryIds: [CHART_MS_CAT],
    });
    await waitFor(() => {
      expect(document.querySelector(`[data-task-id="${CHART_MS_TASK}"]`)).toBeNull();
      const edges = document.querySelectorAll(
        ".chart-milestone-bubbles-overlay .sidebar-bubble-edge-hit",
      );
      expect(edges.length).toBeGreaterThanOrEqual(1);
      const right = document.querySelector(
        '.chart-milestone-bubbles-overlay .sidebar-bubble-edge-hit[data-bubble-edge="right"]',
      );
      if (!(right instanceof HTMLElement)) throw new Error("right edge missing");
      expect(right.style.width).toBe("6px");
    });
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
  }, 15000);

  it("chartMilestoneBubbleEdge_absentWhileCollapsed", async () => {
    const path = "/tmp/chart-ms-bubbles/edge-parent-collapsed.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
      collapsedBubbleIds: [BUBBLE],
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          ".chart-milestone-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0);
      const marker = document.querySelector(
        `[data-bubble-id="${BUBBLE}"].sidebar-bubble-collapsed-marker`,
      );
      expect(marker?.textContent).toBe("+");
    });
  }, 15000);

  it("chartMilestoneBubbleEdge_absentWhenBubblesHidden", async () => {
    const path = "/tmp/chart-ms-bubbles/edge-hidden.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await ensureAppChartMilestoneBubblesVisible();
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { bubblesHidden: true });
    await waitFor(() =>
      expect(
        document.querySelectorAll(
          ".chart-milestone-bubbles-overlay .sidebar-bubble-edge-hit",
        ),
      ).toHaveLength(0),
    );
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles).toHaveLength(1);
    expect(doc.bubbles?.[0]?.text).toBe("マイルストン吹き出し");
  }, 15000);

  it("chartMilestoneBubbleEdge_excludedFromMcpPng", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const edge = chartMilestoneBubbleInOverlay().querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(shouldCaptureNodeForMcp(edge)).toBe(false);
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
  }, 15000);

  it("chartMilestoneBubble_edgeHitIs12pxAtScale2", async () => {
    localStorage.setItem(DISPLAY_SCALE_LS_KEY, "2");
    const path = "/tmp/chart-ms-bubbles/edge-scale2.json";
    await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureAppChartMilestoneBubblesVisible();
    await waitFor(() =>
      expect(getComputedStyle(document.documentElement).getPropertyValue("--s")).toBe(
        "2",
      ),
    );
    const right = chartMilestoneBubbleInOverlay().querySelector(
      '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
    );
    const corner = chartMilestoneBubbleInOverlay().querySelector(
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

  const MS_CHART_TARGET = { kind: "milestone" as const, id: MS_ID };

  it("chartMilestoneBubble_escapeDuringMoveRestoresDxDyAndSelection", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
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
      expect(bubble.style.left).toBe("159.5px");
      expect(bubble.style.top).toBe("-17px");
    });
    expect(bubble.classList.contains("selected")).toBe(true);

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    body.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);

    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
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
    expect(moved?.target).toEqual(MS_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("chartMilestoneBubble_escapeDuringRetargetRestoresTarget", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");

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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");

    fireEvent.pointerUp(handle, {
      clientX: 50,
      clientY: 40,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === BUBBLE);
    expect(moved?.target).toEqual(MS_CHART_TARGET);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  it("chartMilestoneBubble_escapeDuringWidthResizeRestoresWidth", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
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
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(bubble.style.width).toBe("140px");

    const edge = chartMilestoneBubbleInOverlay().querySelector(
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
      expect(bubble.style.left).toBe("149.5px");
      expect(bubble.style.top).toBe("-17px");
    });

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    edge.dispatchEvent(escape);
    expect(bubble.style.width).toBe("140px");
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.top).toBe("-17px");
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

  it("chartMilestoneBubble_dragBlocksRowHoverAndPress", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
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
      expect(bubble.style.left).toBe("159.5px");
      expect(bubble.style.top).toBe("-17px");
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
    expect(bubble.style.left).toBe("159.5px");
    expect(bubble.style.top).toBe("-17px");
    expect(
      screen.queryAllByText("スケジュールの JSON は、1つだけドロップしてください。"),
    ).toHaveLength(0);
  }, 15000);

  const CHART_MS_EDIT_TYPED = "マイルストン吹き出し追記";
  const CHART_MS_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b3";

  async function mountChartMilestoneTwoBubblesForEditOther() {
    const path = "/tmp/chart-milestone-bubbles/edit-other-bubble.json";
    const parsed = parseScheduleText(scheduleJsonMilestoneBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    const first = doc.bubbles?.[0];
    if (first == null) throw new Error("first bubble missing");
    doc.bubbles = [
      ...(doc.bubbles ?? []),
      {
        id: CHART_MS_EDIT_OTHER_ID,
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
    await ensureAppChartMilestoneBubblesVisible();
    const bubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("bubble missing");
      return el;
    });
    if (
      bubble.style.left !== "149.5px" ||
      bubble.style.top !== "-17px" ||
      bubble.style.width !== "140px"
    ) {
      throw new Error("first bubble layout changed when second was added");
    }
    const otherBubble = await waitFor(() => {
      const el = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${CHART_MS_EDIT_OTHER_ID}"]`,
      ) as HTMLElement | null;
      if (el == null) throw new Error("other bubble missing");
      return el;
    });
    expect(bubble.classList.contains("selected")).toBe(false);
    await expectChartMilestoneSelectedBubbleIds([]);
    return { bubble, otherBubble };
  }

  function chartMilestoneDesignTaskRow(): HTMLElement {
    const row = [...document.querySelectorAll(".sidebar-row.task")].find((el) =>
      el.textContent?.includes("設計"),
    );
    if (!(row instanceof HTMLElement)) throw new Error("design row missing");
    return row;
  }

  async function assertChartMilestoneEditUndoRestoresOriginal() {
    const undo = screen.getByRole("button", { name: "取り消し" });
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await waitFor(() => {
      const restored = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${BUBBLE}"]`,
      );
      expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
        "マイルストン吹き出し",
      );
    });
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }

  it("chartMilestoneBubble_editEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(edge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editTailPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editOutsidePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(today.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editOtherBubblePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartMilestoneTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_MS_EDIT_OTHER_ID}"]`,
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
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editOtherRowPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const designRow = chartMilestoneDesignTaskRow();
      expect(designRow.classList.contains("selected")).toBe(false);
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editOtherBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const designRow = chartMilestoneDesignTaskRow();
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
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(designRow.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editEdgeDragDoesNotMove", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editEdgeContextMenuDoesNotOpen", async () => {
    cleanup();
    localStorage.clear();
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
      if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
        throw new Error("text pending");
      }
      return el;
    });
    expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("149.5px");
    expect(shell.style.top).toBe("-17px");
    expect(shell.style.width).toBe("140px");
    expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
      true,
    );
    await assertChartMilestoneEditUndoRestoresOriginal();
  });

  it("chartMilestoneBubble_editOutsidePressUnchangedTextLeavesUndoDisabled", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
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
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("マイルストン吹き出し");
      expect(shell.classList.contains("selected")).toBe(true);
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
    }
  });

  it("chartMilestoneBubble_editTextareaPressKeepsEditing", async () => {
    const bubble = await mountChartMilestoneBubbleUnselected();
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.doubleClick(body);
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
    expect(textarea.value).toBe(CHART_MS_EDIT_TYPED);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(shell.classList.contains("selected")).toBe(true);
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    expect(shell.style.left).toBe("149.5px");
    expect(shell.style.top).toBe("-17px");
    expect(shell.style.width).toBe("140px");
  });

  it("chartMilestoneBubble_editTopEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(topEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editOutsidePressOnBlankTextRestoresOriginal", async () => {
    for (const button of [0, 2] as const) {
      for (const blankValue of ["   ", ""] as const) {
        cleanup();
        localStorage.clear();
        const bubble = await mountChartMilestoneBubbleUnselected();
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
        expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe("マイルストン吹き出し");
        expect(shell.classList.contains("selected")).toBe(true);
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(shell.style.left).toBe("149.5px");
        expect(shell.style.top).toBe("-17px");
        expect(shell.style.width).toBe("140px");
      }
    }
  });

  it("chartMilestoneBubble_editCornerPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(corner.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editBottomEdgePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(bottomEdge.classList.contains("selected")).toBe(false);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editShellPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const bubble = await mountChartMilestoneBubbleUnselected();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

  it("chartMilestoneBubble_editOtherBubbleTextPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      const { bubble, otherBubble } = await mountChartMilestoneTwoBubblesForEditOther();
      const body = bubble.querySelector(".sidebar-bubble-body");
      if (!(body instanceof HTMLElement)) throw new Error("body missing");
      fireEvent.doubleClick(body);
      await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      });
      const textarea = bubble.querySelector(".sidebar-bubble-textarea") as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: CHART_MS_EDIT_TYPED } });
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
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== CHART_MS_EDIT_TYPED) {
          throw new Error("text pending");
        }
        return el;
      });
      const otherAfter = await waitFor(() => {
        const el = document.querySelector(
          `.sidebar-bubble[data-bubble-id="${CHART_MS_EDIT_OTHER_ID}"]`,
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
      expect(shell.style.left).toBe("149.5px");
      expect(shell.style.top).toBe("-17px");
      expect(shell.style.width).toBe("140px");
      expect(otherAfter.style.left).toBe(otherLeftBefore);
      expect(otherAfter.style.top).toBe(otherTopBefore);
      expect(otherAfter.style.width).toBe(otherWidthBefore);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
        true,
      );
      await assertChartMilestoneEditUndoRestoresOriginal();
    }
  });

});