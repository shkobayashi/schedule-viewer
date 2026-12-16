// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import {
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SELECTED_TASKS,
  MCP_TOOL_SET_VIEW,
} from "../model/mcpToolNames";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import type { ScheduleDocument, ScheduleId, SpeechBubble, Task } from "../model/types";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";
import {
  CHART_BAR_BUBBLE,
  CHART_BAR_TASK_A,
  CHART_BAR_TASK_B,
  lastMcpReplyText,
  readCurrentScheduleDocument,
  runMcpTool,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_A,
  CHART_LINK_TASK_B,
  CHART_LINK_TASK_C,
} from "../test/chartLinkBubblesAppHarness";
import {
  CHART_MS_BUBBLE,
  CHART_MS_TASK,
  msBubble,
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
  realDoubleClick,
} from "../test/appDomMount";
import { seedRegressionCatalogs } from "../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";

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

const PRELOADED_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";
const SIDEBAR_BUBBLE_B = "f1000001-0000-4000-8000-000000000098";
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";
const BAR_BUBBLE_B = "a1000001-0000-4000-8000-000000000099";
const MS_BUBBLE_B = "a2000001-0000-4000-8000-000000000099";
const PRED_BUBBLE_B = "a1000002-0000-4000-8000-000000000011";
const CONN_BUBBLE_B = "a1000002-0000-4000-8000-000000000012";
const CHART_BODY_XY = { clientX: 80, clientY: 80 };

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

// milestone は同一マウントで chart-milestone オーバーレイに2件が安定して出ず、
// ChartMilestoneBubbles.chrome.test.tsx 側で二件目を扱う。ここでは place から外す。
const PLACES = ["sidebar", "bar", "connection"] as const;
type SpeechBubblePlace = (typeof PLACES)[number];

function bubbleIdsForPlace(place: SpeechBubblePlace): { first: string; second: string } {
  switch (place) {
    case "sidebar":
      return { first: PRELOADED_BUBBLE_ID, second: SIDEBAR_BUBBLE_B };
    case "bar":
      return { first: CHART_BAR_BUBBLE, second: BAR_BUBBLE_B };
    case "milestone":
      return { first: CHART_MS_BUBBLE, second: MS_BUBBLE_B };
    case "predecessor":
      return { first: CHART_LINK_PRED_BUBBLE, second: PRED_BUBBLE_B };
    case "connection":
      return { first: CHART_LINK_CONN_BUBBLE, second: CONN_BUBBLE_B };
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

function taskIdForPlace(place: SpeechBubblePlace): ScheduleId {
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

function realClick(
  target: Element,
  init: Partial<PointerEventInit & MouseEventInit> = {},
) {
  const base = {
    button: 0,
    pointerId: 1,
    bubbles: true,
    clientX: 80,
    clientY: 80,
    ...init,
  };
  fireEvent.pointerDown(target, base);
  fireEvent.pointerUp(target, base);
  fireEvent.click(target, {
    button: 0,
    bubbles: true,
    clientX: base.clientX,
    clientY: base.clientY,
    ...init,
  });
}

function bodyHost(bubble: HTMLElement): HTMLElement {
  const body = bubble.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("body missing");
  return body;
}

function rightEdgeHost(bubble: HTMLElement): HTMLElement {
  const edge = bubble.querySelector('.sidebar-bubble-edge-hit[data-bubble-edge="right"]');
  if (!(edge instanceof HTMLElement)) throw new Error("right edge missing");
  return edge;
}

async function tailHit(bubbleId: string): Promise<Element> {
  return waitFor(() => {
    const hit = document.querySelector(
      `.sidebar-bubble-tail-hit[data-bubble-id="${bubbleId}"]`,
    );
    if (hit == null) throw new Error("tail hit missing");
    return hit;
  });
}

function makeTask(id: string, name: string, extra?: Partial<Task>): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    ...extra,
  };
}

function smokeScheduleJsonWithTwoSidebarBubbles(): string {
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
    {
      id: SIDEBAR_BUBBLE_B,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right", ratio: 0.3 },
      dx: 220,
      dy: -60,
      width: 160,
      text: "二件目の吹き出し",
    },
  ];
  return JSON.stringify(doc);
}

