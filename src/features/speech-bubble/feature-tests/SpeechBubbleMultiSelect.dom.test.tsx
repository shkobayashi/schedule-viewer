// @vitest-environment jsdom
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import { TASK_DRAG_THRESHOLD_PX } from "../../bar/model/chartHitTest";
import {
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SELECTED_TASKS,
  MCP_TOOL_SET_VIEW,
} from "../../mcp/model/mcpToolNames";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../../../core/schedule/serialize";
import type {
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
  Task,
} from "../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";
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
  scheduleJsonMilestoneBubble,
} from "../test/chartMilestoneBubblesAppHarness";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  dispatchPrimaryPointerDrag,
  mountApp,
  openCommandPalette,
  pressKey,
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

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Stage = ({ children }: { children?: React.ReactNode }) => (
    <div className="konvajs-content">
      <canvas />
      {children}
    </div>
  );
  const Empty = () => null;

  const Group = forwardRef(function KonvaGroupMock(
    { children, x }: { children?: React.ReactNode; x?: number },
    ref: React.Ref<unknown>,
  ) {
    const xRef = useRef(x ?? 0);
    useEffect(() => {
      xRef.current = x ?? 0;
    }, [x]);
    useImperativeHandle(ref, () => ({
      x(next?: number) {
        if (next !== undefined) {
          xRef.current = next;
          return ref;
        }
        return xRef.current;
      },
      position({ x: nextX }: { x: number; y: number }) {
        xRef.current = nextX;
      },
      getLayer: () => ({ batchDraw() {} }),
      getRelativePointerPosition: () => null,
    }));
    return <Pass>{children}</Pass>;
  });

  const Rect = ({
    onPointerDown,
  }: {
    onPointerDown?: (e: {
      evt: PointerEvent;
      cancelBubble: boolean;
      target: { getStage: () => { content: Element | null } };
    }) => void;
  }) => {
    if (onPointerDown == null) return null;
    return (
      <div
        data-konva-hit="task-bar"
        onPointerDown={(domEvt) => {
          const content = domEvt.currentTarget.closest(".konvajs-content");
          onPointerDown({
            evt: domEvt as unknown as PointerEvent,
            cancelBubble: false,
            target: {
              getStage: () => ({ content }),
            },
          });
        }}
      />
    );
  };

  return {
    Stage,
    Layer: Pass,
    Group,
    Rect,
    Line: Empty,
    Text: Empty,
    Arrow: Empty,
    RegularPolygon: Empty,
    Shape: Empty,
  };
});

const PRELOADED_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";
const SIDEBAR_BUBBLE_B = "f1000001-0000-4000-8000-000000000098";
const SIDEBAR_BUBBLE_MIDDLE = "f1000001-0000-4000-8000-000000000097";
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

const PLACES = ["sidebar", "bar", "milestone", "predecessor", "connection"] as const;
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
  if (typeof Element.prototype.hasPointerCapture !== "function") {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (typeof Element.prototype.setPointerCapture !== "function") {
    Element.prototype.setPointerCapture = () => undefined;
  }
  if (typeof Element.prototype.releasePointerCapture !== "function") {
    Element.prototype.releasePointerCapture = () => undefined;
  }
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

function scheduleJsonTwoTasksOneBarBubble(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "two-tasks-one-bubble",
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
    ],
  };
  return documentToJsonString(doc);
}

const TASK_BAR_DRAG_PX = 22;

async function dragFirstTaskBarByOneDay() {
  await waitFor(() => {
    expect(document.querySelector('[data-konva-hit="task-bar"]')).not.toBeNull();
  }, { timeout: 8000 });
  stubKonvaPointerCapture();
  const bar = document.querySelector('[data-konva-hit="task-bar"]');
  if (!(bar instanceof HTMLElement)) throw new Error("task bar hit missing");
  const startX = 120;
  const startY = 120;
  dispatchPrimaryPointerDrag(bar, {
    pointerId: 7,
    startClientX: startX,
    startClientY: startY,
    endClientX: startX + TASK_BAR_DRAG_PX,
    endClientY: startY,
    thresholdPx: TASK_DRAG_THRESHOLD_PX,
    moveUpOnWindow: true,
  });
}

