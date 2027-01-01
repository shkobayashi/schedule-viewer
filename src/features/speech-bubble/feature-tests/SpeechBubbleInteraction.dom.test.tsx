// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ftMatrixCases } from "../test/ftMatrixCases";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import {
  MCP_TOOL_EXPLAIN_OVERLAY,
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SELECTED_TASKS,
  MCP_TOOL_SET_VIEW,
} from "../../mcp/model/mcpToolNames";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../../../core/schedule/serialize";
import type { ScheduleDocument } from "../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";
import {
  CHART_BAR_BUBBLE,
  CHART_BAR_CHILD,
  CHART_BAR_TASK_A,
  lastMcpReplyText,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonBarBubbleChain,
  scheduleJsonFilteredBarBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CHILD,
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_A,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
  scheduleJsonConnectionBubbleChain,
  scheduleJsonPredecessorBubbleChain,
} from "../test/chartLinkBubblesAppHarness";
import {
  CHART_MS_BUBBLE,
  CHART_MS_CHILD,
  CHART_MS_TASK,
  scheduleJsonMilestoneBubble,
  scheduleJsonMilestoneBubbleChain,
} from "../test/chartMilestoneBubblesAppHarness";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  openCommandPalette,
  pressKey,
  realContextMenu,
  realDoubleClick,
  realPrimaryClick,
} from "../../../test-support/appDomMount";
import { seedRegressionCatalogs } from "../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test-support/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../mcp/model/mcpScreenBridgeSnap";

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
const SIDEBAR_CHAIN_CHILD_BUBBLE_ID = "f1000001-0000-4000-8000-0000000000c1";
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";
const CHART_BODY_XY = { clientX: 80, clientY: 80 };
const CHILD_FOLLOW_DRAG_DX = 20;
const CHILD_FOLLOW_DRAG_DY = 10;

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

function scheduleJsonSidebarBubbleChain(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "sidebar-child-chain",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000099",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000099",
            name: "G",
            tasks: [
              {
                id: TASK_DESIGN,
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
        id: PRELOADED_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right", ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text: "親吹き出し",
      },
      {
        id: SIDEBAR_CHAIN_CHILD_BUBBLE_ID,
        target: { kind: "bubble", id: PRELOADED_BUBBLE_ID },
        attach: { side: "top", ratio: 0.5 },
        dx: 0,
        dy: -12,
        width: 120,
        text: "子吹き出し",
      },
    ],
  };
  return documentToJsonString(doc);
}

function shiftedStylePx(px: string, delta: number): string {
  return `${Number.parseFloat(px) + delta}px`;
}

function childBubbleIdForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return SIDEBAR_CHAIN_CHILD_BUBBLE_ID;
    case "bar":
      return CHART_BAR_CHILD;
    case "milestone":
      return CHART_MS_CHILD;
    case "predecessor":
    case "connection":
      return CHART_LINK_CHILD;
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