function scheduleJsonTwoBarBubbles(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "bar-two",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000001",
            name: "G",
            tasks: [makeTask(CHART_BAR_TASK_A, "設計"), makeTask(CHART_BAR_TASK_B, "実装")],
          },
        ],
      },
    ],
    bubbles: [
      {
        id: CHART_BAR_BUBBLE,
        target: { kind: "bar", id: CHART_BAR_TASK_A },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -30,
        width: 140,
        text: "バー吹き出し",
      },
      {
        id: BAR_BUBBLE_B,
        target: { kind: "bar", id: CHART_BAR_TASK_B },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -30,
        width: 140,
        text: "バー吹き出し二",
      },
    ],
  };
  return documentToJsonString(doc);
}

function scheduleJsonTwoMilestoneBubbles(): string {
  const parsed = parseScheduleText(scheduleJsonMilestoneBubble());
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = structuredClone(parsed.document) as ScheduleDocument;
  const first = doc.bubbles?.[0];
  if (first == null) throw new Error("first milestone bubble missing");
  doc.bubbles = [
    ...(doc.bubbles ?? []),
    {
      id: MS_BUBBLE_B,
      target: first.target,
      attach: first.attach,
      dx: 80,
      dy: first.dy,
      width: first.width,
      text: "二件目の吹き出し",
    },
  ];
  return documentToJsonString(doc);
}

function scheduleJsonTwoPredecessorBubbles(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "pred-two",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000002-0000-4000-8000-000000000001",
        name: "C",
        groups: [
          {
            id: "d1000002-0000-4000-8000-000000000001",
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計", { end: "2026-04-05" }),
              makeTask(CHART_LINK_TASK_B, "実装", {
                start: "2026-04-06",
                end: "2026-04-12",
                predecessors: [CHART_LINK_TASK_A],
              }),
              makeTask(CHART_LINK_TASK_C, "検証", {
                start: "2026-04-02",
                end: "2026-04-04",
                predecessors: [CHART_LINK_TASK_A],
              }),
            ],
          },
        ],
      },
    ],
    bubbles: [
      {
        id: CHART_LINK_PRED_BUBBLE,
        target: { kind: "predecessor", id: CHART_LINK_TASK_B, peer: CHART_LINK_TASK_A },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -30,
        width: 140,
        text: "前後線吹き出し",
      },
      {
        id: PRED_BUBBLE_B,
        target: { kind: "predecessor", id: CHART_LINK_TASK_C, peer: CHART_LINK_TASK_A },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -30,
        width: 140,
        text: "前後線吹き出し二",
      },
    ],
  };
  return documentToJsonString(doc);
}

function scheduleJsonTwoConnectionBubbles(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "conn-two",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000002-0000-4000-8000-000000000001",
        name: "C",
        groups: [
          {
            id: "d1000002-0000-4000-8000-000000000001",
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計", { end: "2026-04-05" }),
              makeTask(CHART_LINK_TASK_B, "実装", {
                start: "2026-04-06",
                end: "2026-04-12",
              }),
              makeTask(CHART_LINK_TASK_C, "検証", {
                start: "2026-04-02",
                end: "2026-04-04",
              }),
            ],
          },
        ],
      },
    ],
    connections: [
      { label: "関係", taskIds: [CHART_LINK_TASK_A, CHART_LINK_TASK_C] as [string, string] },
      { label: "関係2", taskIds: [CHART_LINK_TASK_A, CHART_LINK_TASK_B] as [string, string] },
    ],
    bubbles: [
      {
        id: CHART_LINK_CONN_BUBBLE,
        target: {
          kind: "connection",
          id: CHART_LINK_TASK_A,
          peer: CHART_LINK_TASK_C,
        },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -30,
        width: 140,
        text: "繋がり吹き出し",
      },
      {
        id: CONN_BUBBLE_B,
        target: {
          kind: "connection",
          id: CHART_LINK_TASK_A,
          peer: CHART_LINK_TASK_B,
        },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -30,
        width: 140,
        text: "繋がり吹き出し二",
      },
    ],
  };
  return documentToJsonString(doc);
}