function dragBubbleBodyByPx(bubble: HTMLElement, deltaX: number, deltaY: number, pointerId: number) {
  const body = bodyHost(bubble);
  const startX = 80;
  const startY = 80;
  fireEvent.pointerDown(body, {
      buttons: 1,
    button: 0,
    pointerId,
    bubbles: true,
    clientX: startX,
    clientY: startY,
  });
  fireEvent.pointerMove(body, {
      buttons: 1,
    button: 0,
    pointerId,
    bubbles: true,
    clientX: startX + deltaX,
    clientY: startY + deltaY,
  });
  fireEvent.pointerUp(body, {
    button: 0,
    pointerId,
    bubbles: true,
    clientX: startX + deltaX,
    clientY: startY + deltaY,
  });
}

function smokeScheduleJsonWithThreeSidebarBubbles(): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.bubbles = [
    {
      id: PRELOADED_BUBBLE_ID,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right" as const, ratio: 0.2 },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: -80,
      width: 160,
      text: "吹き出し1",
    },
    {
      id: SIDEBAR_BUBBLE_MIDDLE,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right", ratio: 0.5 },
      dx: 200,
      dy: -40,
      width: 160,
      text: "吹き出し2",
    },
    {
      id: SIDEBAR_BUBBLE_B,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right", ratio: 0.8 },
      dx: 280,
      dy: 0,
      width: 160,
      text: "吹き出し3",
    },
  ];
  return JSON.stringify(doc);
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
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    const raw = document.querySelector(".timeline-body")?.getAttribute("data-timeline-task-anchors");
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!) as unknown[];
    expect(parsed.length).toBeGreaterThan(0);
  }, { timeout: 8000 });
}

const CHART_SCROLL_X_STEPS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96] as const;

async function ensureChartMilestoneVisible(bubbleIds: string[] = []) {
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await flushMicrotasks(20);
  for (const scrollX of CHART_SCROLL_X_STEPS) {
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(20);
    if (bubbleIds.length === 0) {
      if (document.querySelector(".chart-milestone-bubbles-overlay [data-bubble-id]") != null) {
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
      expect(document.querySelector(".chart-milestone-bubbles-overlay [data-bubble-id]")).not.toBeNull();
      return;
    }
    for (const id of bubbleIds) {
      expect(document.querySelector(`[data-bubble-id="${id}"]`)).not.toBeNull();
    }
  }, { timeout: 8000 });
}