async function mountForChildFollowPlace(place: SpeechBubblePlace, jsonPath: string) {
  if (place === "sidebar") {
    await mountApp({ path: jsonPath, contents: scheduleJsonSidebarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    return;
  }
  if (place === "bar") {
    await mountApp({ path: jsonPath, contents: scheduleJsonBarBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    return;
  }
  if (place === "milestone") {
    await mountApp({ path: jsonPath, contents: scheduleJsonMilestoneBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    return;
  }
  if (place === "predecessor") {
    await mountApp({ path: jsonPath, contents: scheduleJsonPredecessorBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    return;
  }
  if (place === "connection") {
    await mountApp({ path: jsonPath, contents: scheduleJsonConnectionBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    return;
  }
  throw new Error(`unknown place: ${place satisfies never}`);
}

async function parentHostForChildFollow(place: SpeechBubblePlace): Promise<HTMLElement> {
  if (place === "sidebar") {
    return waitFor(() => bubbleByText("親吹き出し"));
  }
  const parentId = bubbleIdForPlace(place);
  return waitFor(() => {
    const host = document.querySelector(`[data-bubble-id="${parentId}"]`) as HTMLElement | null;
    if (host == null) {
      throw new Error(`parent bubble host missing: ${parentId}`);
    }
    return host;
  });
}

async function childHostForChildFollow(place: SpeechBubblePlace): Promise<HTMLElement> {
  if (place === "sidebar") {
    return waitFor(() => bubbleByText("子吹き出し"));
  }
  const childId = childBubbleIdForPlace(place);
  return waitFor(() => {
    const host = document.querySelector(`[data-bubble-id="${childId}"]`) as HTMLElement | null;
    if (host == null) {
      throw new Error(`child bubble host missing: ${childId}`);
    }
    return host;
  });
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
      return TASK_DESIGN;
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

async function ensureChartVisibleForPlace(place: SpeechBubblePlace) {
  if (place === "bar") await ensureChartBarVisible();
  else if (place === "milestone") await ensureChartMilestoneVisible();
  else if (place === "predecessor" || place === "connection") await ensureChartLinkVisible();
}

function part4ToggleButton(
  collapsed: boolean,
  bubbleId: string,
  options: { hidden?: boolean } = {},
): HTMLElement {
  const name = collapsed ? "吹き出しを展開" : "吹き出しを畳む";
  const roleQuery = { name, hidden: options.hidden ?? false };
  if (collapsed) {
    const button = within(document.body).getByRole("button", roleQuery);
    expect(button.getAttribute("data-bubble-id")).toBe(bubbleId);
    return button;
  }
  const host = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement;
  return within(host).getByRole("button", roleQuery);
}

const PART4_CONTEXT_MENU_CASES: Array<
  [string, SpeechBubblePlace, "expanded" | "collapsed", "unselected" | "selected", boolean]
> = [
  ["interaction_sidebar_expanded_unselected_collapseToggleContextMenu", "sidebar", "expanded", "unselected", false],
  ["interaction_sidebar_expanded_unselected_linkMode_collapseToggleContextMenu", "sidebar", "expanded", "unselected", true],
  ["interaction_sidebar_expanded_selected_collapseToggleContextMenu", "sidebar", "expanded", "selected", false],
  ["interaction_sidebar_expanded_selected_linkMode_collapseToggleContextMenu", "sidebar", "expanded", "selected", true],
  ["interaction_sidebar_collapsed_unselected_collapseToggleContextMenu", "sidebar", "collapsed", "unselected", false],
  ["interaction_sidebar_collapsed_unselected_linkMode_collapseToggleContextMenu", "sidebar", "collapsed", "unselected", true],
  ["interaction_sidebar_collapsed_selected_collapseToggleContextMenu", "sidebar", "collapsed", "selected", false],
  ["interaction_sidebar_collapsed_selected_linkMode_collapseToggleContextMenu", "sidebar", "collapsed", "selected", true],
  ["interaction_bar_expanded_unselected_collapseToggleContextMenu", "bar", "expanded", "unselected", false],
  ["interaction_bar_expanded_unselected_linkMode_collapseToggleContextMenu", "bar", "expanded", "unselected", true],
  ["interaction_bar_expanded_selected_collapseToggleContextMenu", "bar", "expanded", "selected", false],
  ["interaction_bar_expanded_selected_linkMode_collapseToggleContextMenu", "bar", "expanded", "selected", true],
  ["interaction_bar_collapsed_unselected_collapseToggleContextMenu", "bar", "collapsed", "unselected", false],
  ["interaction_bar_collapsed_unselected_linkMode_collapseToggleContextMenu", "bar", "collapsed", "unselected", true],
  ["interaction_bar_collapsed_selected_collapseToggleContextMenu", "bar", "collapsed", "selected", false],
  ["interaction_bar_collapsed_selected_linkMode_collapseToggleContextMenu", "bar", "collapsed", "selected", true],
  ["interaction_milestone_expanded_unselected_collapseToggleContextMenu", "milestone", "expanded", "unselected", false],
  ["interaction_milestone_expanded_unselected_linkMode_collapseToggleContextMenu", "milestone", "expanded", "unselected", true],
  ["interaction_milestone_expanded_selected_collapseToggleContextMenu", "milestone", "expanded", "selected", false],
  ["interaction_milestone_expanded_selected_linkMode_collapseToggleContextMenu", "milestone", "expanded", "selected", true],
  ["interaction_milestone_collapsed_unselected_collapseToggleContextMenu", "milestone", "collapsed", "unselected", false],
  ["interaction_milestone_collapsed_unselected_linkMode_collapseToggleContextMenu", "milestone", "collapsed", "unselected", true],
  ["interaction_milestone_collapsed_selected_collapseToggleContextMenu", "milestone", "collapsed", "selected", false],
  ["interaction_milestone_collapsed_selected_linkMode_collapseToggleContextMenu", "milestone", "collapsed", "selected", true],
  ["interaction_predecessor_expanded_unselected_collapseToggleContextMenu", "predecessor", "expanded", "unselected", false],
  ["interaction_predecessor_expanded_unselected_linkMode_collapseToggleContextMenu", "predecessor", "expanded", "unselected", true],
  ["interaction_predecessor_expanded_selected_collapseToggleContextMenu", "predecessor", "expanded", "selected", false],
  ["interaction_predecessor_expanded_selected_linkMode_collapseToggleContextMenu", "predecessor", "expanded", "selected", true],
  ["interaction_predecessor_collapsed_unselected_collapseToggleContextMenu", "predecessor", "collapsed", "unselected", false],
  ["interaction_predecessor_collapsed_unselected_linkMode_collapseToggleContextMenu", "predecessor", "collapsed", "unselected", true],
  ["interaction_predecessor_collapsed_selected_collapseToggleContextMenu", "predecessor", "collapsed", "selected", false],
  ["interaction_predecessor_collapsed_selected_linkMode_collapseToggleContextMenu", "predecessor", "collapsed", "selected", true],
  ["interaction_connection_expanded_unselected_collapseToggleContextMenu", "connection", "expanded", "unselected", false],
  ["interaction_connection_expanded_unselected_linkMode_collapseToggleContextMenu", "connection", "expanded", "unselected", true],
  ["interaction_connection_expanded_selected_collapseToggleContextMenu", "connection", "expanded", "selected", false],
  ["interaction_connection_expanded_selected_linkMode_collapseToggleContextMenu", "connection", "expanded", "selected", true],
  ["interaction_connection_collapsed_unselected_collapseToggleContextMenu", "connection", "collapsed", "unselected", false],
  ["interaction_connection_collapsed_unselected_linkMode_collapseToggleContextMenu", "connection", "collapsed", "unselected", true],
  ["interaction_connection_collapsed_selected_collapseToggleContextMenu", "connection", "collapsed", "selected", false],
  ["interaction_connection_collapsed_selected_linkMode_collapseToggleContextMenu", "connection", "collapsed", "selected", true],
];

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

function rightEdgeHost(bubble: HTMLElement): HTMLElement {
  const edge = bubble.querySelector('.sidebar-bubble-edge-hit[data-bubble-edge="right"]');
  if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
  return edge;
}

function bodyHost(bubble: HTMLElement): HTMLElement {
  const body = bubble.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("body missing");
  return body;
}

function textHost(bubble: HTMLElement): HTMLElement {
  const text = bubble.querySelector(".sidebar-bubble-text");
  if (!(text instanceof HTMLElement)) throw new Error("sidebar-bubble-text missing");
  return text;
}

type ClickThenButtons0MoveRow =
  | "sidebar"
  | "bar"
  | "milestone"
  | "predecessor"
  | "connection"
  | "bubble-attached";

type DragGateRow =
  | "sidebar-body"
  | "bar-body"
  | "milestone-body"
  | "predecessor-body"
  | "connection-body"
  | "bubble-attached-body"
  | "sidebar-tail"
  | "bar-tail"
  | "milestone-tail"
  | "predecessor-tail"
  | "connection-tail"
  | "sidebar-edge-left"
  | "sidebar-edge-right"
  | "bar-edge-left"
  | "bar-edge-right";

function bubbleIdForClickThenMoveRow(row: ClickThenButtons0MoveRow): string {
  switch (row) {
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
    case "bubble-attached":
      return CHART_LINK_CHILD;
    default:
      throw new Error(`unknown row: ${row satisfies never}`);
  }
}

async function mountForClickThenButtons0MoveRow(row: ClickThenButtons0MoveRow, jsonPath: string) {
  if (row === "bubble-attached") {
    await mountApp({ path: jsonPath, contents: scheduleJsonPredecessorBubbleChain() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    return;
  }
  await mountForSpeechBubblePlace(row, jsonPath);
}

async function bubbleHostForClickThenMoveRow(
  row: ClickThenButtons0MoveRow,
  bubbleId: string,
): Promise<HTMLElement> {
  if (row === "sidebar") {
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

function mountKeyForDragGateRow(row: DragGateRow): ClickThenButtons0MoveRow {
  if (row.startsWith("bubble-attached")) return "bubble-attached";
  if (row.startsWith("sidebar")) return "sidebar";
  if (row.startsWith("bar")) return "bar";
  if (row.startsWith("milestone")) return "milestone";
  if (row.startsWith("predecessor")) return "predecessor";
  if (row.startsWith("connection")) return "connection";
  throw new Error(`unknown drag gate row: ${row}`);
}

function tailOverlaySelectorForMountKey(mountKey: ClickThenButtons0MoveRow): string {
  switch (mountKey) {
    case "sidebar":
      return ".sidebar-bubbles-overlay";
    case "bar":
      return ".chart-bar-bubbles-overlay";
    case "milestone":
      return ".chart-milestone-bubbles-overlay";
    case "predecessor":
    case "connection":
    case "bubble-attached":
      return ".chart-link-bubbles-overlay";
    default:
      throw new Error(`unknown mount key: ${mountKey satisfies never}`);
  }
}

function isDragGateEdgeRow(row: DragGateRow): boolean {
  return row.endsWith("-edge-left") || row.endsWith("-edge-right");
}

function isDragGateTailRow(row: DragGateRow): boolean {
  return row.endsWith("-tail");
}

function gestureTargetForDragGateRow(
  row: DragGateRow,
  host: HTMLElement,
  bubbleId: string,
): Element {
  if (row.endsWith("-body")) {
    return textHost(host);
  }
  if (isDragGateTailRow(row)) {
    const overlay = tailOverlaySelectorForMountKey(mountKeyForDragGateRow(row));
    const tail = document.querySelector(
      `${overlay} .sidebar-bubble-tail-hit[data-bubble-id="${bubbleId}"]`,
    );
    if (tail == null) {
      throw new Error(`${row}: tail hit missing`);
    }
    return tail;
  }
  if (row.endsWith("-edge-left")) {
    const edge = host.querySelector('.sidebar-bubble-edge-hit[data-bubble-edge="left"]');
    if (!(edge instanceof HTMLElement)) {
      throw new Error(`${row}: left edge missing`);
    }
    return edge;
  }
  if (row.endsWith("-edge-right")) {
    const edge = host.querySelector('.sidebar-bubble-edge-hit[data-bubble-edge="right"]');
    if (!(edge instanceof HTMLElement)) {
      throw new Error(`${row}: right edge missing`);
    }
    return edge;
  }
  throw new Error(`unknown drag gate row: ${row}`);
}

function realPrimaryClickClientForDragGateTailGesture(
  row: DragGateRow,
  target: Element,
): { clientX: number; clientY: number } {
  if (row === "predecessor-tail") {
    const rect = target.getBoundingClientRect();
    return {
      clientX: rect.right - 3,
      clientY: rect.top + rect.height / 2,
    };
  }
  return { clientX: 80, clientY: 80 };
}

function leftEdgeHost(bubble: HTMLElement): HTMLElement {
  const edge = bubble.querySelector('[data-bubble-edge="left"]');
  if (!(edge instanceof HTMLElement)) throw new Error("left edge missing");
  return edge;
}

function tailHitForBubble(mountKey: ClickThenButtons0MoveRow, bubbleId: string): Element {
  const overlay = tailOverlaySelectorForMountKey(mountKey);
  const tail = document.querySelector(
    `${overlay} .sidebar-bubble-tail-hit[data-bubble-id="${bubbleId}"]`,
  );
  if (tail == null) {
    throw new Error(`tail hit missing: ${bubbleId}`);
  }
  return tail;
}

function sidebarTaskRowByLabel(taskName: string): HTMLElement {
  for (const row of document.querySelectorAll(".sidebar-row.task")) {
    if (!(row instanceof HTMLElement)) continue;
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === taskName) return row;
  }
  throw new Error(`sidebar task row missing: ${taskName}`);
}

async function realDoubleClickOnTailRow(row: DragGateRow, bubbleId: string): Promise<void> {
  const mountKey = mountKeyForDragGateRow(row);
  const tail = tailHitForBubble(mountKey, bubbleId);
  const point = realPrimaryClickClientForDragGateTailGesture(row, tail);
  await realDoubleClick(tail, { clientX: point.clientX, clientY: point.clientY });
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

type PointerGeomExpect = {
  left: string;
  width: string;
  docWidth: number;
  docDx: number;
  docDy: number;
};

const POINTER_DOWN_RESIZE_CASES: Array<readonly [string, SpeechBubblePlace, PointerGeomExpect]> = [
  ["interaction_sidebar_pointerDownResize", "sidebar", { left: "12px", width: "170px", docWidth: 170, docDx: 12, docDy: -40 }],
  ["interaction_bar_pointerDownResize", "bar", { left: "364px", width: "150px", docWidth: 150, docDx: 12, docDy: -30 }],
  ["interaction_milestone_pointerDownResize", "milestone", { left: "149.5px", width: "150px", docWidth: 150, docDx: 12, docDy: -30 }],
  ["interaction_predecessor_pointerDownResize", "predecessor", { left: "210px", width: "150px", docWidth: 150, docDx: 12, docDy: -30 }],
  ["interaction_connection_pointerDownResize", "connection", { left: "199px", width: "150px", docWidth: 150, docDx: 12, docDy: -30 }],
];

const POINTER_DOWN_MOVE_CASES: Array<readonly [string, SpeechBubblePlace, PointerGeomExpect]> = [
  ["interaction_sidebar_pointerDownMove", "sidebar", { left: "15px", width: "160px", docWidth: 160, docDx: 15, docDy: -40 }],
  ["interaction_bar_pointerDownMove", "bar", { left: "367px", width: "140px", docWidth: 140, docDx: 15, docDy: -30 }],
  ["interaction_milestone_pointerDownMove", "milestone", { left: "152.5px", width: "140px", docWidth: 140, docDx: 15, docDy: -30 }],
  ["interaction_predecessor_pointerDownMove", "predecessor", { left: "213px", width: "140px", docWidth: 140, docDx: 15, docDy: -30 }],
  ["interaction_connection_pointerDownMove", "connection", { left: "202px", width: "140px", docWidth: 140, docDx: 15, docDy: -30 }],
];

const POINTER_DOWN_CAPTURE_CASES: Array<readonly [string, SpeechBubblePlace, { left: string; width: string }]> = [
  ["interaction_sidebar_pointerDownCapture", "sidebar", { left: "12px", width: "160px" }],
  ["interaction_bar_pointerDownCapture", "bar", { left: "364px", width: "140px" }],
  ["interaction_milestone_pointerDownCapture", "milestone", { left: "149.5px", width: "140px" }],
  ["interaction_predecessor_pointerDownCapture", "predecessor", { left: "210px", width: "140px" }],
  ["interaction_connection_pointerDownCapture", "connection", { left: "199px", width: "140px" }],
];

const INTERACTION_CLICK_SELECTS_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_clickSelects`, place] as const,
);

const INTERACTION_LINK_MODE_CLICK_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_linkModeClickDoesNothing`, place] as const,
);

const INTERACTION_TOGGLE_CLICK_COLLAPSES_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_toggleClickCollapses`, place] as const,
);

const INTERACTION_COLLAPSE_CLEARS_EXPLANATION_CASES: Array<readonly [string, SpeechBubblePlace]> = [
  ["interaction_sidebar_collapseClearsExplanation", "sidebar"],
  ["interaction_bar_collapseClearsExplanation", "bar"],
  ["interaction_milestone_collapseClearsExplanation", "milestone"],
  ["interaction_predecessor_collapseClearsExplanation", "predecessor"],
  ["interaction_connection_collapseClearsExplanation", "connection"],
];

const INTERACTION_TOGGLE_DRAG_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_toggleDragDoesNotToggle`, place] as const,
);

const INTERACTION_COLLAPSED_MARKER_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_collapsedMarkerMatchesSidebar`, place] as const,
);

const INTERACTION_EDGE_DBLCLICK_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_edgeDblclickSelectsOnly`, place] as const,
);

const INTERACTION_TAIL_DBLCLICK_CASES: Array<readonly [string, SpeechBubblePlace, DragGateRow]> = [
  ["interaction_sidebar_tailDblclickSelectsOnly", "sidebar", "sidebar-tail"],
  ["interaction_bar_tailDblclickSelectsOnly", "bar", "bar-tail"],
  ["interaction_milestone_tailDblclickSelectsOnly", "milestone", "milestone-tail"],
  ["interaction_predecessor_tailDblclickSelectsOnly", "predecessor", "predecessor-tail"],
  ["interaction_connection_tailDblclickSelectsOnly", "connection", "connection-tail"],
];

const INTERACTION_CONTEXT_MENU_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_contextMenuOpensBubbleMenu`, place] as const,
);

const CHILD_FOLLOW_LIVE_DRAG_CASES = FIVE_PLACES.map(
  (place) => [`interaction_${place}_childFollowsParentLiveDrag`, place] as const,
);

function bubbleDocEntry(
  place: SpeechBubblePlace,
  after: ScheduleDocument,
  bubbleId: string,
) {
  if (place === "sidebar") {
    return after.bubbles?.[0];
  }
  return after.bubbles?.find((item) => item.id === bubbleId);
}


describe("SpeechBubbleInteraction", () => {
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
  // spec: EDIT-24-RESIZE-WIDTH-EDGE
  it.each(ftMatrixCases(POINTER_DOWN_RESIZE_CASES))(
    "%s",
    async (_testName, place, exp) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      if (place === "sidebar") {
        const body = bubble.querySelector(".sidebar-bubble-body");
        if (!(body instanceof HTMLElement)) throw new Error("body missing");
        fireEvent.pointerDown(body, {
          buttons: 1, clientX: 80, clientY: 80, button: 0, pointerId: 1, bubbles: true });
        fireEvent.pointerUp(body, { clientX: 80, clientY: 80, button: 0, pointerId: 1, bubbles: true });
        await expectSelectedBubbleIds([bubbleId]);
      } else {
        await selectBody(bubble, bubbleId);
      }
      const edge = rightEdgeHost(bubble);
      fireEvent.pointerDown(edge, {
        buttons: 1, clientX: 100, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerMove(edge, {
        buttons: 1, clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      expect(bubble.style.left).toBe(exp.left);
      expect(bubble.style.width).toBe(exp.width);
      const after = await readCurrentScheduleDocument(mcpBridge, invoke);
      const entry = bubbleDocEntry(place, after, bubbleId);
      expect(entry?.width).toBe(exp.docWidth);
      expect(entry?.dx).toBe(exp.docDx);
      expect(entry?.dy).toBe(exp.docDy);
    },
    15000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-SEL-NON-LEFT-NO-DRAG EDIT-24-MOVE-BODY-3PX
  it.each(ftMatrixCases(POINTER_DOWN_MOVE_CASES))(
    "%s",
    async (_testName, place, exp) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      const body = bodyHost(bubble);
      fireEvent.pointerDown(body, {
        buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerMove(body, {
        buttons: 1, clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerUp(body, { clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      await expectSelectedBubbleIds([bubbleId]);
      expect(bubble.style.left).toBe(exp.left);
      expect(bubble.style.width).toBe(exp.width);
      const after = await readCurrentScheduleDocument(mcpBridge, invoke);
      const entry = bubbleDocEntry(place, after, bubbleId);
      expect(entry?.width).toBe(exp.docWidth);
      expect(entry?.dx).toBe(exp.docDx);
      expect(entry?.dy).toBe(exp.docDy);
    },
    15000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-CHILD-FOLLOW-LIVE
  it.each(ftMatrixCases(CHILD_FOLLOW_LIVE_DRAG_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForChildFollowPlace(place, jsonPath);
      const parentId = bubbleIdForPlace(place);
      const childId = childBubbleIdForPlace(place);
      const parent = await parentHostForChildFollow(place);
      const child = await childHostForChildFollow(place);
      const parentLeft0 = parent.style.left;
      const parentTop0 = parent.style.top;
      const childLeft0 = child.style.left;
      const childTop0 = child.style.top;
      expect(parentLeft0).not.toBe("");
      expect(parentTop0).not.toBe("");
      expect(childLeft0).not.toBe("");
      expect(childTop0).not.toBe("");
      const before = await readCurrentScheduleDocument(mcpBridge, invoke);
      const parentBefore = before.bubbles?.find((item) => item.id === parentId);
      const childBefore = before.bubbles?.find((item) => item.id === childId);
      if (parentBefore == null || childBefore == null) {
        throw new Error("parent or child bubble missing in schedule document");
      }
      const parentDocDx0 = parentBefore.dx;
      const parentDocDy0 = parentBefore.dy;
      const childDocDx0 = childBefore.dx;
      const childDocDy0 = childBefore.dy;
      const parentBody = bodyHost(parent);
      const moveX = CHART_BODY_XY.clientX + CHILD_FOLLOW_DRAG_DX;
      const moveY = CHART_BODY_XY.clientY + CHILD_FOLLOW_DRAG_DY;
      fireEvent.pointerDown(parentBody, {
        buttons: 1,
        ...CHART_BODY_XY,
        button: 0,
        pointerId: 1,
        bubbles: true,
      });
      fireEvent.pointerMove(parentBody, {
        buttons: 1,
        clientX: moveX,
        clientY: moveY,
        button: 0,
        pointerId: 1,
        bubbles: true,
      });
      const parentLeftLive = shiftedStylePx(parentLeft0, CHILD_FOLLOW_DRAG_DX);
      const parentTopLive = shiftedStylePx(parentTop0, CHILD_FOLLOW_DRAG_DY);
      const childLeftLive = shiftedStylePx(childLeft0, CHILD_FOLLOW_DRAG_DX);
      const childTopLive = shiftedStylePx(childTop0, CHILD_FOLLOW_DRAG_DY);
      expect(parent.style.left).toBe(parentLeftLive);
      expect(parent.style.top).toBe(parentTopLive);
      expect(child.style.left).toBe(childLeftLive);
      expect(child.style.top).toBe(childTopLive);
      const childBody = bodyHost(child);
      fireEvent.pointerDown(childBody, {
        buttons: 1,
        clientX: moveX,
        clientY: moveY,
        button: 0,
        pointerId: 2,
        bubbles: true,
      });
      await expectSelectedBubbleIds([parentId]);
      expect(child.classList.contains("selected")).toBe(false);
      expect(child.style.left).toBe(childLeftLive);
      expect(child.style.top).toBe(childTopLive);
      fireEvent.pointerUp(parentBody, {
        clientX: moveX,
        clientY: moveY,
        button: 0,
        pointerId: 1,
        bubbles: true,
      });
      expect(parent.style.left).toBe(parentLeftLive);
      expect(parent.style.top).toBe(parentTopLive);
      expect(child.style.left).toBe(childLeftLive);
      expect(child.style.top).toBe(childTopLive);
      const after = await readCurrentScheduleDocument(mcpBridge, invoke);
      const parentAfter = after.bubbles?.find((item) => item.id === parentId);
      const childAfter = after.bubbles?.find((item) => item.id === childId);
      expect(parentAfter?.dx).toBe(parentDocDx0 + CHILD_FOLLOW_DRAG_DX);
      expect(parentAfter?.dy).toBe(parentDocDy0 + CHILD_FOLLOW_DRAG_DY);
      expect(childAfter?.dx).toBe(childDocDx0);
      expect(childAfter?.dy).toBe(childDocDy0);
    },
    15000,
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(POINTER_DOWN_CAPTURE_CASES))(
    "%s",
    async (_testName, place, exp) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      fireEvent.pointerDown(bubble, {
        buttons: 1, clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
      await expectSelectedBubbleIds([]);
      expect(bubble.style.left).toBe(exp.left);
      expect(bubble.style.width).toBe(exp.width);
      fireEvent.pointerUp(bubble, { clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
      await expectSelectedBubbleIds([bubbleId]);
      expect(bubble.style.left).toBe(exp.left);
      expect(bubble.style.width).toBe(exp.width);
    },
    15000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-SEL-3PX-THRESHOLD
  it.each(ftMatrixCases(INTERACTION_CLICK_SELECTS_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      realPrimaryClick(bodyHost(bubble));
      await expectSelectedBubbleIds([bubbleId]);
    },
    15000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-MENU-LINK-MODE
  it.each(ftMatrixCases(INTERACTION_LINK_MODE_CLICK_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      await enterLinkMode();
      fireEvent.click(bodyHost(bubble));
      await expectSelectedBubbleIds([]);
      expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    },
    15000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-COL-TOGGLE-UI
  it.each(ftMatrixCases(INTERACTION_TOGGLE_CLICK_COLLAPSES_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
      await waitFor(() => {
        const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
        expect(expand.getAttribute("data-bubble-id")).toBe(bubbleId);
      });
      const host = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement;
      expect(within(host).queryByRole("textbox")).toBeNull();
    },
    15000,
  );

  // feature: EDIT-24
  it.each(ftMatrixCases([
    ["interaction_sidebar_toggleDblclickDoesNothing", "sidebar", "expanded", PRELOADED_BUBBLE_ID],
    ["interaction_bar_toggleDblclickDoesNothing", "bar", "expanded", CHART_BAR_BUBBLE],
    [
      "interaction_milestone_toggleDblclickDoesNothing",
      "milestone",
      "expanded",
      CHART_MS_BUBBLE,
    ],
    [
      "interaction_predecessor_toggleDblclickDoesNothing",
      "predecessor",
      "expanded",
      CHART_LINK_PRED_BUBBLE,
    ],
    [
      "interaction_connection_toggleDblclickDoesNothing",
      "connection",
      "expanded",
      CHART_LINK_CONN_BUBBLE,
    ],
    [
      "interaction_sidebar_collapsedMarkerDblclickDoesNothing",
      "sidebar",
      "collapsed",
      PRELOADED_BUBBLE_ID,
    ],
    [
      "interaction_bar_collapsedMarkerDblclickDoesNothing",
      "bar",
      "collapsed",
      CHART_BAR_BUBBLE,
    ],
    [
      "interaction_milestone_collapsedMarkerDblclickDoesNothing",
      "milestone",
      "collapsed",
      CHART_MS_BUBBLE,
    ],
    [
      "interaction_predecessor_collapsedMarkerDblclickDoesNothing",
      "predecessor",
      "collapsed",
      CHART_LINK_PRED_BUBBLE,
    ],
    [
      "interaction_connection_collapsedMarkerDblclickDoesNothing",
      "connection",
      "collapsed",
      CHART_LINK_CONN_BUBBLE,
    ],
  ]))(
    "%s",
    async (testName, place, mode, bubbleId) => {
      const jsonPath = `/tmp/sbi/${testName}.json`;
      if (place === "sidebar") {
        await mountApp({ path: jsonPath, contents: smokeScheduleJsonWithExistingBubble() }, invoke);
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
      } else if (place === "bar") {
        await mountApp({ path: jsonPath, contents: scheduleJsonFilteredBarBubble() }, invoke);
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await ensureChartBarVisible();
      } else if (place === "milestone") {
        await mountApp({ path: jsonPath, contents: scheduleJsonMilestoneBubble() }, invoke);
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await ensureChartMilestoneVisible();
      } else if (place === "predecessor") {
        await mountApp(
          { path: jsonPath, contents: scheduleJsonFilteredPredecessorBubble() },
          invoke,
        );
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await ensureChartLinkVisible();
      } else if (place === "connection") {
        await mountApp(
          { path: jsonPath, contents: scheduleJsonFilteredConnectionBubble() },
          invoke,
        );
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await ensureChartLinkVisible();
      } else {
        throw new Error(`unknown place: ${place}`);
      }

      let bubbleHost: HTMLElement;
      if (place === "sidebar") {
        bubbleHost = await waitFor(() => bubbleByText("既存の吹き出し"));
      } else {
        bubbleHost = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement;
      }

      const startName = mode === "expanded" ? "吹き出しを畳む" : "吹き出しを展開";
      const oppositeName = mode === "expanded" ? "吹き出しを展開" : "吹き出しを畳む";

      let button: HTMLElement;
      if (mode === "expanded") {
        button = within(bubbleHost).getByRole("button", { name: startName });
      } else {
        fireEvent.click(within(bubbleHost).getByRole("button", { name: "吹き出しを畳む" }));
        button = await waitFor(() => {
          const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
          expect(expand.getAttribute("data-bubble-id")).toBe(bubbleId);
          return expand;
        });
      }

      const dblclick = await realDoubleClick(button, {
        afterFirstClick: async () => {
          await waitFor(() => {
            if (oppositeName === "吹き出しを展開") {
              const flipped = within(document.body).getByRole("button", { name: oppositeName });
              expect(flipped.getAttribute("data-bubble-id")).toBe(bubbleId);
              return;
            }
            const host = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement;
            expect(host.getAttribute("data-bubble-id")).toBe(bubbleId);
            within(host).getByRole("button", { name: oppositeName });
          });
        },
      });
      expect(dblclick.cancelBubble).toBe(true);

      const restoredButton = await waitFor(() => {
        if (startName === "吹き出しを展開") {
          const restored = within(document.body).getByRole("button", { name: startName });
          expect(restored.getAttribute("data-bubble-id")).toBe(bubbleId);
          return restored;
        }
        const host = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement;
        expect(host.getAttribute("data-bubble-id")).toBe(bubbleId);
        return within(host).getByRole("button", { name: startName });
      });

      expect(restoredButton).toHaveAccessibleName(startName);
      const bubbleHostAfter = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement;
      expect(within(bubbleHostAfter).queryByRole("textbox")).toBeNull();
    },
    20000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-COL-TOGGLE-NO-DRAG
  it.each(ftMatrixCases(INTERACTION_TOGGLE_DRAG_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      const toggle = within(bubble).getByRole("button", { name: "吹き出しを畳む" });
      const leftBefore = bubble.style.left;
      fireEvent.pointerDown(toggle, {
        buttons: 1, button: 0, pointerId: 1, bubbles: true, clientX: 40, clientY: 40 });
      fireEvent.pointerMove(toggle, {
        buttons: 1, button: 0, pointerId: 1, bubbles: true, clientX: 44, clientY: 40 });
      fireEvent.pointerUp(toggle, { button: 0, pointerId: 1, bubbles: true, clientX: 44, clientY: 40 });
      fireEvent.click(toggle);
      expect(bubble.style.left).toBe(leftBefore);
      expect(within(bubble).getByRole("button", { name: "吹き出しを畳む" })).toBeTruthy();
      expect(within(bubble).queryByRole("textbox")).toBeNull();
    },
    15000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-COL-MARKER-ALIGN
  it.each(ftMatrixCases(INTERACTION_COLLAPSED_MARKER_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
      await waitFor(() => {
        const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
        expect(expand.getAttribute("data-bubble-id")).toBe(bubbleId);
      });
      const marker = document.querySelector(
        `[data-bubble-id="${bubbleId}"].sidebar-bubble-collapsed-marker`,
      ) as HTMLElement;
      const leftBefore = marker.style.left;
      fireEvent.pointerDown(marker, {
        buttons: 1, button: 0, pointerId: 1, bubbles: true, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(marker, {
        buttons: 1, button: 0, pointerId: 1, bubbles: true, clientX: 14, clientY: 10 });
      fireEvent.pointerUp(marker, { button: 0, pointerId: 1, bubbles: true, clientX: 14, clientY: 10 });
      fireEvent.click(marker);
      expect(marker).toHaveAccessibleName("吹き出しを展開");
      expect(marker.style.left).toBe(leftBefore);
      expect(within(marker).queryByRole("textbox")).toBeNull();
      fireEvent.click(marker);
      await waitFor(() => {
        const expanded = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement;
        expect(within(expanded).getByRole("button", { name: "吹き出しを畳む" })).toBeTruthy();
      });
    },
    15000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-START-DBLCLICK
  it.each(ftMatrixCases(INTERACTION_EDGE_DBLCLICK_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      await realDoubleClick(leftEdgeHost(bubble));
      expect(within(bubble).queryByRole("textbox")).toBeNull();
      await expectSelectedBubbleIds([bubbleId]);
    },
    15000,
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(INTERACTION_TAIL_DBLCLICK_CASES))(
    "%s",
    async (_testName, place, tailRow) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      await realDoubleClickOnTailRow(tailRow, bubbleId);
      expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      await expectSelectedBubbleIds([bubbleId]);
    },
    15000,
  );

  // feature: EDIT-24
  it("interaction_sidebar_outsideDblclickDoesNotStartEdit", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-outside-dbl.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    realPrimaryClick(bodyHost(bubble));
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    await expandSidebarUntilTask("調査");
    await realDoubleClick(sidebarTaskRowByLabel("調査"));
    expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    await expectSelectedBubbleIds([]);
  }, 15000);

  // feature: EDIT-24
  it("interaction_bar_outsideDblclickDoesNotStartEdit", async () => {
    await mountApp({ path: "/tmp/sbi/bar-outside-dbl.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    realPrimaryClick(bodyHost(bubble), CHART_BODY_XY);
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
    await realDoubleClick(sidebarTaskRowByLabel("設計"));
    expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
    await expectSelectedBubbleIds([]);
  }, 15000);

  // feature: EDIT-24
  it.each(ftMatrixCases(INTERACTION_CONTEXT_MENU_CASES))(
    "%s",
    async (_testName, place) => {
      const jsonPath = `/tmp/sbi/${_testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble = await bubbleHostForPlace(place, bubbleId);
      const body = bodyHost(bubble);
      fireEvent.contextMenu(body, { bubbles: true, clientX: 120, clientY: 140 });
      await expectSelectedBubbleIds([bubbleId]);
      await waitFor(() => {
        expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
      });
    },
    15000,
  );


  // feature: EDIT-24
  // spec: EDIT-24-MENU-TOGGLE-NO-SELECT EDIT-24-MENU-LINK-MODE
  it.each(ftMatrixCases(PART4_CONTEXT_MENU_CASES))(
    "%s",
    async (testName, place, collapse, selection, linkMode) => {
      const bubbleId = bubbleIdForPlace(place);
      const taskId = taskIdForPlace(place);
      const expectedBubbles =
        selection === "selected" ? ([bubbleId] as const) : ([] as const);
      const expectedTasks = [taskId] as const;
      const jsonPath = `/tmp/sbi/${testName}.json`;

      await mountForSpeechBubblePlace(place, jsonPath);
      fireEvent.click(screen.getByText("設計"));
      await ensureChartVisibleForPlace(place);

      const bubbleHost = await bubbleHostForPlace(place, bubbleId);
      if (selection === "selected") {
        await selectBody(bubbleHost, bubbleId, true);
      }
      const chartOverlayAriaHidden = linkMode && place !== "sidebar";
      if (collapse === "collapsed") {
        fireEvent.click(
          within(bubbleHost).getByRole("button", {
            name: "吹き出しを畳む",
            hidden: chartOverlayAriaHidden,
          }),
        );
        await waitFor(() => {
          expect(
            within(document.body).getByRole("button", { name: "吹き出しを展開" }),
          ).toBeTruthy();
        });
      }
      if (linkMode) {
        pressKey(window, { key: "l", ctrlKey: true });
        await waitFor(() =>
          expect(screen.getByText(/次にクリックしたタスク/)).toBeInTheDocument(),
        );
        await ensureChartVisibleForPlace(place);
      }

      await expectSelectedBubbleIds([...expectedBubbles]);
      await expectSelectedTaskIds([...expectedTasks]);

      const toggle = part4ToggleButton(collapse === "collapsed", bubbleId, {
        hidden: chartOverlayAriaHidden,
      });
      const ariaExpanded = collapse === "expanded" ? "true" : "false";
      expect(toggle.getAttribute("aria-expanded")).toBe(ariaExpanded);
      const menuClient = { clientX: 120, clientY: 140 };
      realContextMenu(toggle, menuClient.clientX, menuClient.clientY);
      expect(toggle.getAttribute("aria-expanded")).toBe(ariaExpanded);

      if (linkMode) {
        expect(screen.queryByRole("menuitem", { name: "削除" })).not.toBeInTheDocument();
        expect(screen.queryByRole("menuitem", { name: "畳む" })).not.toBeInTheDocument();
        expect(screen.queryByRole("menuitem", { name: "広げる" })).not.toBeInTheDocument();
      } else {
        const collapseLabel = collapse === "expanded" ? "畳む" : "広げる";
        await waitFor(() => {
          expect(screen.getByRole("menuitem", { name: collapseLabel })).toBeTruthy();
          expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
        });
      }

      await expectSelectedBubbleIds([...expectedBubbles]);
      await expectSelectedTaskIds([...expectedTasks]);
    },
    20000,
  );

  // feature: EDIT-24
  // spec: EDIT-24-COL-TOGGLE-UI
  it("sidebarBubbleMenu_collapseItemCollapses", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-menu-collapse.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    await selectBody(bubble, PRELOADED_BUBBLE_ID);
    const toggle = within(bubble).getByRole("button", { name: "吹き出しを畳む" });
    realContextMenu(toggle, 120, 140);
    fireEvent.click(screen.getByRole("menuitem", { name: "畳む" }));
    await waitFor(() => {
      expect(
        within(document.body).getByRole("button", { name: "吹き出しを展開" }),
      ).toBeTruthy();
    });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  }, 20000);

  // feature: EDIT-24
  // spec: EDIT-24-COL-TOGGLE-UI
  it("sidebarBubbleMenu_expandItemExpands", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-menu-expand.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    await selectBody(bubble, PRELOADED_BUBBLE_ID);
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    const toggle = await waitFor(() =>
      within(document.body).getByRole("button", { name: "吹き出しを展開" }),
    );
    realContextMenu(toggle, 120, 140);
    fireEvent.click(screen.getByRole("menuitem", { name: "広げる" }));
    const expandedBubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    expect(within(expandedBubble).getByText("既存の吹き出し")).toBeInTheDocument();
    expect(
      within(expandedBubble).getByRole("button", { name: "吹き出しを畳む" }),
    ).toBeTruthy();
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  }, 20000);

  // feature: EDIT-24
  // spec: EDIT-24-COL-TOGGLE-UI
  it("chartBarBubbleMenu_collapseItemCollapses", async () => {
    await mountApp(
      { path: "/tmp/sbi/bar-menu-collapse.json", contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(
      `[data-bubble-id="${CHART_BAR_BUBBLE}"]`,
    ) as HTMLElement;
    await selectBody(bubble, CHART_BAR_BUBBLE);
    const toggle = within(bubble).getByRole("button", { name: "吹き出しを畳む" });
    realContextMenu(toggle, 120, 140);
    fireEvent.click(screen.getByRole("menuitem", { name: "畳む" }));
    await waitFor(() => {
      expect(
        within(document.body).getByRole("button", { name: "吹き出しを展開" }),
      ).toBeTruthy();
    });
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
  }, 20000);

  // feature: EDIT-24, VIEW-16
  // spec: EDIT-24-COL-EXPLAIN-SYNC VIEW-16-COLLAPSE-OVERRIDE
  it("sidebarBubbleMenu_collapseItemClearsExplanation", async () => {
    await mountApp(
      {
        path: "/tmp/sbi/sidebar-menu-explanation.json",
        contents: smokeScheduleJsonWithExistingBubble(),
      },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
      translucent: true,
      summary: "メニューで消える",
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    const toggle = within(bubble).getByRole("button", { name: "吹き出しを畳む" });
    realContextMenu(toggle, 120, 140);
    fireEvent.click(screen.getByRole("menuitem", { name: "畳む" }));
    await waitFor(() => {
      expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
      expect(
        within(document.body).getByRole("button", { name: "吹き出しを展開" }),
      ).toBeTruthy();
    });
  }, 20000);

  // feature: EDIT-24, VIEW-16
  // spec: EDIT-24-COL-EXPLAIN-SYNC VIEW-16-COLLAPSE-OVERRIDE
  it.each(ftMatrixCases(INTERACTION_COLLAPSE_CLEARS_EXPLANATION_CASES))(
    "%s",
    async (testName, place) => {
      const jsonPath = `/tmp/sbi/${testName}.json`;
      await mountForSpeechBubblePlace(place, jsonPath);
      const bubbleId = bubbleIdForPlace(place);
      const bubble =
        place === "sidebar"
          ? await waitFor(() => bubbleByText("既存の吹き出し"))
          : await bubbleHostForPlace(place, bubbleId);
      await runMcpTool(mcpBridge, MCP_TOOL_EXPLAIN_OVERLAY, {
        translucent: true,
        summary: "畳みで消える",
      });
      await waitFor(() =>
        expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
      );
      if (place === "sidebar") {
        const toggle = within(bubble).getByRole("button", { name: "吹き出しを畳む" });
        realContextMenu(toggle, 120, 140);
        fireEvent.click(screen.getByRole("menuitem", { name: "畳む" }));
      } else {
        fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
      }
      await waitFor(() => {
        expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
        expect(
          within(document.body).getByRole("button", { name: "吹き出しを展開" }),
        ).toBeTruthy();
      });
    },
    20000,
  );

  // feature: EDIT-24
  it.each(ftMatrixCases([
    ["interaction_sidebar_editDoubleClickKeepsNative", "sidebar", "keep-native", "既存の吹き出し", 7],
    ["interaction_bar_editDoubleClickKeepsNative", "bar", "keep-native", "バー吹き出し", 6],
    ["interaction_milestone_editDoubleClickKeepsNative", "milestone", "keep-native", "マイルストン吹き出し", 10],
    ["interaction_predecessor_editDoubleClickKeepsNative", "predecessor", "keep-native", "前後線吹き出し", 7],
    ["interaction_connection_editDoubleClickKeepsNative", "connection", "keep-native", "繋がり吹き出し", 7],
    ["interaction_sidebar_tripleClickSelectsAll", "sidebar", "select-all", "既存の吹き出し", 7],
    ["interaction_bar_tripleClickSelectsAll", "bar", "select-all", "バー吹き出し", 6],
    ["interaction_milestone_tripleClickSelectsAll", "milestone", "select-all", "マイルストン吹き出し", 10],
    ["interaction_predecessor_tripleClickSelectsAll", "predecessor", "select-all", "前後線吹き出し", 7],
    ["interaction_connection_tripleClickSelectsAll", "connection", "select-all", "繋がり吹き出し", 7],
  ]))(
    "%s",
    async (testName, place, clickCase, text, end) => {
      const jsonPath = `/tmp/sbi/${testName}.json`;
      if (place === "sidebar") {
        await mountApp(
          { path: jsonPath, contents: smokeScheduleJsonWithExistingBubble() },
          invoke,
        );
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
      } else if (place === "bar") {
        await mountApp({ path: jsonPath, contents: scheduleJsonFilteredBarBubble() }, invoke);
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await ensureChartBarVisible();
      } else if (place === "milestone") {
        await mountApp({ path: jsonPath, contents: scheduleJsonMilestoneBubble() }, invoke);
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await ensureChartMilestoneVisible();
      } else if (place === "predecessor") {
        await mountApp(
          { path: jsonPath, contents: scheduleJsonFilteredPredecessorBubble() },
          invoke,
        );
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await ensureChartLinkVisible();
      } else if (place === "connection") {
        await mountApp(
          { path: jsonPath, contents: scheduleJsonFilteredConnectionBubble() },
          invoke,
        );
        await waitForMcpScreenBridgeReady(invoke, mcpBridge);
        await dismissFirstRunIfPresent();
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await ensureChartLinkVisible();
      } else {
        throw new Error(`unknown place: ${place}`);
      }

      let bubble: HTMLElement;
      if (place === "sidebar") {
        bubble = await waitFor(() => bubbleByText(text));
      } else if (place === "bar") {
        bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
      } else if (place === "milestone") {
        bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
      } else if (place === "predecessor") {
        bubble = document.querySelector(
          `[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`,
        ) as HTMLElement;
      } else {
        bubble = document.querySelector(
          `[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`,
        ) as HTMLElement;
      }

      fireEvent.doubleClick(bodyHost(bubble));
      const textarea = await waitFor(() => {
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) {
          throw new Error("textarea missing");
        }
        return el;
      });

      expect(textarea.value).toBe(text);
      expect(textarea.selectionStart).toBe(0);
      expect(textarea.selectionEnd).toBe(end);

      if (clickCase === "keep-native") {
        textarea.setSelectionRange(2, 5);
        expect(textarea.selectionStart).toBe(2);
        expect(textarea.selectionEnd).toBe(5);
        const dispatched = fireEvent.doubleClick(textarea);
        expect(dispatched).toBe(true);
        expect(textarea.selectionStart).toBe(2);
        expect(textarea.selectionEnd).toBe(5);
        expect(textarea.value).toBe(text);
        expect(bubble.querySelector(".sidebar-bubble-textarea")).toBe(textarea);
      } else {
        textarea.setSelectionRange(1, 1);
        expect(textarea.selectionStart).toBe(1);
        expect(textarea.selectionEnd).toBe(1);
        fireEvent.click(textarea, { detail: 3 });
        expect(textarea.value).toBe(text);
        expect(textarea.selectionStart).toBe(0);
        expect(textarea.selectionEnd).toBe(end);
        expect(bubble.querySelector(".sidebar-bubble-textarea")).toBe(textarea);
      }
    },
    20000,
  );

  const PRESS_DRAG_RELEASE_UNDO_ROWS: DragGateRow[] = [
    "sidebar-body",
    "bar-body",
    "sidebar-edge-right",
    "bar-edge-right",
  ];

  it("speechBubble_pressDragReleaseCommitsOneUndo", async () => {
    for (const row of PRESS_DRAG_RELEASE_UNDO_ROWS) {
      const mountKey = mountKeyForDragGateRow(row);
      const bubbleId = bubbleIdForClickThenMoveRow(mountKey);
      const jsonPath = `/tmp/sbi/press-drag-release-commits-one-undo-${row}.json`;
      try {
        await mountForClickThenButtons0MoveRow(mountKey, jsonPath);
        const host = await bubbleHostForClickThenMoveRow(mountKey, bubbleId);
        if (isDragGateEdgeRow(row)) {
          realPrimaryClick(bodyHost(host), { clientX: 80, clientY: 80 });
          const undoBtn = screen.getByRole("button", { name: "取り消し" });
          for (let attempt = 0; attempt < 3; attempt += 1) {
            if (undoBtn.hasAttribute("disabled")) {
              break;
            }
            realPrimaryClick(undoBtn);
          }
          if (!undoBtn.hasAttribute("disabled")) {
            throw new Error(row);
          }
        }

        const docBaseline = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleBaseline = docBaseline.bubbles?.find((item) => item.id === bubbleId);
        if (
          bubbleBaseline?.dx == null ||
          bubbleBaseline.dy == null ||
          bubbleBaseline.width == null
        ) {
          throw new Error(`${row}: bubble dx/dy/width missing`);
        }
        const baseline = {
          left: host.style.left,
          top: host.style.top,
          width: host.style.width,
          dx: bubbleBaseline.dx,
          dy: bubbleBaseline.dy,
          docWidth: bubbleBaseline.width,
          targetJson: JSON.stringify(bubbleBaseline.target),
        };
        const undoBeforePress = screen.getByRole("button", { name: "取り消し" });
        if (!undoBeforePress.hasAttribute("disabled")) {
          throw new Error(`${row}: undo enabled before press`);
        }

        const target = gestureTargetForDragGateRow(row, host, bubbleId);
        fireEvent.pointerDown(target, {
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerId: 4,
          pointerType: "mouse",
          clientX: 80,
          clientY: 80,
        });
        fireEvent.pointerMove(target, {
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerId: 4,
          pointerType: "mouse",
          clientX: 83,
          clientY: 80,
        });
        fireEvent.pointerUp(target, {
          bubbles: true,
          button: 0,
          pointerId: 4,
          clientX: 83,
          clientY: 80,
        });

        const hostAfterDrag = document.querySelector(
          `[data-bubble-id="${bubbleId}"]`,
        ) as HTMLElement | null;
        if (hostAfterDrag == null) {
          throw new Error(`${row}: bubble host missing after drag`);
        }
        const docAfterDrag = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleAfterDrag = docAfterDrag.bubbles?.find((item) => item.id === bubbleId);
        if (row === "sidebar-body" || row === "bar-body") {
          const dxUnchanged = bubbleAfterDrag?.dx === baseline.dx;
          const dyUnchanged = bubbleAfterDrag?.dy === baseline.dy;
          expect(dxUnchanged && dyUnchanged, `${row}: dx/dy unchanged`).toBe(false);
        }
        if (row === "sidebar-edge-right" || row === "bar-edge-right") {
          expect(bubbleAfterDrag?.width, `${row}: doc width`).not.toBe(baseline.docWidth);
        }
        expect(
          screen.getByRole("button", { name: "取り消し" }).hasAttribute("disabled"),
          `${row}: undo after drag`,
        ).toBe(false);

        realPrimaryClick(screen.getByRole("button", { name: "取り消し" }));
        const hostAfterUndo = document.querySelector(
          `[data-bubble-id="${bubbleId}"]`,
        ) as HTMLElement | null;
        if (hostAfterUndo == null) {
          throw new Error(`${row}: bubble host missing after undo`);
        }
        expect(hostAfterUndo.style.left, `${row}: left after undo`).toBe(baseline.left);
        expect(hostAfterUndo.style.top, `${row}: top after undo`).toBe(baseline.top);
        expect(hostAfterUndo.style.width, `${row}: width after undo`).toBe(baseline.width);
        const docAfterUndo = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleAfterUndo = docAfterUndo.bubbles?.find((item) => item.id === bubbleId);
        expect(bubbleAfterUndo?.dx, `${row}: dx after undo`).toBe(baseline.dx);
        expect(bubbleAfterUndo?.dy, `${row}: dy after undo`).toBe(baseline.dy);
        expect(bubbleAfterUndo?.width, `${row}: doc width after undo`).toBe(baseline.docWidth);
        expect(JSON.stringify(bubbleAfterUndo?.target), `${row}: target after undo`).toBe(
          baseline.targetJson,
        );
        expect(
          screen.getByRole("button", { name: "取り消し" }).hasAttribute("disabled"),
          `${row}: undo disabled after one undo`,
        ).toBe(true);

        const docSecondRead = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleSecondRead = docSecondRead.bubbles?.find((item) => item.id === bubbleId);
        expect(bubbleSecondRead?.dx, `${row}: dx second read`).toBe(baseline.dx);
        expect(bubbleSecondRead?.dy, `${row}: dy second read`).toBe(baseline.dy);
        expect(bubbleSecondRead?.width, `${row}: doc width second read`).toBe(baseline.docWidth);
        expect(JSON.stringify(bubbleSecondRead?.target), `${row}: target second read`).toBe(
          baseline.targetJson,
        );
        expect(hostAfterUndo.style.left, `${row}: left second read`).toBe(baseline.left);
        expect(hostAfterUndo.style.top, `${row}: top second read`).toBe(baseline.top);
        expect(hostAfterUndo.style.width, `${row}: width second read`).toBe(baseline.width);
      } finally {
        cleanup();
      }
    }
  }, 180000);

  it("speechBubble_pressDragReleaseStillMoves", async () => {
    const jsonPath = "/tmp/sbi/press-drag-release-still-moves.json";
    await mountForSpeechBubblePlace("predecessor", jsonPath);
    const bubble = document.querySelector(
      `[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`,
    ) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.pointerDown(body, {
      clientX: 80,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerMove(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      buttons: 1,
      pointerId: 2,
      bubbles: true,
    });
    fireEvent.pointerUp(body, {
      clientX: 83,
      clientY: 80,
      button: 0,
      pointerId: 2,
      bubbles: true,
    });
    expect(bubble.style.left).toBe("213px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_LINK_PRED_BUBBLE);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
    expect(moved?.width).toBe(140);
  }, 120000);
});
