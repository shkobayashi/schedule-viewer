// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { flushSync } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import {
  MCP_TOOL_EXPLAIN_OVERLAY,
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
  CHART_LINK_CHILD,
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_A,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
  scheduleJsonPredecessorBubbleChain,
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
  pressKey,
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
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";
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
  ["interaction_sidebar_expanded_unselected_part4ContextMenu", "sidebar", "expanded", "unselected", false],
  ["interaction_sidebar_expanded_unselected_linkMode_part4ContextMenu", "sidebar", "expanded", "unselected", true],
  ["interaction_sidebar_expanded_selected_part4ContextMenu", "sidebar", "expanded", "selected", false],
  ["interaction_sidebar_expanded_selected_linkMode_part4ContextMenu", "sidebar", "expanded", "selected", true],
  ["interaction_sidebar_collapsed_unselected_part4ContextMenu", "sidebar", "collapsed", "unselected", false],
  ["interaction_sidebar_collapsed_unselected_linkMode_part4ContextMenu", "sidebar", "collapsed", "unselected", true],
  ["interaction_sidebar_collapsed_selected_part4ContextMenu", "sidebar", "collapsed", "selected", false],
  ["interaction_sidebar_collapsed_selected_linkMode_part4ContextMenu", "sidebar", "collapsed", "selected", true],
  ["interaction_bar_expanded_unselected_part4ContextMenu", "bar", "expanded", "unselected", false],
  ["interaction_bar_expanded_unselected_linkMode_part4ContextMenu", "bar", "expanded", "unselected", true],
  ["interaction_bar_expanded_selected_part4ContextMenu", "bar", "expanded", "selected", false],
  ["interaction_bar_expanded_selected_linkMode_part4ContextMenu", "bar", "expanded", "selected", true],
  ["interaction_bar_collapsed_unselected_part4ContextMenu", "bar", "collapsed", "unselected", false],
  ["interaction_bar_collapsed_unselected_linkMode_part4ContextMenu", "bar", "collapsed", "unselected", true],
  ["interaction_bar_collapsed_selected_part4ContextMenu", "bar", "collapsed", "selected", false],
  ["interaction_bar_collapsed_selected_linkMode_part4ContextMenu", "bar", "collapsed", "selected", true],
  ["interaction_milestone_expanded_unselected_part4ContextMenu", "milestone", "expanded", "unselected", false],
  ["interaction_milestone_expanded_unselected_linkMode_part4ContextMenu", "milestone", "expanded", "unselected", true],
  ["interaction_milestone_expanded_selected_part4ContextMenu", "milestone", "expanded", "selected", false],
  ["interaction_milestone_expanded_selected_linkMode_part4ContextMenu", "milestone", "expanded", "selected", true],
  ["interaction_milestone_collapsed_unselected_part4ContextMenu", "milestone", "collapsed", "unselected", false],
  ["interaction_milestone_collapsed_unselected_linkMode_part4ContextMenu", "milestone", "collapsed", "unselected", true],
  ["interaction_milestone_collapsed_selected_part4ContextMenu", "milestone", "collapsed", "selected", false],
  ["interaction_milestone_collapsed_selected_linkMode_part4ContextMenu", "milestone", "collapsed", "selected", true],
  ["interaction_predecessor_expanded_unselected_part4ContextMenu", "predecessor", "expanded", "unselected", false],
  ["interaction_predecessor_expanded_unselected_linkMode_part4ContextMenu", "predecessor", "expanded", "unselected", true],
  ["interaction_predecessor_expanded_selected_part4ContextMenu", "predecessor", "expanded", "selected", false],
  ["interaction_predecessor_expanded_selected_linkMode_part4ContextMenu", "predecessor", "expanded", "selected", true],
  ["interaction_predecessor_collapsed_unselected_part4ContextMenu", "predecessor", "collapsed", "unselected", false],
  ["interaction_predecessor_collapsed_unselected_linkMode_part4ContextMenu", "predecessor", "collapsed", "unselected", true],
  ["interaction_predecessor_collapsed_selected_part4ContextMenu", "predecessor", "collapsed", "selected", false],
  ["interaction_predecessor_collapsed_selected_linkMode_part4ContextMenu", "predecessor", "collapsed", "selected", true],
  ["interaction_connection_expanded_unselected_part4ContextMenu", "connection", "expanded", "unselected", false],
  ["interaction_connection_expanded_unselected_linkMode_part4ContextMenu", "connection", "expanded", "unselected", true],
  ["interaction_connection_expanded_selected_part4ContextMenu", "connection", "expanded", "selected", false],
  ["interaction_connection_expanded_selected_linkMode_part4ContextMenu", "connection", "expanded", "selected", true],
  ["interaction_connection_collapsed_unselected_part4ContextMenu", "connection", "collapsed", "unselected", false],
  ["interaction_connection_collapsed_unselected_linkMode_part4ContextMenu", "connection", "collapsed", "unselected", true],
  ["interaction_connection_collapsed_selected_part4ContextMenu", "connection", "collapsed", "selected", false],
  ["interaction_connection_collapsed_selected_linkMode_part4ContextMenu", "connection", "collapsed", "selected", true],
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