async function ensureChartLinkVisible(bubbleIds: string[] = []) {
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await flushMicrotasks(20);
  for (const scrollX of CHART_SCROLL_X_STEPS) {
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

async function ensureChartBubblesVisibleForPlace(place: SpeechBubblePlace) {
  const { first, second } = bubbleIdsForPlace(place);
  if (place === "bar") await ensureChartBarVisible([first, second]);
  else if (place === "milestone") await ensureChartMilestoneVisible([first, second]);
  else if (place === "predecessor" || place === "connection") {
    await ensureChartLinkVisible([first, second]);
  }
}

function stubKonvaPointerCapture() {
  const content = document.querySelector(".konvajs-content");
  if (content == null) return;
  if (typeof content.setPointerCapture !== "function") {
    content.setPointerCapture = () => undefined;
  }
  if (typeof content.releasePointerCapture !== "function") {
    content.releasePointerCapture = () => undefined;
  }
  if (typeof content.hasPointerCapture !== "function") {
    content.hasPointerCapture = () => false;
  }
}

async function mountForPlace(place: SpeechBubblePlace) {
  const { first, second } = bubbleIdsForPlace(place);
  const path = `/tmp/sb-ms/${place}.json`;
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
  else if (place === "milestone") await ensureChartMilestoneVisible([first, second]);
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

function dispatchOutsidePointer(
  target: HTMLElement,
  phase: "down" | "up",
  pointerId: number,
) {
  const init = {
    clientX: 10,
    clientY: 10,
    button: 0,
    pointerId,
    bubbles: true,
  };
  if (phase === "down") {
    fireEvent.pointerDown(target, init);
  } else {
    fireEvent.pointerUp(target, init);
  }
}

async function outsidePointerUpClearsAllSelectedBubbles() {
  const outside = document.createElement("div");
  document.body.appendChild(outside);
  const pointerId = 77;
  try {
    dispatchOutsidePointer(outside, "down", pointerId);
    dispatchOutsidePointer(outside, "up", pointerId);
  } finally {
    outside.remove();
  }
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

function secondBubbleDxDyForPlace(place: SpeechBubblePlace): { dx: number; dy: number } {
  switch (place) {
    case "sidebar":
      return { dx: 220, dy: -60 };
    case "bar":
      return { dx: 12, dy: -30 };
    case "milestone":
      return { dx: 80, dy: -30 };
    case "predecessor":
    case "connection":
      return { dx: 12, dy: -30 };
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

function dragHostMoveEscapeUp(
  host: Element,
  pointerId: number,
  deltaX: number,
  deltaY: number,
) {
  const startX = 80;
  const startY = 80;
  fireEvent.pointerDown(host, {
      buttons: 1,
    button: 0,
    pointerId,
    bubbles: true,
    clientX: startX,
    clientY: startY,
  });
  fireEvent.pointerMove(host, {
      buttons: 1,
    button: 0,
    pointerId,
    bubbles: true,
    clientX: startX + deltaX,
    clientY: startY + deltaY,
  });
  pressKey(document.body, { key: "Escape" });
  fireEvent.pointerUp(host, {
    button: 0,
    pointerId,
    bubbles: true,
    clientX: startX + deltaX,
    clientY: startY + deltaY,
  });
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

  // feature: EDIT-24
  // spec: EDIT-24-SEL-MULTI-MODIFIER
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

  // feature: EDIT-24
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
        await ensureChartBubblesVisibleForPlace(place);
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

  // feature: EDIT-24
  it("multiSelect_plainClickClearsTheOtherKind", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      const taskId = taskIdForPlace(place);
      await mountForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      await expectSelectedTaskIds([taskId]);
      await ensureChartBubblesVisibleForPlace(place);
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

  // feature: EDIT-24
  it("multiSelect_bubbleAndTaskStayTogether", async () => {
    for (const place of PLACES) {
      const { first } = bubbleIdsForPlace(place);
      const taskId = taskIdForPlace(place);
      await mountForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      await expectSelectedTaskIds([taskId]);
      await ensureChartBubblesVisibleForPlace(place);
      const bubble = await bubbleElement(place, first);
      realClick(bodyHost(bubble), { shiftKey: true });
      await expectSelectedBubbleIds([first]);
      await expectSelectedTaskIds([taskId]);
      cleanup();
    }
  }, 120000);

  // feature: EDIT-24
  // spec: EDIT-24-SEL-MULTI-MODIFIER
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
      fireEvent.pointerDown(body, {
      buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerMove(body, {
      buttons: 1, clientX: 90, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      fireEvent.pointerUp(body, { clientX: 90, clientY: 80, button: 0, pointerId: 2, bubbles: true });
      expect(bubble.style.left).toBe(leftBefore);
      expect(bubble.style.top).toBe(topBefore);
      const edge = rightEdgeHost(bubble);
      fireEvent.pointerDown(edge, {
      buttons: 1, clientX: 100, clientY: 80, button: 0, pointerId: 3, bubbles: true });
      fireEvent.pointerMove(edge, {
      buttons: 1, clientX: 110, clientY: 80, button: 0, pointerId: 3, bubbles: true });
      fireEvent.pointerUp(edge, { clientX: 110, clientY: 80, button: 0, pointerId: 3, bubbles: true });
      expect(bubble.style.width).toBe(`${widthBefore}px`);
      const tail = await tailHit(first);
      fireEvent.pointerDown(tail, {
      buttons: 1, clientX: 80, clientY: 80, button: 0, pointerId: 4, bubbles: true });
      fireEvent.pointerMove(tail, {
      buttons: 1, clientX: 90, clientY: 80, button: 0, pointerId: 4, bubbles: true });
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

  // feature: EDIT-24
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

  // feature: EDIT-24
  // spec: EDIT-24-SEL-KEEP-ON-INNER-UP
  it("multiSelect_clickAfterUpDoesNotChangeSelection", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      await mountForPlace(place);
      await selectSingleBubble(place, first);
      const secondBubble = await bubbleElement(place, second);
      const body = bodyHost(secondBubble);
      fireEvent.pointerDown(body, {
      buttons: 1, ...CHART_BODY_XY, button: 0, pointerId: 5, bubbles: true, shiftKey: true });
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

  // feature: EDIT-24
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
      await ensureChartBubblesVisibleForPlace(place);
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

  // feature: EDIT-24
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
    await dragFirstTaskBarByOneDay();
    await waitFor(async () => {
      const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterA = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_A);
      const afterB = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_B);
      if (afterA == null || afterB == null) throw new Error("tasks missing");
      if (afterA.start !== "2026-04-02" || afterA.end !== "2026-04-11") {
        throw new Error(`task A dates unexpected: ${afterA.start} ${afterA.end}`);
      }
      if (afterB.start !== "2026-04-07" || afterB.end !== "2026-04-13") {
        throw new Error(`task B dates unexpected: ${afterB.start} ${afterB.end}`);
      }
    });
    const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const afterA = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_A);
    const afterB = afterDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_B);
    if (afterA == null || afterB == null) throw new Error("tasks missing");
    expect(afterA.start).toBe("2026-04-02");
    expect(afterA.end).toBe("2026-04-11");
    expect(afterB.start).toBe("2026-04-07");
    expect(afterB.end).toBe("2026-04-13");
    await expectSelectedBubbleIds([]);

    cleanup();
    const mixedPath = "/tmp/sb-ms/two-tasks-mixed.json";
    await mountApp({ path: mixedPath, contents: scheduleJsonTwoTasksOneBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartBarVisible([CHART_BAR_BUBBLE]);
    await ensureChartTaskBarsVisible();
    const designRowMixed = screen.getByText("設計").closest(".sidebar-row.task");
    const implRowMixed = screen.getByText("実装").closest(".sidebar-row.task");
    if (!(designRowMixed instanceof HTMLElement) || !(implRowMixed instanceof HTMLElement)) {
      throw new Error("task rows missing");
    }
    realClick(designRowMixed);
    realClick(implRowMixed, { shiftKey: true });
    await expectSelectedTaskIds([CHART_BAR_TASK_A, CHART_BAR_TASK_B]);
    const bubbleHost = await bubbleElement("bar", CHART_BAR_BUBBLE);
    realClick(bodyHost(bubbleHost), { shiftKey: true });
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
    await expectSelectedTaskIds([CHART_BAR_TASK_A, CHART_BAR_TASK_B]);
    await dragFirstTaskBarByOneDay();
    const mixedDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const mixedA = mixedDoc.categories[0]?.groups[0]?.tasks.find((t) => t.id === CHART_BAR_TASK_A);
    if (mixedA == null) throw new Error("task A missing");
    expect(mixedA.start).toBe("2026-04-01");
    expect(mixedA.end).toBe("2026-04-10");
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
  }, 120000);

  // feature: EDIT-24
  it("multiSelect_hoverEnterAndKeyCollapseWhenNothingSelected", async () => {
    const collapseShortcut = {
      key: "ArrowLeft",
      ctrlKey: true,
      altKey: true,
      metaKey: false,
      shiftKey: false,
    };
    for (const place of ["sidebar", "bar"] as const) {
      const { first } = bubbleIdsForPlace(place);
      await mountForPlace(place);
      await expectSelectedBubbleIds([]);
      await expectSelectedTaskIds([]);

      const bubbleForEnter = await bubbleElement(place, first);
      fireEvent.pointerEnter(bubbleForEnter);
      pressKey(document.body, { key: "Enter" });
      await waitFor(() =>
        expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1),
      );
      cleanup();

      await mountForPlace(place);
      await expectSelectedBubbleIds([]);
      const bubbleForCollapse = await bubbleElement(place, first);
      expect(
        bubbleForCollapse.querySelector(".sidebar-bubble-toggle"),
      ).not.toBeNull();
      fireEvent.pointerEnter(bubbleForCollapse);
      pressKey(document.body, collapseShortcut);
      await waitFor(async () => {
        expect(
          document.querySelector(
            `[data-bubble-id="${first}"] .sidebar-bubble-toggle`,
          ),
        ).toBeNull();
        await collapsedMarkerElement(first);
      });
      cleanup();
    }
  }, 120000);

  // feature: EDIT-24
  it("multiSelect_enterUsesSharedHoverBeforeSelection", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);

      await mountForPlace(place);
      await selectSingleBubble(place, first);
      const secondExpanded = await bubbleElement(place, second);
      fireEvent.pointerEnter(secondExpanded);
      pressKey(document.body, { key: "Enter" });
      await waitFor(() => {
        const secondHost = document.querySelector(`[data-bubble-id="${second}"]`);
        if (secondHost == null) throw new Error("second bubble host missing");
        expect(secondHost.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
        const firstHost = document.querySelector(`[data-bubble-id="${first}"]`);
        if (firstHost == null) throw new Error("first bubble host missing");
        expect(firstHost.querySelector(".sidebar-bubble-textarea")).toBeNull();
      });
      await expectSelectedBubbleIds([second]);
      await expectSelectedTaskIds([]);
      cleanup();

      await mountForPlace(place);
      await selectSingleBubble(place, first);
      const secondToCollapse = await bubbleElement(place, second);
      realClick(
        within(secondToCollapse).getByRole("button", { name: "吹き出しを畳む" }),
      );
      const collapsedSecond = await collapsedMarkerElement(second);
      fireEvent.pointerEnter(collapsedSecond);
      pressKey(document.body, { key: "Enter" });
      await waitFor(() => {
        const firstHost = document.querySelector(`[data-bubble-id="${first}"]`);
        if (firstHost == null) throw new Error("first bubble host missing");
        expect(firstHost.querySelector(".sidebar-bubble-textarea")).toBeNull();
        const secondHost = document.querySelector(`[data-bubble-id="${second}"]`);
        if (secondHost == null) throw new Error("second bubble host missing");
        const hasTextarea = secondHost.querySelector(".sidebar-bubble-textarea") != null;
        const hasExpandedToggle = secondHost.querySelector(".sidebar-bubble-toggle") != null;
        if (!hasTextarea && !hasExpandedToggle) {
          throw new Error("second bubble did not expand or enter edit");
        }
      });
      cleanup();

      await mountForPlace(place);
      await selectSingleBubble(place, first);
      pressKey(document.body, { key: "Enter" });
      await waitFor(() => {
        const firstHost = document.querySelector(`[data-bubble-id="${first}"]`);
        if (firstHost == null) throw new Error("first bubble host missing");
        expect(firstHost.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
      });
      await expectSelectedBubbleIds([first]);
      cleanup();
    }
  }, 120000);

  // feature: EDIT-24
  it("multiSelect_f2UsesSoleSelectionNotHover", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);

      await mountForPlace(place);
      const firstBubble = await bubbleElement(place, first);
      realPrimaryClick(bodyHost(firstBubble));
      await expectSelectedBubbleIds([first]);
      const secondExpanded = await bubbleElement(place, second);
      fireEvent.pointerEnter(secondExpanded);
      pressKey(document.body, { key: "F2" });
      await waitFor(() => {
        const firstHost = document.querySelector(`[data-bubble-id="${first}"]`);
        if (firstHost == null) throw new Error("first bubble host missing");
        expect(firstHost.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
        const secondHost = document.querySelector(`[data-bubble-id="${second}"]`);
        if (secondHost == null) throw new Error("second bubble host missing");
        expect(secondHost.querySelector(".sidebar-bubble-textarea")).toBeNull();
      });
      await expectSelectedBubbleIds([first]);
      cleanup();

      await mountForPlace(place);
      const firstBubbleAgain = await bubbleElement(place, first);
      realPrimaryClick(bodyHost(firstBubbleAgain));
      const firstToCollapse = await bubbleElement(place, first);
      realClick(within(firstToCollapse).getByRole("button", { name: "吹き出しを畳む" }));
      await waitFor(async () => {
        await collapsedMarkerElement(first);
      });
      const secondExpandedAgain = await bubbleElement(place, second);
      fireEvent.pointerEnter(secondExpandedAgain);
      pressKey(document.body, { key: "F2" });
      await waitFor(() => {
        const firstHost = document.querySelector(`[data-bubble-id="${first}"]`);
        if (firstHost == null) throw new Error("first bubble host missing");
        expect(
          within(firstHost as HTMLElement).getByRole("button", { name: "吹き出しを畳む" }),
        ).toBeTruthy();
        expect(firstHost.querySelector(".sidebar-bubble-textarea")).toBeNull();
        const secondHost = document.querySelector(`[data-bubble-id="${second}"]`);
        if (secondHost == null) throw new Error("second bubble host missing");
        expect(secondHost.querySelector(".sidebar-bubble-textarea")).toBeNull();
      });
      cleanup();
    }
  }, 180000);

  // feature: EDIT-24
  // spec: EDIT-24-SEL-OUTSIDE-CLEAR
  it("multiSelect_outsideUpClearsAllBubbles", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);

      await mountForPlace(place);
      await shiftAddSecondBubble(place, first, second);
      const outsideExpanded = document.createElement("div");
      document.body.appendChild(outsideExpanded);
      try {
        dispatchOutsidePointer(outsideExpanded, "down", 80);
        await expectSelectedBubbleIds([first, second]);
        dispatchOutsidePointer(outsideExpanded, "up", 80);
      } finally {
        outsideExpanded.remove();
      }
      await expectSelectedBubbleIds([]);
      cleanup();

      await mountForPlace(place);
      const taskId = taskIdForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      await expectSelectedTaskIds([taskId]);
      if (place !== "sidebar") {
        await ensureChartBubblesVisibleForPlace(place);
      }
      const firstBubble = await bubbleElement(place, first);
      realClick(bodyHost(firstBubble), { shiftKey: true });
      const secondBubble = await bubbleElement(place, second);
      realClick(bodyHost(secondBubble), { shiftKey: true });
      await expectSelectedBubbleIds([first, second]);
      await expectSelectedTaskIds([taskId]);
      await outsidePointerUpClearsAllSelectedBubbles();
      await expectSelectedBubbleIds([]);
      await expectSelectedTaskIds([taskId]);
      cleanup();

      await mountForPlace(place);
      await shiftAddSecondBubble(place, first, second);
      const secondToCollapse = await bubbleElement(place, second);
      realClick(within(secondToCollapse).getByRole("button", { name: "吹き出しを畳む" }));
      await outsidePointerUpClearsAllSelectedBubbles();
      await expectSelectedBubbleIds([]);
      cleanup();
    }
  }, 180000);

  // feature: EDIT-24
  it("multiSelect_escRestoresPressSelection", async () => {
    for (const place of PLACES) {
      const { first, second } = bubbleIdsForPlace(place);
      const taskId = taskIdForPlace(place);
      const { dx: expectedDx, dy: expectedDy } = secondBubbleDxDyForPlace(place);
      const selectedBubblesBefore = [first];
      const selectedTasksBefore = [taskId];

      await mountForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      await expectSelectedTaskIds(selectedTasksBefore);
      if (place !== "sidebar") {
        await ensureChartBubblesVisibleForPlace(place);
      }
      const firstBubble = await bubbleElement(place, first);
      realClick(bodyHost(firstBubble), { shiftKey: true });
      await expectSelectedBubbleIds(selectedBubblesBefore);
      await expectSelectedTaskIds(selectedTasksBefore);

      const secondBubble = await bubbleElement(place, second);
      const secondBody = bodyHost(secondBubble);
      dragHostMoveEscapeUp(secondBody, 41, 12, 0);
      const afterBodyDragDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterBodyDragBubble = afterBodyDragDoc.bubbles?.find((item) => item.id === second);
      if (afterBodyDragBubble == null) throw new Error("second bubble missing");
      expect(afterBodyDragBubble.dx).toBe(expectedDx);
      expect(afterBodyDragBubble.dy).toBe(expectedDy);
      await expectSelectedBubbleIds(selectedBubblesBefore);
      await expectSelectedTaskIds(selectedTasksBefore);

      const beforeTailDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const beforeTailBubble = beforeTailDoc.bubbles?.find((item) => item.id === second);
      const beforeTargetSecond = bubbleTargetKey(beforeTailBubble);
      const tail = await tailHit(second);
      dragHostMoveEscapeUp(tail, 42, 12, 0);
      const afterTailDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterTailBubble = afterTailDoc.bubbles?.find((item) => item.id === second);
      expect(bubbleTargetKey(afterTailBubble)).toBe(beforeTargetSecond);
      await expectSelectedBubbleIds(selectedBubblesBefore);
      await expectSelectedTaskIds(selectedTasksBefore);

      realClick(within(secondBubble).getByRole("button", { name: "吹き出しを畳む" }));
      const marker = await collapsedMarkerElement(second);
      dragHostMoveEscapeUp(marker, 43, 12, 0);
      await expectSelectedBubbleIds(selectedBubblesBefore);
      await expectSelectedTaskIds(selectedTasksBefore);

      cleanup();
    }
  }, 180000);

  // feature: EDIT-24
  it("multiSelect_unselectedBubbleDragStartsWhileTaskSelected", async () => {
    for (const place of ["sidebar", "bar"] as const) {
      const { first, second } = bubbleIdsForPlace(place);
      const taskId = taskIdForPlace(place);
      await mountForPlace(place);
      const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
      if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
      realClick(taskRow);
      await expectSelectedTaskIds([taskId]);
      if (place === "bar") await ensureChartBarVisible([first, second]);
      const bubble = await bubbleElement(place, second);
      const beforeDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const beforeBubble = beforeDoc.bubbles?.find((item) => item.id === second);
      if (beforeBubble == null) throw new Error("bubble missing in doc");
      const beforeDx = beforeBubble.dx;
      const beforeDy = beforeBubble.dy;
      dragBubbleBodyByPx(bubble, 12, 4, 21);
      await waitFor(async () => {
        const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const afterBubble = afterDoc.bubbles?.find((item) => item.id === second);
        if (afterBubble == null) throw new Error("bubble missing after drag");
        if (afterBubble.dx === beforeDx && afterBubble.dy === beforeDy) {
          throw new Error("bubble position unchanged");
        }
      });
      const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterBubble = afterDoc.bubbles?.find((item) => item.id === second);
      if (afterBubble == null) throw new Error("bubble missing after drag");
      expect(afterBubble.dx).not.toBe(beforeDx);
      expect(afterBubble.dy).not.toBe(beforeDy);
      await expectSelectedBubbleIds([second]);
      await expectSelectedTaskIds([]);
      cleanup();
    }
  }, 120000);

  // feature: EDIT-24
  it("multiSelect_unselectedTaskBarDragAfterBubbleSelected", async () => {
    const path = "/tmp/sb-ms/bubble-selected-drag-bar.json";
    await mountApp({ path, contents: scheduleJsonTwoTasksOneBarBubble() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartBarVisible([CHART_BAR_BUBBLE]);
    await ensureChartTaskBarsVisible();
    const bubbleHost = await bubbleElement("bar", CHART_BAR_BUBBLE);
    realClick(bodyHost(bubbleHost));
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
    await expectSelectedTaskIds([]);
    stubKonvaPointerCapture();
    const bars = document.querySelectorAll('[data-konva-hit="task-bar"]');
    expect(bars.length).toBeGreaterThan(0);
    const bar = bars[0];
    if (!(bar instanceof HTMLElement)) throw new Error("task bar hit missing");
    dispatchPrimaryPointerDrag(bar, {
      pointerId: 8,
      startClientX: 120,
      startClientY: 120,
      endClientX: 120 + TASK_BAR_DRAG_PX,
      endClientY: 120,
      thresholdPx: TASK_DRAG_THRESHOLD_PX,
      moveUpOnWindow: true,
    });
    await waitFor(async () => {
      const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const task = afterDoc.categories[0]?.groups[0]?.tasks.find(
        (t) => t.id === CHART_BAR_TASK_A,
      );
      if (task == null) throw new Error("task missing");
      if (task.start !== "2026-04-02" || task.end !== "2026-04-11") {
        throw new Error(`unexpected dates ${task.start} ${task.end}`);
      }
    });
    const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const task = afterDoc.categories[0]?.groups[0]?.tasks.find(
      (t) => t.id === CHART_BAR_TASK_A,
    );
    if (task == null) throw new Error("task missing");
    expect(task.start).toBe("2026-04-02");
    expect(task.end).toBe("2026-04-11");
    await expectSelectedBubbleIds([]);
    await expectSelectedTaskIds([CHART_BAR_TASK_A]);
  }, 120000);

  // feature: EDIT-24
  it("multiSelect_shiftClickEndsDoesNotSelectMiddle", async () => {
    const path = "/tmp/sb-ms/three-sidebar-bubbles.json";
    await mountApp({ path, contents: smokeScheduleJsonWithThreeSidebarBubbles() }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    const firstBubble = await waitFor(() => bubbleByText("吹き出し1"));
    const thirdBubble = await waitFor(() => bubbleByText("吹き出し3"));
    realClick(bodyHost(firstBubble), { shiftKey: true });
    realClick(bodyHost(thirdBubble), { shiftKey: true });
    await expectSelectedBubbleIds([
      "f1000001-0000-4000-8000-000000000099",
      "f1000001-0000-4000-8000-000000000098",
    ]);
  }, 120000);

  async function openTaskRowMenu(taskName: string) {
    const row = screen.getByText(taskName).closest(".sidebar-row.task");
    if (!(row instanceof HTMLElement)) throw new Error("task row missing");
    fireEvent.contextMenu(row, { clientX: 180, clientY: 120 });
    await screen.findByRole("menu");
  }

  // feature: EDIT-24
  it("editCommit_sidebarAddClearsTaskSoDragAndRetargetStart", async () => {
    const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
    if (!parsed.ok) throw new Error(parsed.message);
    const path = "/tmp/sb-ms/sidebar-add-edit-commit.json";
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await openTaskRowMenu("設計");
    fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
    const bubble = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble");
      if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
      return el;
    });
    const bubbleId = bubble.getAttribute("data-bubble-id");
    if (bubbleId == null) throw new Error("bubble id missing");
    const textarea = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    fireEvent.change(textarea, { target: { value: "追加後に動かす" } });
    pressKey(textarea, { key: "Enter" });
    await waitFor(() => {
      expect(document.querySelector(".sidebar-bubble-textarea")).toBeNull();
    });
    await expectSelectedBubbleIds([bubbleId]);
    await expectSelectedTaskIds([]);
    expect(document.querySelector(".sidebar-bubble-retarget-handle")).not.toBeNull();
    const beforeDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const beforeBubble = beforeDoc.bubbles?.find((item) => item.id === bubbleId);
    if (beforeBubble == null) throw new Error("bubble missing in doc");
    const beforeDx = beforeBubble.dx;
    const beforeDy = beforeBubble.dy;
    dragBubbleBodyByPx(bubble, 12, 4, 31);
    await waitFor(async () => {
      const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterBubble = afterDoc.bubbles?.find((item) => item.id === bubbleId);
      if (afterBubble == null) throw new Error("bubble missing after drag");
      if (afterBubble.dx === beforeDx && afterBubble.dy === beforeDy) {
        throw new Error("bubble position unchanged");
      }
    });
    const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const afterBubble = afterDoc.bubbles?.find((item) => item.id === bubbleId);
    if (afterBubble == null) throw new Error("bubble missing after drag");
    expect(afterBubble.dx).not.toBe(beforeDx);
    expect(afterBubble.dy).not.toBe(beforeDy);
  }, 120000);

  // feature: EDIT-24
  it("editCommit_chartBarEditClearsTaskSoDragAndRetargetStart", async () => {
    await mountForPlace("bar");
    const taskRow = screen.getByText("設計").closest(".sidebar-row.task");
    if (!(taskRow instanceof HTMLElement)) throw new Error("task row missing");
    realClick(taskRow);
    await expectSelectedBubbleIds([]);
    await expectSelectedTaskIds([CHART_BAR_TASK_A]);
    const bubble = await bubbleElement("bar", CHART_BAR_BUBBLE);
    const text = bubble.querySelector(".sidebar-bubble-text");
    if (!(text instanceof HTMLElement)) throw new Error("bubble text missing");
    realDoubleClick(text, { shiftKey: true });
    const textarea = await waitFor(() => {
      const el = bubble.querySelector(".sidebar-bubble-textarea");
      if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
      return el;
    });
    pressKey(textarea, { key: "Enter" });
    await waitFor(() => {
      expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
    });
    await expectSelectedBubbleIds([CHART_BAR_BUBBLE]);
    await expectSelectedTaskIds([]);
    expect(
      document.querySelector(".chart-bar-bubbles-overlay .sidebar-bubble-retarget-handle"),
    ).not.toBeNull();
    const beforeDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const beforeBubble = beforeDoc.bubbles?.find((item) => item.id === CHART_BAR_BUBBLE);
    if (beforeBubble == null) throw new Error("bubble missing in doc");
    const beforeDx = beforeBubble.dx;
    const beforeDy = beforeBubble.dy;
    dragBubbleBodyByPx(bubble, 12, 4, 32);
    await waitFor(async () => {
      const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
      const afterBubble = afterDoc.bubbles?.find((item) => item.id === CHART_BAR_BUBBLE);
      if (afterBubble == null) throw new Error("bubble missing after drag");
      if (afterBubble.dx === beforeDx && afterBubble.dy === beforeDy) {
        throw new Error("bubble position unchanged");
      }
    });
    const afterDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
    const afterBubble = afterDoc.bubbles?.find((item) => item.id === CHART_BAR_BUBBLE);
    if (afterBubble == null) throw new Error("bubble missing after drag");
    expect(afterBubble.dx).not.toBe(beforeDx);
    expect(afterBubble.dy).not.toBe(beforeDy);
  }, 120000);
});