function scheduleJsonTwoTasksNoBubbles(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "two-tasks",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000001",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000001",
            name: "G",
            tasks: [
              makeTask(CHART_BAR_TASK_A, "設計", { start: "2026-04-01", end: "2026-04-10" }),
              makeTask(CHART_BAR_TASK_B, "実装", { start: "2026-04-06", end: "2026-04-12" }),
            ],
          },
        ],
      },
    ],
    bubbles: [],
  };
  return documentToJsonString(doc);
}

function jsonForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return smokeScheduleJsonWithTwoSidebarBubbles();
    case "bar":
      return scheduleJsonTwoBarBubbles();
    case "milestone":
      return scheduleJsonTwoMilestoneBubbles();
    case "predecessor":
      return scheduleJsonTwoPredecessorBubbles();
    case "connection":
      return scheduleJsonTwoConnectionBubbles();
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

async function ensureChartBarVisible(bubbleIds: string[] = []) {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  for (const scrollX of [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(20);
    if (bubbleIds.length === 0) {
      if (document.querySelector(".chart-bar-bubbles-overlay [data-bubble-id]") != null) {
        return;
      }
      continue;
    }
    if (bubbleIds.every((id) => document.querySelector(`[data-bubble-id="${id}"]`) != null)) {
      return;
    }
  }
  await waitFor(() => {
    if (bubbleIds.length === 0) {
      expect(document.querySelector(".chart-bar-bubbles-overlay [data-bubble-id]")).not.toBeNull();
      return;
    }
    for (const id of bubbleIds) {
      expect(document.querySelector(`[data-bubble-id="${id}"]`)).not.toBeNull();
    }
  }, { timeout: 8000 });
}

async function ensureChartTaskBarsVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    const raw = document.querySelector(".timeline-body")?.getAttribute("data-timeline-task-anchors");
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!) as unknown[];
    expect(parsed.length).toBeGreaterThan(0);
  }, { timeout: 8000 });
}

async function ensureChartMilestoneVisible(bubbleIds: string[] = []) {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(
    () =>
      expect(document.querySelectorAll("[data-chart-milestone-bubble]").length).toBeGreaterThan(
        0,
      ),
    { timeout: 8000 },
  );
  if (bubbleIds.length === 0) return;
  await waitFor(() => {
    for (const id of bubbleIds) {
      const el = document.querySelector(`[data-bubble-id="${id}"]`);
      if (el == null) throw new Error(`milestone bubble missing: ${id}`);
    }
  }, { timeout: 8000 });
}

