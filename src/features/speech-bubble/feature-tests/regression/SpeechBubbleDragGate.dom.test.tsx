// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { flushSync } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../../model/bubbles";
import {
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SET_VIEW,
} from "../../../mcp/model/mcpToolNames";
import { parseScheduleText } from "../../../schedule-file/model/parseScheduleText";
import type { ScheduleDocument } from "../../../../core/schedule/types";
import {
  CHART_BAR_BUBBLE,
  lastMcpReplyText,
  readCurrentScheduleDocument,
  runMcpTool,
  scheduleJsonFilteredBarBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CHILD,
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
  scheduleJsonPredecessorBubbleChain,
} from "../../test/chartLinkBubblesAppHarness";
import {
  CHART_MS_BUBBLE,
  scheduleJsonMilestoneBubble,
} from "../../test/chartMilestoneBubblesAppHarness";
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
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";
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

describe("SpeechBubbleDragGate", () => {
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
});