// jsdom は pointerup 中に window.event を置かず離散更新を flush しないため、本番の WebKit と違い
// pointerup が先に drag を消してしまう。このラッパで event を載せて flushSync し、選択確定が
// finishBoxDrag の登録解除より先に走る WebKit 相当の順序を再現する。
function installWebKitPointerUpCheckpoint(): () => void {
  const origAdd = window.addEventListener.bind(window);
  const origRemove = window.removeEventListener.bind(window);
  const wrapped = new Map<EventListener, EventListener>();
  let inCheckpoint = false;
  window.addEventListener = ((
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ) => {
    if (type !== "pointerup" || typeof listener !== "function") {
      origAdd(type, listener, options);
      return;
    }
    const wrap: EventListener = (event) => {
      const view = window as Window & { event?: Event };
      const previous = view.event;
      view.event = event;
      try {
        listener.call(window, event);
        if (!inCheckpoint) {
          inCheckpoint = true;
          try {
            flushSync(() => {});
          } finally {
            inCheckpoint = false;
          }
        }
      } finally {
        view.event = previous;
      }
    };
    wrapped.set(listener, wrap);
    origAdd(type, wrap, options);
  }) as typeof window.addEventListener;
  window.removeEventListener = ((
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ) => {
    const wrap = typeof listener === "function" ? wrapped.get(listener) : undefined;
    origRemove(type, wrap ?? listener, options);
  }) as typeof window.removeEventListener;
  return () => {
    window.addEventListener = origAdd;
    window.removeEventListener = origRemove;
  };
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

function retargetRowCandidateCenterForDragGateTailRow(row: DragGateRow): {
  clientX: number;
  clientY: number;
} {
  const overlaySelector = tailOverlaySelectorForMountKey(mountKeyForDragGateRow(row));
  const overlay = document.querySelector(overlaySelector);
  if (!(overlay instanceof HTMLElement)) {
    throw new Error(`${row}: tail overlay missing: ${overlaySelector}`);
  }
  const candidate = overlay.querySelector("[data-retarget-row-id]");
  if (!(candidate instanceof HTMLElement)) {
    throw new Error(`${row}: retarget row candidate missing after pointerdown`);
  }
  const left = Number.parseFloat(candidate.style.left);
  const top = Number.parseFloat(candidate.style.top);
  const width = Number.parseFloat(candidate.style.width);
  const height = Number.parseFloat(candidate.style.height);
  if (![left, top, width, height].every((n) => Number.isFinite(n))) {
    throw new Error(
      `${row}: retarget row candidate style not numeric: left=${candidate.style.left} top=${candidate.style.top} width=${candidate.style.width} height=${candidate.style.height}`,
    );
  }
  const overlayRect = overlay.getBoundingClientRect();
  return {
    clientX: overlayRect.left + left + width / 2,
    clientY: overlayRect.top + top + height / 2,
  };
}

type DragGateSnapshot = {
  left: string;
  top: string;
  width: string;
  dx: number;
  dy: number;
  docWidth: number;
  undoDisabled: boolean;
  targetJson?: string;
};

async function recordDragGateSnapshot(
  host: HTMLElement,
  bubbleId: string,
  row: DragGateRow,
): Promise<DragGateSnapshot> {
  const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
  const bubble = doc.bubbles?.find((item) => item.id === bubbleId);
  if (bubble?.dx == null || bubble.dy == null || bubble.width == null) {
    throw new Error(`${row}: bubble dx/dy/width missing`);
  }
  const snapshot: DragGateSnapshot = {
    left: host.style.left,
    top: host.style.top,
    width: host.style.width,
    dx: bubble.dx,
    dy: bubble.dy,
    docWidth: bubble.width,
    undoDisabled: screen.getByRole("button", { name: "取り消し" }).hasAttribute("disabled"),
  };
  if (isDragGateTailRow(row)) {
    snapshot.targetJson = JSON.stringify(bubble.target);
  }
  return snapshot;
}

function expectDragGateUnchanged(
  row: DragGateRow,
  hostAfter: HTMLElement,
  bubbleAfter: { dx?: number; dy?: number; width?: number; target?: unknown } | undefined,
  snapshot: DragGateSnapshot,
) {
  expect(hostAfter.style.left, `${row}: left`).toBe(snapshot.left);
  expect(hostAfter.style.top, `${row}: top`).toBe(snapshot.top);
  expect(hostAfter.style.width, `${row}: width`).toBe(snapshot.width);
  expect(bubbleAfter?.dx, `${row}: dx`).toBe(snapshot.dx);
  expect(bubbleAfter?.dy, `${row}: dy`).toBe(snapshot.dy);
  expect(bubbleAfter?.width, `${row}: doc width`).toBe(snapshot.docWidth);
  expect(
    screen.getByRole("button", { name: "取り消し" }).hasAttribute("disabled"),
    `${row}: undo`,
  ).toBe(snapshot.undoDisabled);
  if (isDragGateTailRow(row)) {
    expect(JSON.stringify(bubbleAfter?.target), `${row}: target`).toBe(snapshot.targetJson);
    expect(document.querySelectorAll(".sidebar-bubble-tail-preview"), `${row}: tail preview`).toHaveLength(0);
  }
}

function leftEdgeHost(bubble: HTMLElement): HTMLElement {
  const edge = bubble.querySelector('[data-bubble-edge="left"]');
  if (!(edge instanceof HTMLElement)) throw new Error("left edge missing");
  return edge;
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

  it("interaction_sidebar_pointerDownResize", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-resize.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    const body = bubble.querySelector(".sidebar-bubble-body");
    if (!(body instanceof HTMLElement)) throw new Error("body missing");
    fireEvent.pointerDown(body, {
      buttons: 1, clientX: 80, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    fireEvent.pointerUp(body, { clientX: 80, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    const edge = rightEdgeHost(bubble);
    fireEvent.pointerDown(edge, {
      buttons: 1, clientX: 100, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(edge, {
      buttons: 1, clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("170px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.width).toBe(170);
    expect(after.bubbles?.[0]?.dx).toBe(12);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("interaction_sidebar_pointerDownMove", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-move.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    const body = bodyHost(bubble);
    fireEvent.pointerDown(body, {
      buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(body, {
      buttons: 1, clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(body, { clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(bubble.style.left).toBe("15px");
    expect(bubble.style.width).toBe("160px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(after.bubbles?.[0]?.width).toBe(160);
    expect(after.bubbles?.[0]?.dx).toBe(15);
    expect(after.bubbles?.[0]?.dy).toBe(-40);
  }, 15000);

  it("interaction_sidebar_pointerDownCapture", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-cap.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    fireEvent.pointerDown(bubble, {
      buttons: 1, clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("160px");
    fireEvent.pointerUp(bubble, { clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    expect(bubble.style.left).toBe("12px");
    expect(bubble.style.width).toBe("160px");
  }, 15000);

  it("interaction_bar_pointerDownResize", async () => {
    await mountApp({ path: "/tmp/sbi/bar-resize.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_BAR_BUBBLE);
    const edge = rightEdgeHost(bubble);
    fireEvent.pointerDown(edge, {
      buttons: 1, clientX: 100, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(edge, {
      buttons: 1, clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_BAR_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_bar_pointerDownMove", async () => {
    await mountApp({ path: "/tmp/sbi/bar-move.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.pointerDown(body, {
      buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(body, {
      buttons: 1, clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(body, { clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
    expect(bubble.style.left).toBe("367px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_BAR_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_bar_pointerDownCapture", async () => {
    await mountApp({ path: "/tmp/sbi/bar-cap.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    fireEvent.pointerDown(bubble, {
      buttons: 1, clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.width).toBe("140px");
    fireEvent.pointerUp(bubble, { clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
    expect(bubble.style.left).toBe("364px");
    expect(bubble.style.width).toBe("140px");
  }, 15000);

  it("interaction_milestone_pointerDownResize", async () => {
    await mountApp({ path: "/tmp/sbi/ms-resize.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_MS_BUBBLE);
    const edge = rightEdgeHost(bubble);
    fireEvent.pointerDown(edge, {
      buttons: 1, clientX: 100, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(edge, {
      buttons: 1, clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_MS_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_milestone_pointerDownMove", async () => {
    await mountApp({ path: "/tmp/sbi/ms-move.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.pointerDown(body, {
      buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(body, {
      buttons: 1, clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(body, { clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    await expectSelectedBubbleIds([CHART_MS_BUBBLE]);
    expect(bubble.style.left).toBe("152.5px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_MS_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_milestone_pointerDownCapture", async () => {
    await mountApp({ path: "/tmp/sbi/ms-cap.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    fireEvent.pointerDown(bubble, {
      buttons: 1, clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.width).toBe("140px");
    fireEvent.pointerUp(bubble, { clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([CHART_MS_BUBBLE]);
    expect(bubble.style.left).toBe("149.5px");
    expect(bubble.style.width).toBe("140px");
  }, 15000);

  it("interaction_predecessor_pointerDownResize", async () => {
    await mountApp({ path: "/tmp/sbi/pred-resize.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_LINK_PRED_BUBBLE);
    const edge = rightEdgeHost(bubble);
    fireEvent.pointerDown(edge, {
      buttons: 1, clientX: 100, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(edge, {
      buttons: 1, clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    expect(bubble.style.left).toBe("210px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_LINK_PRED_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_predecessor_pointerDownMove", async () => {
    await mountApp({ path: "/tmp/sbi/pred-move.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.pointerDown(body, {
      buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(body, {
      buttons: 1, clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(body, { clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    await expectSelectedBubbleIds([CHART_LINK_PRED_BUBBLE]);
    expect(bubble.style.left).toBe("213px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_LINK_PRED_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_predecessor_pointerDownCapture", async () => {
    await mountApp({ path: "/tmp/sbi/pred-cap.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    fireEvent.pointerDown(bubble, {
      buttons: 1, clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("210px");
    expect(bubble.style.width).toBe("140px");
    fireEvent.pointerUp(bubble, { clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([CHART_LINK_PRED_BUBBLE]);
    expect(bubble.style.left).toBe("210px");
    expect(bubble.style.width).toBe("140px");
  }, 15000);

  it("interaction_connection_pointerDownResize", async () => {
    await mountApp({ path: "/tmp/sbi/conn-resize.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_LINK_CONN_BUBBLE);
    const edge = rightEdgeHost(bubble);
    fireEvent.pointerDown(edge, {
      buttons: 1, clientX: 100, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(edge, {
      buttons: 1, clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.width).toBe("150px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_LINK_CONN_BUBBLE);
    expect(moved?.width).toBe(150);
    expect(moved?.dx).toBe(12);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_connection_pointerDownMove", async () => {
    await mountApp({ path: "/tmp/sbi/conn-move.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.pointerDown(body, {
      buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerMove(body, {
      buttons: 1, clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    fireEvent.pointerUp(body, { clientX: 83, clientY: 80, button: 0, pointerId: 2, bubbles: true });
    await expectSelectedBubbleIds([CHART_LINK_CONN_BUBBLE]);
    expect(bubble.style.left).toBe("202px");
    expect(bubble.style.width).toBe("140px");
    const after = await readCurrentScheduleDocument(mcpBridge, invoke);
    const moved = after.bubbles?.find((item) => item.id === CHART_LINK_CONN_BUBBLE);
    expect(moved?.width).toBe(140);
    expect(moved?.dx).toBe(15);
    expect(moved?.dy).toBe(-30);
  }, 15000);

  it("interaction_connection_pointerDownCapture", async () => {
    await mountApp({ path: "/tmp/sbi/conn-cap.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    fireEvent.pointerDown(bubble, {
      buttons: 1, clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.width).toBe("140px");
    fireEvent.pointerUp(bubble, { clientX: 20, clientY: 80, button: 0, pointerId: 1, bubbles: true });
    await expectSelectedBubbleIds([CHART_LINK_CONN_BUBBLE]);
    expect(bubble.style.left).toBe("199px");
    expect(bubble.style.width).toBe("140px");
  }, 15000);

  it("interaction_sidebar_clickSelects", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-click.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    realPrimaryClick(bodyHost(bubble));
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  }, 15000);

  it("interaction_sidebar_dblclickStartsEdit", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-dbl.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    fireEvent.doubleClick(bodyHost(bubble));
    await waitFor(() => {
      expect(within(bubble).queryByRole("textbox")).not.toBeNull();
    });
  }, 15000);

  it("interaction_sidebar_linkModeClickDoesNothing", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-link-click.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    await enterLinkMode();
    fireEvent.click(bodyHost(bubble));
    await expectSelectedBubbleIds([]);
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_bar_clickSelects", async () => {
    await mountApp({ path: "/tmp/sbi/bar-click.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    realPrimaryClick(bodyHost(bubble));
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
  }, 15000);

  it("interaction_bar_dblclickStartsEdit", async () => {
    await mountApp({ path: "/tmp/sbi/bar-dbl.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    fireEvent.doubleClick(bodyHost(bubble));
    await waitFor(() => {
      expect(within(bubble).queryByRole("textbox")).not.toBeNull();
    });
  }, 15000);

  it("interaction_bar_linkModeClickDoesNothing", async () => {
    await mountApp({ path: "/tmp/sbi/bar-link-click.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    await enterLinkMode();
    fireEvent.click(bodyHost(bubble));
    await expectSelectedBubbleIds([]);
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_milestone_clickSelects", async () => {
    await mountApp({ path: "/tmp/sbi/ms-click.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    realPrimaryClick(bodyHost(bubble));
    await expectSelectedBubbleIds([CHART_MS_BUBBLE]);
  }, 15000);

  it("interaction_milestone_dblclickStartsEdit", async () => {
    await mountApp({ path: "/tmp/sbi/ms-dbl.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    fireEvent.doubleClick(bodyHost(bubble));
    await waitFor(() => {
      expect(within(bubble).queryByRole("textbox")).not.toBeNull();
    });
  }, 15000);

  it("interaction_milestone_linkModeClickDoesNothing", async () => {
    await mountApp({ path: "/tmp/sbi/ms-link-click.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    await enterLinkMode();
    fireEvent.click(bodyHost(bubble));
    await expectSelectedBubbleIds([]);
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_predecessor_clickSelects", async () => {
    await mountApp({ path: "/tmp/sbi/pred-click.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    realPrimaryClick(bodyHost(bubble));
    await expectSelectedBubbleIds([CHART_LINK_PRED_BUBBLE]);
  }, 15000);

  it("interaction_predecessor_dblclickStartsEdit", async () => {
    await mountApp({ path: "/tmp/sbi/pred-dbl.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    fireEvent.doubleClick(bodyHost(bubble));
    await waitFor(() => {
      expect(within(bubble).queryByRole("textbox")).not.toBeNull();
    });
  }, 15000);

  it("interaction_predecessor_linkModeClickDoesNothing", async () => {
    await mountApp({ path: "/tmp/sbi/pred-link-click.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    await enterLinkMode();
    fireEvent.click(bodyHost(bubble));
    await expectSelectedBubbleIds([]);
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_connection_clickSelects", async () => {
    await mountApp({ path: "/tmp/sbi/conn-click.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    realPrimaryClick(bodyHost(bubble));
    await expectSelectedBubbleIds([CHART_LINK_CONN_BUBBLE]);
  }, 15000);

  it("interaction_connection_dblclickStartsEdit", async () => {
    await mountApp({ path: "/tmp/sbi/conn-dbl.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    fireEvent.doubleClick(bodyHost(bubble));
    await waitFor(() => {
      expect(within(bubble).queryByRole("textbox")).not.toBeNull();
    });
  }, 15000);

  it("interaction_connection_linkModeClickDoesNothing", async () => {
    await mountApp({ path: "/tmp/sbi/conn-link-click.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    await enterLinkMode();
    fireEvent.click(bodyHost(bubble));
    await expectSelectedBubbleIds([]);
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_sidebar_explanationToggleDblclickTogglesTwice", async () => {
    await mountApp(
      {
        path: "/tmp/sbi/sidebar-explanation-toggle-dblclick.json",
        contents: smokeScheduleJsonWithExistingBubble(),
      },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubbleHost = await waitFor(() => bubbleByText("既存の吹き出し"));
    await runMcpTool(mcpBridge, "explain_view", { taskIds: [TASK_DESIGN] });
    await waitFor(() => {
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument();
      within(bubbleHost).getByRole("button", { name: "吹き出しを畳む" });
    });
    const toggle = within(bubbleHost).getByRole("button", {
      name: "吹き出しを畳む",
    });
    await realDoubleClick(toggle, {
      afterFirstClick: async () => {
        await waitFor(() => {
          const flipped = within(document.body).getByRole("button", {
            name: "吹き出しを展開",
          });
          expect(flipped.getAttribute("data-bubble-id")).toBe(PRELOADED_BUBBLE_ID);
        });
      },
    });
    const restoredButton = await waitFor(() => {
      const host = document.querySelector(
        `[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
      ) as HTMLElement;
      expect(host.getAttribute("data-bubble-id")).toBe(PRELOADED_BUBBLE_ID);
      return within(host).getByRole("button", { name: "吹き出しを畳む" });
    });
    expect(restoredButton).toHaveAccessibleName("吹き出しを畳む");
    const bubbleHostAfter = document.querySelector(
      `[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`,
    ) as HTMLElement;
    expect(within(bubbleHostAfter).queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("説明を表示しています")).not.toBeInTheDocument();
  }, 20000);

  it("interaction_sidebar_toggleClickCollapses", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-toggle-click.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(PRELOADED_BUBBLE_ID);
    });
    const host = document.querySelector(`[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`) as HTMLElement;
    expect(within(host).queryByRole("textbox")).toBeNull();
  }, 15000);

  it("interaction_bar_toggleClickCollapses", async () => {
    await mountApp({ path: "/tmp/sbi/bar-toggle-click.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_BAR_BUBBLE);
    });
    const host = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    expect(within(host).queryByRole("textbox")).toBeNull();
  }, 15000);

  it("interaction_milestone_toggleClickCollapses", async () => {
    await mountApp({ path: "/tmp/sbi/ms-toggle-click.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_MS_BUBBLE);
    });
    const host = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    expect(within(host).queryByRole("textbox")).toBeNull();
  }, 15000);

  it("interaction_predecessor_toggleClickCollapses", async () => {
    await mountApp({ path: "/tmp/sbi/pred-toggle-click.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_LINK_PRED_BUBBLE);
    });
    const host = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    expect(within(host).queryByRole("textbox")).toBeNull();
  }, 15000);

  it("interaction_connection_toggleClickCollapses", async () => {
    await mountApp({ path: "/tmp/sbi/conn-toggle-click.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_LINK_CONN_BUBBLE);
    });
    const host = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    expect(within(host).queryByRole("textbox")).toBeNull();
  }, 15000);

  it.each([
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
  ])(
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

  it("interaction_sidebar_toggleDragDoesNotToggle", async () => {
    await mountApp({ path: "/tmp/sbi/sidebar-toggle-drag.json", contents: smokeScheduleJsonWithExistingBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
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
  }, 15000);

  it("interaction_bar_toggleDragDoesNotToggle", async () => {
    await mountApp({ path: "/tmp/sbi/bar-toggle-drag.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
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
  }, 15000);

  it("interaction_milestone_toggleDragDoesNotToggle", async () => {
    await mountApp({ path: "/tmp/sbi/ms-toggle-drag.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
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
  }, 15000);

  it("interaction_predecessor_toggleDragDoesNotToggle", async () => {
    await mountApp({ path: "/tmp/sbi/pred-toggle-drag.json", contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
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
  }, 15000);

  it("interaction_connection_toggleDragDoesNotToggle", async () => {
    await mountApp({ path: "/tmp/sbi/conn-toggle-drag.json", contents: scheduleJsonFilteredConnectionBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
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
  }, 15000);

  it("interaction_sidebar_collapsedMarkerMatchesSidebar", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-collapsed-marker.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(PRELOADED_BUBBLE_ID);
    });
    const marker = document.querySelector(
      `[data-bubble-id="${PRELOADED_BUBBLE_ID}"].sidebar-bubble-collapsed-marker`,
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
      const expanded = document.querySelector(`[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`) as HTMLElement;
      expect(within(expanded).getByRole("button", { name: "吹き出しを畳む" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_bar_collapsedMarkerMatchesSidebar", async () => {
    await mountApp(
      { path: "/tmp/sbi/bar-collapsed-marker.json", contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_BAR_BUBBLE);
    });
    const marker = document.querySelector(
      `[data-bubble-id="${CHART_BAR_BUBBLE}"].sidebar-bubble-collapsed-marker`,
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
      const expanded = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
      expect(within(expanded).getByRole("button", { name: "吹き出しを畳む" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_milestone_collapsedMarkerMatchesSidebar", async () => {
    await mountApp(
      { path: "/tmp/sbi/ms-collapsed-marker.json", contents: scheduleJsonMilestoneBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_MS_BUBBLE);
    });
    const marker = document.querySelector(
      `[data-bubble-id="${CHART_MS_BUBBLE}"].sidebar-bubble-collapsed-marker`,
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
      const expanded = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
      expect(within(expanded).getByRole("button", { name: "吹き出しを畳む" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_predecessor_collapsedMarkerMatchesSidebar", async () => {
    await mountApp(
      { path: "/tmp/sbi/pred-collapsed-marker.json", contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_LINK_PRED_BUBBLE);
    });
    const marker = document.querySelector(
      `[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"].sidebar-bubble-collapsed-marker`,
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
      const expanded = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
      expect(within(expanded).getByRole("button", { name: "吹き出しを畳む" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_connection_collapsedMarkerMatchesSidebar", async () => {
    await mountApp(
      { path: "/tmp/sbi/conn-collapsed-marker.json", contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    fireEvent.click(within(bubble).getByRole("button", { name: "吹き出しを畳む" }));
    await waitFor(() => {
      const expand = within(document.body).getByRole("button", { name: "吹き出しを展開" });
      expect(expand.getAttribute("data-bubble-id")).toBe(CHART_LINK_CONN_BUBBLE);
    });
    const marker = document.querySelector(
      `[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"].sidebar-bubble-collapsed-marker`,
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
      const expanded = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
      expect(within(expanded).getByRole("button", { name: "吹き出しを畳む" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_sidebar_edgeDblclickSelectsOnly", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-edge-dbl.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    await realDoubleClick(leftEdgeHost(bubble));
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  }, 15000);

  it("interaction_bar_edgeDblclickSelectsOnly", async () => {
    await mountApp({ path: "/tmp/sbi/bar-edge-dbl.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    await realDoubleClick(leftEdgeHost(bubble));
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
  }, 15000);

  it("interaction_milestone_edgeDblclickSelectsOnly", async () => {
    await mountApp({ path: "/tmp/sbi/ms-edge-dbl.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    await realDoubleClick(leftEdgeHost(bubble));
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    await expectSelectedBubbleIds([CHART_MS_BUBBLE]);
  }, 15000);

  it("interaction_predecessor_edgeDblclickSelectsOnly", async () => {
    await mountApp(
      { path: "/tmp/sbi/pred-edge-dbl.json", contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    await realDoubleClick(leftEdgeHost(bubble));
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    await expectSelectedBubbleIds([CHART_LINK_PRED_BUBBLE]);
  }, 15000);

  it("interaction_connection_edgeDblclickSelectsOnly", async () => {
    await mountApp(
      { path: "/tmp/sbi/conn-edge-dbl.json", contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    await realDoubleClick(leftEdgeHost(bubble));
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    await expectSelectedBubbleIds([CHART_LINK_CONN_BUBBLE]);
  }, 15000);

  it("interaction_sidebar_tailDblclickSelectsOnly", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-tail-dbl.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    await selectBody(bubble, PRELOADED_BUBBLE_ID);
    const tail = gestureTargetForDragGateRow("sidebar-tail", bubble, PRELOADED_BUBBLE_ID);
    await realDoubleClick(tail, { clientX: 80, clientY: 80 });
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
  }, 15000);

  it("interaction_bar_tailDblclickSelectsOnly", async () => {
    await mountApp({ path: "/tmp/sbi/bar-tail-dbl.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_BAR_BUBBLE);
    const tail = gestureTargetForDragGateRow("bar-tail", bubble, CHART_BAR_BUBBLE);
    await realDoubleClick(tail, realPrimaryClickClientForDragGateTailGesture("bar-tail", tail));
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
  }, 15000);

  it("interaction_milestone_tailDblclickSelectsOnly", async () => {
    await mountApp({ path: "/tmp/sbi/ms-tail-dbl.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_MS_BUBBLE);
    const tail = gestureTargetForDragGateRow("milestone-tail", bubble, CHART_MS_BUBBLE);
    await realDoubleClick(
      tail,
      realPrimaryClickClientForDragGateTailGesture("milestone-tail", tail),
    );
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    await expectSelectedBubbleIds([CHART_MS_BUBBLE]);
  }, 15000);

  it("interaction_predecessor_tailDblclickSelectsOnly", async () => {
    await mountApp(
      { path: "/tmp/sbi/pred-tail-dbl.json", contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_LINK_PRED_BUBBLE);
    const tail = gestureTargetForDragGateRow("predecessor-tail", bubble, CHART_LINK_PRED_BUBBLE);
    await realDoubleClick(
      tail,
      realPrimaryClickClientForDragGateTailGesture("predecessor-tail", tail),
    );
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    await expectSelectedBubbleIds([CHART_LINK_PRED_BUBBLE]);
  }, 15000);

  it("interaction_connection_tailDblclickSelectsOnly", async () => {
    await mountApp(
      { path: "/tmp/sbi/conn-tail-dbl.json", contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    await selectBody(bubble, CHART_LINK_CONN_BUBBLE);
    const tail = gestureTargetForDragGateRow("connection-tail", bubble, CHART_LINK_CONN_BUBBLE);
    await realDoubleClick(
      tail,
      realPrimaryClickClientForDragGateTailGesture("connection-tail", tail),
    );
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    await expectSelectedBubbleIds([CHART_LINK_CONN_BUBBLE]);
  }, 15000);

  it("interaction_sidebar_outsideDblclickDoesNotStartEdit", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-outside-dbl.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    try {
      await realDoubleClick(outside, { clientX: 10, clientY: 10 });
    } finally {
      outside.remove();
    }
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_bar_outsideDblclickDoesNotStartEdit", async () => {
    await mountApp({ path: "/tmp/sbi/bar-outside-dbl.json", contents: scheduleJsonFilteredBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`) as HTMLElement;
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    try {
      await realDoubleClick(outside, { clientX: 10, clientY: 10 });
    } finally {
      outside.remove();
    }
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_milestone_outsideDblclickDoesNotStartEdit", async () => {
    await mountApp({ path: "/tmp/sbi/ms-outside-dbl.json", contents: scheduleJsonMilestoneBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`) as HTMLElement;
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    try {
      await realDoubleClick(outside, { clientX: 10, clientY: 10 });
    } finally {
      outside.remove();
    }
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_predecessor_outsideDblclickDoesNotStartEdit", async () => {
    await mountApp(
      { path: "/tmp/sbi/pred-outside-dbl.json", contents: scheduleJsonFilteredPredecessorBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`) as HTMLElement;
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    try {
      await realDoubleClick(outside, { clientX: 10, clientY: 10 });
    } finally {
      outside.remove();
    }
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_connection_outsideDblclickDoesNotStartEdit", async () => {
    await mountApp(
      { path: "/tmp/sbi/conn-outside-dbl.json", contents: scheduleJsonFilteredConnectionBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`) as HTMLElement;
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    try {
      await realDoubleClick(outside, { clientX: 10, clientY: 10 });
    } finally {
      outside.remove();
    }
    expect(within(bubble).queryByRole("textbox")).toBeNull();
    expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
  }, 15000);

  it("interaction_sidebar_contextMenuOpensBubbleMenu", async () => {
    await mountApp(
      { path: "/tmp/sbi/sidebar-ctx.json", contents: smokeScheduleJsonWithExistingBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const bubble = await waitFor(() => bubbleByText("既存の吹き出し"));
    const body = bodyHost(bubble);
    fireEvent.contextMenu(body, { bubbles: true, clientX: 120, clientY: 140 });
    await expectSelectedBubbleIds([PRELOADED_BUBBLE_ID]);
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_bar_contextMenuOpensBubbleMenu", async () => {
    await mountApp(
      { path: "/tmp/sbi/bar-ctx.json", contents: scheduleJsonFilteredBarBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    const bubble = document.querySelector(
      `[data-bubble-id="${CHART_BAR_BUBBLE}"]`,
    ) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.contextMenu(body, { bubbles: true, clientX: 120, clientY: 140 });
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_milestone_contextMenuOpensBubbleMenu", async () => {
    await mountApp(
      { path: "/tmp/sbi/ms-ctx.json", contents: scheduleJsonMilestoneBubble() },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    const bubble = document.querySelector(
      `[data-bubble-id="${CHART_MS_BUBBLE}"]`,
    ) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.contextMenu(body, { bubbles: true, clientX: 120, clientY: 140 });
    await expectSelectedBubbleIds([CHART_MS_BUBBLE]);
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_predecessor_contextMenuOpensBubbleMenu", async () => {
    await mountApp(
      {
        path: "/tmp/sbi/pred-ctx.json",
        contents: scheduleJsonFilteredPredecessorBubble(),
      },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(
      `[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`,
    ) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.contextMenu(body, { bubbles: true, clientX: 120, clientY: 140 });
    await expectSelectedBubbleIds([CHART_LINK_PRED_BUBBLE]);
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
    });
  }, 15000);

  it("interaction_connection_contextMenuOpensBubbleMenu", async () => {
    await mountApp(
      {
        path: "/tmp/sbi/conn-ctx.json",
        contents: scheduleJsonFilteredConnectionBubble(),
      },
      invoke,
    );
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    const bubble = document.querySelector(
      `[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`,
    ) as HTMLElement;
    const body = bodyHost(bubble);
    fireEvent.contextMenu(body, { bubbles: true, clientX: 120, clientY: 140 });
    await expectSelectedBubbleIds([CHART_LINK_CONN_BUBBLE]);
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "削除" })).toBeTruthy();
    });
  }, 15000);

  it.each(PART4_CONTEXT_MENU_CASES)(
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

  it.each([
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
  ])(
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

  const DRAG_GATE_ROWS: DragGateRow[] = [
    "sidebar-body",
    "bar-body",
    "milestone-body",
    "predecessor-body",
    "connection-body",
    "bubble-attached-body",
    "sidebar-tail",
    "bar-tail",
    "milestone-tail",
    "predecessor-tail",
    "connection-tail",
    "sidebar-edge-left",
    "sidebar-edge-right",
    "bar-edge-left",
    "bar-edge-right",
  ];

  it("speechBubble_webkitFlushThenButtons1MoveDoesNotDrag", async () => {
    for (const row of DRAG_GATE_ROWS) {
      const mountKey = mountKeyForDragGateRow(row);
      const bubbleId = bubbleIdForClickThenMoveRow(mountKey);
      const jsonPath = `/tmp/sbi/webkit-flush-buttons1-move-${row}.json`;
      const restoreCheckpoint = installWebKitPointerUpCheckpoint();
      try {
        await mountForClickThenButtons0MoveRow(mountKey, jsonPath);
        const host = await bubbleHostForClickThenMoveRow(mountKey, bubbleId);
        if (isDragGateEdgeRow(row) || isDragGateTailRow(row)) {
          realPrimaryClick(bodyHost(host), { clientX: 80, clientY: 80 });
          await expectSelectedBubbleIds([bubbleId]);
        }
        const snapshot = await recordDragGateSnapshot(host, bubbleId, row);
        const target = gestureTargetForDragGateRow(row, host, bubbleId);

        const tailGestureClick = isDragGateTailRow(row)
          ? realPrimaryClickClientForDragGateTailGesture(row, target)
          : { clientX: 80, clientY: 80 };
        realPrimaryClick(target, tailGestureClick);
        fireEvent.pointerMove(target, {
          bubbles: true,
          button: -1,
          buttons: 1,
          pointerId: 1,
          pointerType: "mouse",
          clientX: 110,
          clientY: 96,
        });

        const hostAfter = document.querySelector(
          `[data-bubble-id="${bubbleId}"]`,
        ) as HTMLElement | null;
        if (hostAfter == null) {
          throw new Error(`${row}: bubble host missing after move`);
        }
        const docAfter = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleAfter = docAfter.bubbles?.find((item) => item.id === bubbleId);
        expectDragGateUnchanged(row, hostAfter, bubbleAfter, snapshot);
      } finally {
        cleanup();
        restoreCheckpoint();
      }
    }
  }, 180000);

  it("speechBubble_pointerCancelAfterMoveDoesNotCommit", async () => {
    for (const row of DRAG_GATE_ROWS) {
      const mountKey = mountKeyForDragGateRow(row);
      const bubbleId = bubbleIdForClickThenMoveRow(mountKey);
      const jsonPath = `/tmp/sbi/pointer-cancel-after-move-${row}.json`;
      try {
        await mountForClickThenButtons0MoveRow(mountKey, jsonPath);
        const host = await bubbleHostForClickThenMoveRow(mountKey, bubbleId);
        if (isDragGateEdgeRow(row) || isDragGateTailRow(row)) {
          realPrimaryClick(bodyHost(host), { clientX: 80, clientY: 80 });
          await expectSelectedBubbleIds([bubbleId]);
        }
        const snapshot = await recordDragGateSnapshot(host, bubbleId, row);
        const target = gestureTargetForDragGateRow(row, host, bubbleId);

        fireEvent.pointerDown(target, {
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerId: 1,
          pointerType: "mouse",
          clientX: 80,
          clientY: 80,
        });
        const moveClient = isDragGateTailRow(row)
          ? retargetRowCandidateCenterForDragGateTailRow(row)
          : { clientX: 110, clientY: 96 };
        fireEvent.pointerMove(target, {
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerId: 1,
          pointerType: "mouse",
          clientX: moveClient.clientX,
          clientY: moveClient.clientY,
        });
        fireEvent.pointerCancel(window, {
          bubbles: true,
          pointerId: 1,
        });

        const hostAfter = document.querySelector(
          `[data-bubble-id="${bubbleId}"]`,
        ) as HTMLElement | null;
        if (hostAfter == null) {
          throw new Error(`${row}: bubble host missing after cancel`);
        }
        const docAfter = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleAfter = docAfter.bubbles?.find((item) => item.id === bubbleId);
        expectDragGateUnchanged(row, hostAfter, bubbleAfter, snapshot);
      } finally {
        cleanup();
      }
    }
  }, 180000);

  it("speechBubble_lostPointerCaptureAfterMoveDoesNotCommit", async () => {
    for (const row of DRAG_GATE_ROWS) {
      const mountKey = mountKeyForDragGateRow(row);
      const bubbleId = bubbleIdForClickThenMoveRow(mountKey);
      const jsonPath = `/tmp/sbi/lost-pointer-capture-after-move-${row}.json`;
      try {
        await mountForClickThenButtons0MoveRow(mountKey, jsonPath);
        const host = await bubbleHostForClickThenMoveRow(mountKey, bubbleId);
        if (isDragGateEdgeRow(row) || isDragGateTailRow(row)) {
          realPrimaryClick(bodyHost(host), { clientX: 80, clientY: 80 });
          await expectSelectedBubbleIds([bubbleId]);
        }
        const snapshot = await recordDragGateSnapshot(host, bubbleId, row);
        const target = gestureTargetForDragGateRow(row, host, bubbleId);

        fireEvent.pointerDown(target, {
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerId: 1,
          pointerType: "mouse",
          clientX: 80,
          clientY: 80,
        });
        const moveClientLost = isDragGateTailRow(row)
          ? retargetRowCandidateCenterForDragGateTailRow(row)
          : { clientX: 110, clientY: 96 };
        fireEvent.pointerMove(target, {
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerId: 1,
          pointerType: "mouse",
          clientX: moveClientLost.clientX,
          clientY: moveClientLost.clientY,
        });
        window.dispatchEvent(
          new PointerEvent("lostpointercapture", {
            bubbles: true,
            pointerId: 1,
            pointerType: "mouse",
          }),
        );

        const hostAfter = document.querySelector(
          `[data-bubble-id="${bubbleId}"]`,
        ) as HTMLElement | null;
        if (hostAfter == null) {
          throw new Error(`${row}: bubble host missing after lost capture`);
        }
        const docAfter = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleAfter = docAfter.bubbles?.find((item) => item.id === bubbleId);
        expectDragGateUnchanged(row, hostAfter, bubbleAfter, snapshot);
      } finally {
        cleanup();
      }
    }
  }, 180000);

  it("speechBubble_buttons0MoveWithoutPointerUpDoesNotDrag", async () => {
    for (const row of DRAG_GATE_ROWS) {
      const mountKey = mountKeyForDragGateRow(row);
      const bubbleId = bubbleIdForClickThenMoveRow(mountKey);
      const jsonPath = `/tmp/sbi/buttons0-move-no-pointerup-${row}.json`;
      try {
        await mountForClickThenButtons0MoveRow(mountKey, jsonPath);
        const host = await bubbleHostForClickThenMoveRow(mountKey, bubbleId);
        if (isDragGateEdgeRow(row)) {
          realPrimaryClick(bodyHost(host), { clientX: 80, clientY: 80 });
          await expectSelectedBubbleIds([bubbleId]);
        }
        const snapshot = await recordDragGateSnapshot(host, bubbleId, row);
        const target = gestureTargetForDragGateRow(row, host, bubbleId);

        fireEvent.pointerDown(target, {
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerId: 1,
          pointerType: "mouse",
          clientX: 80,
          clientY: 80,
        });
        fireEvent.pointerMove(target, {
          bubbles: true,
          button: -1,
          buttons: 0,
          pointerId: 1,
          pointerType: "mouse",
          clientX: 110,
          clientY: 96,
        });

        const hostAfter = document.querySelector(
          `[data-bubble-id="${bubbleId}"]`,
        ) as HTMLElement | null;
        if (hostAfter == null) {
          throw new Error(`${row}: bubble host missing after move`);
        }
        const docAfter = await readCurrentScheduleDocument(mcpBridge, invoke);
        const bubbleAfter = docAfter.bubbles?.find((item) => item.id === bubbleId);
        expectDragGateUnchanged(row, hostAfter, bubbleAfter, snapshot);
      } finally {
        cleanup();
      }
    }
  }, 180000);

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