async function ensureChartLinkVisible(bubbleIds: string[] = []) {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await flushMicrotasks(60);
  for (const scrollX of [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(20);
    if (bubbleIds.length === 0) {
      if (document.querySelectorAll(".chart-link-bubbles-overlay [data-bubble-id]").length > 0) {
        return;
      }
      continue;
    }
    if (bubbleIds.every((id) => document.querySelector(`[data-bubble-id="${id}"]`) != null)) {
      return;
    }
  }
  await waitFor(() => {
    if (bubbleIds.length === 0) {
      expect(document.querySelector(".chart-link-bubbles-overlay [data-bubble-id]")).not.toBeNull();
      return;
    }
    for (const id of bubbleIds) {
      expect(document.querySelector(`[data-bubble-id="${id}"]`)).not.toBeNull();
    }
  }, { timeout: 8000 });
}

async function mountForPlace(place: SpeechBubblePlace) {
  const { first, second } = bubbleIdsForPlace(place);
  const path = `/tmp/sb-ms/${place}.json`;
  if (place === "milestone") {
    const parsed = parseScheduleText(scheduleJsonMilestoneBubble());
    if (!parsed.ok) throw new Error(parsed.message);
    const doc = structuredClone(parsed.document) as ScheduleDocument;
    const head = doc.bubbles?.[0];
    if (head == null) throw new Error("first milestone bubble missing");
    doc.bubbles = [
      ...(doc.bubbles ?? []),
      {
        id: MS_BUBBLE_B,
        target: head.target,
        attach: head.attach,
        dx: 80,
        dy: head.dy,
        width: head.width,
        text: "別の吹き出し",
      },
    ];
    await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible([first, second]);
    return;
  }
  const contents = jsonForPlace(place);
  await mountApp({ path, contents }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  if (place === "bar" || place === "predecessor" || place === "connection") {
    await expandSidebarUntilTask("実装");
  }
  if (place === "predecessor" || place === "connection") {
    await expandSidebarUntilTask("検証");
  }
  if (place === "bar") await ensureChartBarVisible([first, second]);
  else if (place === "predecessor" || place === "connection") {
    await ensureChartLinkVisible([first, second]);
  }
}

async function bubbleElement(place: SpeechBubblePlace, bubbleId: string): Promise<HTMLElement> {
  const waitOpts = { timeout: 8000 };
  if (place === "sidebar") {
    if (bubbleId === PRELOADED_BUBBLE_ID) {
      return waitFor(() => bubbleByText("既存の吹き出し"), waitOpts);
    }
    return waitFor(() => bubbleByText("二件目の吹き出し"), waitOpts);
  }
  if (place === "milestone") {
    return waitFor(() => {
      const host = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement | null;
      if (host == null) throw new Error(`bubble host missing: ${bubbleId}`);
      return host;
    }, waitOpts);
  }
  return waitFor(() => {
    const host = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement | null;
    if (host == null) throw new Error(`bubble host missing: ${bubbleId}`);
    return host;
  }, waitOpts);
}

async function collapsedMarkerElement(bubbleId: string): Promise<HTMLElement> {
  return waitFor(() => {
    const el = document.querySelector(
      `[data-bubble-id="${bubbleId}"].sidebar-bubble-collapsed-marker`,
    );
    if (!(el instanceof HTMLElement)) throw new Error("collapsed marker missing");
    return el;
  }, { timeout: 8000 });
}

async function selectSingleBubble(place: SpeechBubblePlace, bubbleId: string) {
  const bubble = await bubbleElement(place, bubbleId);
  realClick(bodyHost(bubble));
  await expectSelectedBubbleIds([bubbleId]);
}

async function shiftAddSecondBubble(place: SpeechBubblePlace, firstId: string, secondId: string) {
  await selectSingleBubble(place, firstId);
  const second = await bubbleElement(place, secondId);
  realClick(bodyHost(second), { shiftKey: true });
  await expectSelectedBubbleIds([firstId, secondId]);
}

async function enterLinkModeFromPalette() {
  await openCommandPalette();
  fireEvent.change(screen.getByPlaceholderText("コマンドを検索"), {
    target: { value: "線を引く" },
  });
  fireEvent.click(screen.getByRole("option", { name: /^線を引く/ }));
  await waitFor(() =>
    expect(screen.getByText(/次にクリックしたタスク/)).toBeInTheDocument(),
  );
}

function bubbleTargetKey(bubble: SpeechBubble | undefined): string {
  if (bubble == null) return "";
  const t = bubble.target;
  if (t.kind === "row" || t.kind === "bar" || t.kind === "milestone") {
    return `${t.kind}:${t.id}`;
  }
  if (t.kind === "predecessor" || t.kind === "connection") {
    return `${t.kind}:${t.id}:${t.peer}`;
  }
  if (t.kind === "bubble") return `bubble:${t.id}`;
  return "";
}

describe("SpeechBubbleMultiSelect", () => {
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

  it("multiSelect_shiftAddsThenRemoves", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      await mountForPlace(place);
      await selectSingleBubble(place, first);
      await shiftAddSecondBubble(place, first, second);
      await expectSelectedTaskIds([]);
      const secondBubble = await bubbleElement(place, second);
      realClick(bodyHost(secondBubble), { shiftKey: true });
      await expectSelectedBubbleIds([first]);
      await expectSelectedTaskIds([]);
      cleanup();
    }
  }, 120000);

  it("multiSelect_macCtrlDoesNotToggle", async () => {
    const platformDesc = Object.getOwnPropertyDescriptor(navigator, "platform");
    Object.defineProperty(navigator, "platform", {
      configurable: true,
      value: "MacIntel",
    });
    try {
      for (const place of PLACES) {
        const { first, second } = bubbleIdsForPlace(place);
        const taskId = taskIdForPlace(place);
        await mountForPlace(place);
        const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
        if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
        realClick(taskRow);
        await expectSelectedTaskIds([taskId]);
        const firstBubble = await bubbleElement(place, first);
        realClick(bodyHost(firstBubble), { shiftKey: true });
        await expectSelectedBubbleIds([first]);
        await expectSelectedTaskIds([taskId]);
        const secondBubble = await bubbleElement(place, second);
        realClick(bodyHost(secondBubble), { ctrlKey: true, metaKey: false });
        await expectSelectedBubbleIds([second]);
        await expectSelectedTaskIds([taskId]);
        const firstBubbleAgain = await bubbleElement(place, first);
        realClick(bodyHost(firstBubbleAgain), { shiftKey: true });
        await expectSelectedBubbleIds([second, first]);
        await expectSelectedTaskIds([taskId]);
        realClick(bodyHost(firstBubbleAgain), { ctrlKey: true, metaKey: false });
        await expectSelectedBubbleIds([first]);
        await expectSelectedTaskIds([taskId]);
        cleanup();
      }
    } finally {
      if (platformDesc != null) {
        Object.defineProperty(navigator, "platform", platformDesc);
      }
    }
  }, 120000);

  it("multiSelect_plainClickClearsTheOtherKind", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      const taskId = taskIdForPlace(place);
      await mountForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      await expectSelectedTaskIds([taskId]);
      const firstBubble = await bubbleElement(place, first);
      realClick(bodyHost(firstBubble), { shiftKey: true });
      await expectSelectedBubbleIds([first]);
      const otherBubble = await bubbleElement(place, second);
      realClick(bodyHost(otherBubble));
      await expectSelectedBubbleIds([second]);
      await expectSelectedTaskIds([]);
      realClick(taskRow);
      await expectSelectedTaskIds([taskId]);
      await expectSelectedBubbleIds([]);
      cleanup();
    }
  }, 120000);

  it("multiSelect_bubbleAndTaskStayTogether", async () => {
    for (const place of PLACES) {
      const { first } = bubbleIdsForPlace(place);
      const taskId = taskIdForPlace(place);
      await mountForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      await expectSelectedTaskIds([taskId]);
      const bubble = await bubbleElement(place, first);
      realClick(bodyHost(bubble), { shiftKey: true });
      await expectSelectedBubbleIds([first]);
      await expectSelectedTaskIds([taskId]);
      cleanup();
    }
  }, 120000);

  it("multiSelect_blocksMoveResizeRetarget", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      await mountForPlace(place);
      await shiftAddSecondBubble(place, first, second);
      const bubble = await bubbleElement(place, first);
      const other = await bubbleElement(place, second);
      const beforeDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const beforeFirst = beforeDoc.bubbles?.find((item) => item.id === first);
      const beforeSecond = beforeDoc.bubbles?.find((item) => item.id === second);
      const beforeTargetFirst = bubbleTargetKey(beforeFirst);
      const beforeTargetSecond = bubbleTargetKey(beforeSecond);
      const leftBefore = bubble.style.left;
      const topBefore = bubble.style.top;
      const widthBefore = beforeFirst?.width ?? 0;
      const dxBefore = beforeFirst?.dx ?? 0;
      const otherLeftBefore = other.style.left;
      const otherTopBefore = other.style.top;
      const body = bodyHost(bubble);
      fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerMove(body, { clientX: 90, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerUp(body, { clientX: 90, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      expect(bubble.style.left).toBe(leftBefore);
      expect(bubble.style.top).toBe(topBefore);
      const edge = rightEdgeHost(bubble);
      fireEvent.pointerDown(edge, { clientX: 100, clientY: 80, button: 0, pointerId: 3, bubbles: true });
      fireEvent.pointerMove(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 3, bubbles: true });
      fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 3, bubbles: true });
      expect(bubble.style.width).toBe(`${widthBefore}px`);
      const tail = await tailHit(first);
      fireEvent.pointerDown(tail, { clientX: 80, clientY: 80, button: 0, pointerId: 4, bubbles: true });
      fireEvent.pointerMove(tail, { clientX: 90, clientY: 80, button: 0, pointerId: 4, bubbles: true });
      fireEvent.pointerUp(tail, { clientX: 90, clientY: 80, button: 0, pointerId: 4, bubbles: true });
      const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterFirst = afterDoc.bubbles?.find((item) => item.id === first);
      const afterSecond = afterDoc.bubbles?.find((item) => item.id === second);
      expect(bubble.style.left).toBe(leftBefore);
      expect(bubble.style.top).toBe(topBefore);
      expect(afterFirst?.width).toBe(widthBefore);
      expect(afterFirst?.dx).toBe(dxBefore);
      expect(bubbleTargetKey(afterFirst)).toBe(beforeTargetFirst);
      expect(other.style.left).toBe(otherLeftBefore);
      expect(other.style.top).toBe(otherTopBefore);
      expect(bubbleTargetKey(afterSecond)).toBe(beforeTargetSecond);
      cleanup();
    }
  }, 120000);

  it("multiSelect_blocksEnterF2AndKeyCollapse", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      await mountForPlace(place);
      await shiftAddSecondBubble(place, first, second);
      const bubble = await bubbleElement(place, first);
      const hadToggle = bubble.querySelector(".sidebar-bubble-toggle") != null;
      pressKey(document.body, { key: "Enter" });
      expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      pressKey(document.body, { key: "F2" });
      expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      pressKey(document.body, {
        key: "ArrowLeft",
        ctrlKey: true,
        altKey: true,
        metaKey: false,
        shiftKey: false,
      });
      expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      if (hadToggle) {
        expect(bubble.querySelector(".sidebar-bubble-toggle")).not.toBeNull();
      }
      await expectSelectedBubbleIds([first, second]);
      cleanup();
    }
  }, 120000);

  it("multiSelect_clickAfterUpDoesNotChangeSelection", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      await mountForPlace(place);
      await selectSingleBubble(place, first);
      const secondBubble = await bubbleElement(place, second);
      const body = bodyHost(secondBubble);
      fireEvent.pointerDown(body, { ...CHART_BODY_XY, button: 0, pointerId: 5, bubbles: true, shiftKey: true });
      fireEvent.pointerUp(body, { ...CHART_BODY_XY, button: 0, pointerId: 5, bubbles: true, shiftKey: true });
      await expectSelectedBubbleIds([first, second]);
      fireEvent.click(body, {
        button: 0,
        bubbles: true,
        clientX: CHART_BODY_XY.clientX,
        clientY: CHART_BODY_XY.clientY,
        shiftKey: true,
      });
      await expectSelectedBubbleIds([first, second]);
      cleanup();
    }
  }, 120000);

  it("multiSelect_collapsedLinkModeAndEditingDoNotAdd", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      await mountForPlace(place);
      await selectSingleBubble(place, first);
      const bubble = await bubbleElement(place, first);
      const toggle = within(bubble).getByRole("button", { name: "吹き出しを畳む" });
      realClick(toggle);
      const marker = await collapsedMarkerElement(first);
      const selectionBeforeCollapsedShift = [first];
      realClick(marker, { shiftKey: true });
      await expectSelectedBubbleIds(selectionBeforeCollapsedShift);
      realClick(marker);
      await waitFor(() => {
        expect(
          document.querySelector(`[data-bubble-id="${first}"] .sidebar-bubble-toggle`),
        ).not.toBeNull();
      });
      cleanup();
      await mountForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      const firstBubbleForLink = await bubbleElement(place, first);
      realClick(bodyHost(firstBubbleForLink), { shiftKey: true });
      await expectSelectedBubbleIds([first]);
      await enterLinkModeFromPalette();
      await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_BUBBLES, {});
      const beforeLinkShift = (
        JSON.parse(lastMcpReplyText(invoke)) as { bubbles: Array<{ id: string }> }
      ).bubbles.map((item) => item.id);
      const secondBubble = await bubbleElement(place, second);
      realClick(bodyHost(secondBubble), { shiftKey: true });
      await expectSelectedBubbleIds(beforeLinkShift);
      cleanup();
      await mountForPlace(place);
      await selectSingleBubble(place, first);
      const editingBubble = await bubbleElement(place, first);
      await realDoubleClick(bodyHost(editingBubble));
      await waitFor(() =>
        expect(
          editingBubble.querySelectorAll(".sidebar-bubble-textarea").length,
        ).toBeGreaterThan(0),
      );
      const other = await bubbleElement(place, second);
      realClick(bodyHost(other), { shiftKey: true });
      await expectSelectedBubbleIds([first]);
      cleanup();
    }
  }, 120000);

  it("multiSelect_taskOnlyMultiSelectStillMoves", async () => {
    const path = "/tmp/sb-ms/two-tasks.json";
    await mountApp({ path, contents: scheduleJsonTwoTasksNoBubbles() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartTaskBarsVisible();
    const designRow = screen.getByText("設計").closest(".sidebar-row.task");
    const implRow = screen.getByText("実装").closest(".sidebar-row.task");
    if (!(designRow instanceof HTMLElement) || !(implRow instanceof HTMLElement)) {
      throw new Error("task rows missing");
    }
    realClick(designRow);
    realClick(implRow, { shiftKey: true });
    await expectSelectedTaskIds([CHART_BAR_TASK_A, CHART_BAR_TASK_B]);
    await expectSelectedBubbleIds([]);
    const startABefore = "2026-04-01";
    const endABefore = "2026-04-10";
    const startBBefore = "2026-04-06";
    const endBBefore = "2026-04-12";
    pressKey(document.body, {
      key: "ArrowRight",
      altKey: true,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
    });
    await waitFor(async () => {
      const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterA = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_A);
      const afterB = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_B);
      if (afterA == null || afterB == null) throw new Error("tasks missing");
      if (afterA.start === startABefore && afterA.end === endABefore) {
        throw new Error("task A dates unchanged");
      }
    });
    const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const afterA = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_A)!;
    const afterB = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_B)!;
    const deltaStartA =
      afterA.start !== startABefore
        ? { before: startABefore, after: afterA.start }
        : { before: endABefore, after: afterA.end };
    const deltaStartB =
      afterB.start !== startBBefore
        ? { before: startBBefore, after: afterB.start }
        : { before: endBBefore, after: afterB.end };
    expect(deltaStartA.before).not.toBe(deltaStartA.after);
    expect(deltaStartB.before).not.toBe(deltaStartB.after);
    await expectSelectedBubbleIds([]);
  }, 120000);
});